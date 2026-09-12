import { Module } from "@nestjs/common";
import { VendorsService } from "./vendors.service";
import { VendorsController } from "./vendors.controller";
import { ArticlesModule } from "../articles/articles.module";
import { FollowsModule } from "../follows/follows.module";
import { BlocksModule } from "../blocks/blocks.module";

@Module({
  imports: [ArticlesModule, FollowsModule, BlocksModule],
  controllers: [VendorsController],
  providers: [VendorsService],
})
export class VendorsModule {}
