import { Module } from "@nestjs/common";
import { ArticlesModule } from "../articles/articles.module";
import { StorageModule } from "../../storage/storage.module";
import { AssistantController } from "./assistant.controller";
import { AssistantService } from "./assistant.service";
import { AssistantToolsService } from "./assistant-tools";

@Module({
  imports: [ArticlesModule, StorageModule],
  controllers: [AssistantController],
  providers: [AssistantService, AssistantToolsService],
})
export class AssistantModule {}
