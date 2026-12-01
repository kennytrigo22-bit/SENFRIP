import { BadRequestException, Body, Controller, Get, Post } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { ApiTags } from "@nestjs/swagger";
import { AssistantService } from "./assistant.service";
import { AssistantChatDto } from "./dto/assistant-chat.dto";

// Ouvert aux visiteurs non connectés, d'où un plafond par IP plus strict que
// la limite globale : chaque question coûte un appel au modèle.
const ASSISTANT_THROTTLE = { default: { limit: 10, ttl: 60_000 } };

@ApiTags("Assistante Katy")
@Controller("assistant")
export class AssistantController {
  constructor(private readonly assistantService: AssistantService) {}

  // Permet au site de masquer le bouton de Katy si elle n'est pas configurée.
  @Get("status")
  status() {
    return { enabled: this.assistantService.isEnabled };
  }

  @Throttle(ASSISTANT_THROTTLE)
  @Post("chat")
  chat(@Body() dto: AssistantChatDto) {
    const last = dto.messages[dto.messages.length - 1];
    if (last.role !== "user") {
      throw new BadRequestException("Le dernier message doit être une question du visiteur.");
    }
    return this.assistantService.chat(dto);
  }
}
