import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ScheduleModule } from "@nestjs/schedule";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { APP_GUARD } from "@nestjs/core";
import configuration from "./config/configuration";
import { validate } from "./config/env.validation";
import { PrismaModule } from "./prisma/prisma.module";
import { StorageModule } from "./storage/storage.module";
import { SystemParametersModule } from "./system-parameters/system-parameters.module";
import { SmsModule } from "./common/providers/sms/sms.module";
import { EmailModule } from "./common/providers/email/email.module";
import { PayoutModule } from "./common/providers/payout/payout.module";
import { HealthModule } from "./modules/health/health.module";
import { AuthModule } from "./modules/auth/auth.module";
import { UsersModule } from "./modules/users/users.module";
import { AgreementsModule } from "./modules/agreements/agreements.module";
import { PointsRelaisModule } from "./modules/points-relais/points-relais.module";
import { UploadsModule } from "./modules/uploads/uploads.module";
import { CategoriesModule } from "./modules/categories/categories.module";
import { GradesModule } from "./modules/grades/grades.module";
import { BrandsModule } from "./modules/brands/brands.module";
import { SizeOptionsModule } from "./modules/size-options/size-options.module";
import { ArticlesModule } from "./modules/articles/articles.module";
import { DeliveryZonesModule } from "./modules/delivery-zones/delivery-zones.module";
import { AddressesModule } from "./modules/addresses/addresses.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { CartModule } from "./modules/cart/cart.module";
import { OrdersModule } from "./modules/orders/orders.module";
import { PointRelaisAgentsModule } from "./modules/point-relais-agents/point-relais-agents.module";
import { VendorSettlementsModule } from "./modules/vendor-settlements/vendor-settlements.module";
import { VendorSanctionsModule } from "./modules/vendor-sanctions/vendor-sanctions.module";
import { DisputesModule } from "./modules/disputes/disputes.module";
import { ReviewsModule } from "./modules/reviews/reviews.module";
import { FavoritesModule } from "./modules/favorites/favorites.module";
import { AdminStatsModule } from "./modules/admin-stats/admin-stats.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { AnalyticsModule } from "./modules/analytics/analytics.module";
import { PromoCodesModule } from "./modules/promo-codes/promo-codes.module";
import { BundleDiscountsModule } from "./modules/bundle-discounts/bundle-discounts.module";
import { FollowsModule } from "./modules/follows/follows.module";
import { BlocksModule } from "./modules/blocks/blocks.module";
import { ChatModule } from "./modules/chat/chat.module";
import { VendorsModule } from "./modules/vendors/vendors.module";
import { SavedSearchesModule } from "./modules/saved-searches/saved-searches.module";
import { ListingBoostsModule } from "./modules/listing-boosts/listing-boosts.module";
import { AdminUsersModule } from "./modules/admin-users/admin-users.module";
import { TicketsModule } from "./modules/tickets/tickets.module";
import { FeedbackModule } from "./modules/feedback/feedback.module";
import { ExportsModule } from "./modules/exports/exports.module";
import { SiteContentModule } from "./modules/site-content/site-content.module";
import { AssistantModule } from "./modules/assistant/assistant.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate,
    }),
    ThrottlerModule.forRoot([
      {
        // Limite par défaut, appliquée à toute l'API sauf override par endpoint
        // sensible (login/OTP) avec des limites plus strictes en Phase 1.
        ttl: 60_000,
        limit: 120,
      },
    ]),
    ScheduleModule.forRoot(),
    PrismaModule,
    StorageModule,
    SystemParametersModule,
    SmsModule,
    EmailModule,
    PayoutModule,
    NotificationsModule,
    HealthModule,
    AuthModule,
    UsersModule,
    AgreementsModule,
    PointsRelaisModule,
    UploadsModule,
    CategoriesModule,
    GradesModule,
    BrandsModule,
    SizeOptionsModule,
    ArticlesModule,
    DeliveryZonesModule,
    AddressesModule,
    CartModule,
    OrdersModule,
    PointRelaisAgentsModule,
    VendorSettlementsModule,
    VendorSanctionsModule,
    DisputesModule,
    ReviewsModule,
    FavoritesModule,
    AdminStatsModule,
    ReportsModule,
    AnalyticsModule,
    PromoCodesModule,
    BundleDiscountsModule,
    FollowsModule,
    BlocksModule,
    ChatModule,
    VendorsModule,
    SavedSearchesModule,
    ListingBoostsModule,
    AdminUsersModule,
    TicketsModule,
    FeedbackModule,
    ExportsModule,
    SiteContentModule,
    AssistantModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
