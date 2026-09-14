import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { NotificationsService } from "./notifications.service";
import { NOTIFICATIONS_QUEUE, type SendNotificationJob } from "./notifications.queue";

// Consomme la file d'envoi. Un job = UNE notification pour UN destinataire :
// si l'envoi échoue, seul celui-là est rejoué, jamais tout un lot — c'est ce
// qui évite qu'une reprise renvoie des centaines de SMS déjà partis.
//
// Laisser l'erreur remonter est volontaire : c'est le signal qui déclenche la
// nouvelle tentative BullMQ. `NotificationsService.notifyUser` absorbe déjà
// les échecs SMS/email individuels (marqués FAILED en base), donc ce qui
// remonte ici est une panne franche (base injoignable, par exemple) — le seul
// cas où rejouer a du sens.
@Processor(NOTIFICATIONS_QUEUE)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(private readonly notifications: NotificationsService) {
    super();
  }

  async process(job: Job<SendNotificationJob>): Promise<void> {
    const { userId, payload } = job.data;
    try {
      await this.notifications.notifyUser(userId, payload);
    } catch (error) {
      this.logger.warn(
        `Job ${job.id} (tentative ${job.attemptsMade + 1}) échoué pour ${userId} : ${(error as Error).message}`,
      );
      throw error;
    }
  }
}
