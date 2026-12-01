import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from "class-validator";

export class AssistantMessageDto {
  @IsIn(["user", "assistant"])
  role!: "user" | "assistant";

  @IsString()
  @MinLength(1)
  @MaxLength(2000, { message: "Message trop long (2000 caractères maximum)." })
  content!: string;
}

export class AssistantChatDto {
  // L'historique est renvoyé par le navigateur à chaque question (rien n'est
  // conservé côté serveur). Plafonné pour borner le coût d'une conversation.
  @ValidateNested({ each: true })
  @Type(() => AssistantMessageDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(20, { message: "Conversation trop longue : recommencez une nouvelle discussion." })
  messages!: AssistantMessageDto[];

  // "voice" : réponse courte et adaptée à la lecture à voix haute.
  @IsOptional()
  @IsIn(["text", "voice"])
  mode?: "text" | "voice";
}
