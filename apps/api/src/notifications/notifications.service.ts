import { Inject, Injectable, Logger } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { NotificationChannel, NotificationStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { SMS_PROVIDER, SmsProvider } from "../common/providers/sms/sms-provider.interface";
import { EMAIL_PROVIDER, EmailProvider } from "../common/providers/email/email-provider.interface";
import { NOTIFICATIONS_QUEUE, SEND_NOTIFICATION_JOB, type SendNotificationJob } from "./notifications.queue";

export interface NotifyPayload {
  template: string;
  subject: string;
  text: string;
}

// Envoie une notification à un utilisateur sur chacun de ses canaux vérifiés
// (SMS si téléphone vérifié, email si email vérifié) et journalise chaque
// tentative dans la table `Notification` (§5.12, §8.3 — traçabilité).
// L'échec d'un canal n'empêche pas la tentative sur l'autre.
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(SMS_PROVIDER) private readonly smsProvider: SmsProvider,
    @Inject(EMAIL_PROVIDER) private readonly emailProvider: EmailProvider,
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly queue: Queue<SendNotificationJob>,
  ) {}

  // Voie durable : la notification est confiée à la file, qui la rejoue en
  // cas d'échec et survit à un redémarrage du process. À préférer partout où
  // l'envoi n'a pas besoin d'être terminé avant de répondre à l'utilisateur.
  //
  // Redis indisponible ne doit JAMAIS faire échouer l'action métier qui a
  // déclenché la notification (publier un article, passer commande...) : on
  // retombe alors sur un envoi direct, best-effort, comme avant l'ajout de
  // la file. On perd la reprise sur incident, pas la notification.
  async enqueue(userId: string, payload: NotifyPayload) {
    try {
      await this.queue.add(
        SEND_NOTIFICATION_JOB,
        { userId, payload },
        {
          attempts: 3,
          backoff: { type: "exponential", delay: 5000 },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      );
    } catch (error) {
      this.logger.warn(
        `File indisponible, envoi direct pour ${userId} : ${(error as Error).message}`,
      );
      await this.notifyUser(userId, payload).catch((err) =>
        this.logger.error(`Envoi direct également échoué pour ${userId} : ${(err as Error).message}`),
      );
    }
  }

  // Variante groupée : un seul aller-retour Redis pour tout un lot, au lieu
  // d'un par destinataire (le fan-out d'une mise en ligne peut en viser
  // beaucoup).
  async enqueueMany(jobs: SendNotificationJob[]) {
    if (jobs.length === 0) return;
    try {
      await this.queue.addBulk(
        jobs.map((data) => ({
          name: SEND_NOTIFICATION_JOB,
          data,
          opts: {
            attempts: 3,
            backoff: { type: "exponential" as const, delay: 5000 },
            removeOnComplete: 1000,
            removeOnFail: 5000,
          },
        })),
      );
    } catch (error) {
      this.logger.warn(
        `File indisponible, envoi direct de ${jobs.length} notification(s) : ${(error as Error).message}`,
      );
      await Promise.all(
        jobs.map((j) =>
          this.notifyUser(j.userId, j.payload).catch((err) =>
            this.logger.error(`Envoi direct échoué pour ${j.userId} : ${(err as Error).message}`),
          ),
        ),
      );
    }
  }

  async notifyUser(userId: string, payload: NotifyPayload) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    const personalized = this.personalize(payload, user.firstName);
    const results: boolean[] = [];

    if (user.phone && user.phoneVerifiedAt) {
      results.push(
        await this.dispatch(userId, NotificationChannel.SMS, personalized, () =>
          this.smsProvider.send(user.phone!, personalized.text),
        ),
      );
    }
    if (user.email && user.emailVerifiedAt) {
      results.push(
        await this.dispatch(userId, NotificationChannel.EMAIL, personalized, () =>
          this.emailProvider.send({
            to: user.email!,
            subject: personalized.subject,
            html: `<p>${personalized.text}</p>`,
            text: personalized.text,
          }),
        ),
      );
    }

    // Signale l'échec à l'appelant UNIQUEMENT si aucun canal n'a abouti.
    // C'est ce qui permet à la file de rejouer le job : sans cette remontée,
    // `dispatch` absorbait tout et les tentatives BullMQ ne se déclenchaient
    // jamais pour une panne d'envoi (seulement pour une base injoignable).
    //
    // La condition « aucun canal » est délibérée : si le SMS est passé mais
    // pas l'email, l'utilisateur a reçu le message — rejouer lui enverrait un
    // doublon sur le canal qui avait fonctionné. On préfère un email manquant
    // à deux SMS identiques.
    //
    // Aucun canal vérifié = rien à envoyer, donc rien à rejouer.
    if (results.length > 0 && results.every((ok) => !ok)) {
      throw new Error(`Aucun canal n'a abouti pour ${userId}`);
    }
  }

  // Personnalise chaque notification avec le prénom du destinataire :
  // - si le texte/sujet contient déjà le jeton {prenom} (cas des messages
  //   groupés admin, où l'admin choisit lui-même où le placer), on le
  //   remplace ;
  // - sinon (toutes les notifications système existantes, écrites sans ce
  //   jeton), on ajoute automatiquement une salutation en tête du message,
  //   pour que chaque notification individuelle reste personnalisée sans
  //   avoir à retoucher chaque appel un par un.
  private personalize(payload: NotifyPayload, firstName: string | null): NotifyPayload {
    if (!firstName) return payload;

    const hasToken = payload.subject.includes("{prenom}") || payload.text.includes("{prenom}");
    if (hasToken) {
      return {
        template: payload.template,
        subject: payload.subject.replaceAll("{prenom}", firstName),
        text: payload.text.replaceAll("{prenom}", firstName),
      };
    }

    return { ...payload, text: `${firstName}, ${payload.text}` };
  }

  // Fil de notifications in-app (cloche du header) — distinct du statut
  // d'acheminement SMS/email : une notification "lue" reste SENT/FAILED, on
  // trace juste le fait que l'utilisateur l'a consultée.
  listMine(userId: string, limit = 30) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  unreadCount(userId: string) {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { marked: true };
  }

  // Renvoie `true` si l'envoi a abouti — la trace en base reste faite dans
  // tous les cas (§ traçabilité), c'est le retour qui pilote le rejeu.
  private async dispatch(
    userId: string,
    channel: NotificationChannel,
    payload: NotifyPayload,
    send: () => Promise<void>,
  ): Promise<boolean> {
    const notification = await this.prisma.notification.create({
      data: {
        userId,
        channel,
        template: payload.template,
        payload: { subject: payload.subject, text: payload.text },
        status: NotificationStatus.PENDING,
      },
    });

    try {
      await send();
      await this.prisma.notification.update({
        where: { id: notification.id },
        data: { status: NotificationStatus.SENT, sentAt: new Date() },
      });
      return true;
    } catch (error) {
      this.logger.warn(`Échec d'envoi (${channel}) pour ${userId} : ${(error as Error).message}`);
      await this.prisma.notification.update({
        where: { id: notification.id },
        data: { status: NotificationStatus.FAILED, errorMessage: (error as Error).message },
      });
      return false;
    }
  }
}
