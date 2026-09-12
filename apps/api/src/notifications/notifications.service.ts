import { Inject, Injectable, Logger } from "@nestjs/common";
import { NotificationChannel, NotificationStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { SMS_PROVIDER, SmsProvider } from "../common/providers/sms/sms-provider.interface";
import { EMAIL_PROVIDER, EmailProvider } from "../common/providers/email/email-provider.interface";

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
  ) {}

  async notifyUser(userId: string, payload: NotifyPayload) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    const personalized = this.personalize(payload, user.firstName);

    if (user.phone && user.phoneVerifiedAt) {
      await this.dispatch(userId, NotificationChannel.SMS, personalized, () =>
        this.smsProvider.send(user.phone!, personalized.text),
      );
    }
    if (user.email && user.emailVerifiedAt) {
      await this.dispatch(userId, NotificationChannel.EMAIL, personalized, () =>
        this.emailProvider.send({
          to: user.email!,
          subject: personalized.subject,
          html: `<p>${personalized.text}</p>`,
          text: personalized.text,
        }),
      );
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

  private async dispatch(
    userId: string,
    channel: NotificationChannel,
    payload: NotifyPayload,
    send: () => Promise<void>,
  ) {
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
    } catch (error) {
      this.logger.warn(`Échec d'envoi (${channel}) pour ${userId} : ${(error as Error).message}`);
      await this.prisma.notification.update({
        where: { id: notification.id },
        data: { status: NotificationStatus.FAILED, errorMessage: (error as Error).message },
      });
    }
  }
}
