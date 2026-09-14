import { Global, Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { NotificationsService } from "./notifications.service";
import { NotificationsController } from "./notifications.controller";
import { NotificationsProcessor } from "./notifications.processor";
import { NOTIFICATIONS_QUEUE, parseRedisUrl } from "./notifications.queue";

@Global()
@Module({
  imports: [
    // La connexion Redis est déclarée ici plutôt que globalement : la file
    // d'envoi est le seul consommateur de Redis pour l'instant.
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          ...parseRedisUrl(config.get<string>("redis.url")),
          // Sans plafond, ioredis retente indéfiniment et chaque `add()`
          // reste pendu quand Redis est absent. On veut au contraire un
          // échec rapide pour basculer sur l'envoi direct (voir
          // NotificationsService.enqueue).
          maxRetriesPerRequest: 2,
          enableOfflineQueue: false,
        },
      }),
    }),
    BullModule.registerQueue({ name: NOTIFICATIONS_QUEUE }),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationsProcessor],
  exports: [NotificationsService],
})
export class NotificationsModule {}
