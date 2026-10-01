import { Module } from "@nestjs/common";
import { ArticlesController } from "./articles.controller";
import { ArticlesModerationController } from "./articles-moderation.controller";
import { ArticlesService } from "./articles.service";
import { AgreementsModule } from "../agreements/agreements.module";
import { GradesModule } from "../grades/grades.module";
import { BrandsModule } from "../brands/brands.module";
import { SizeOptionsModule } from "../size-options/size-options.module";
import { BlocksModule } from "../blocks/blocks.module";
import { SavedSearchesModule } from "../saved-searches/saved-searches.module";
import { StorageModule } from "../../storage/storage.module";

@Module({
  imports: [AgreementsModule, GradesModule, BrandsModule, SizeOptionsModule, BlocksModule, SavedSearchesModule, StorageModule],
  controllers: [ArticlesController, ArticlesModerationController],
  providers: [ArticlesService],
  exports: [ArticlesService],
})
export class ArticlesModule {}
