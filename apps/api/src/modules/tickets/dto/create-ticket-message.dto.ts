import { ArrayMaxSize, IsArray, IsOptional, IsString, IsUrl, MaxLength } from "class-validator";

export class CreateTicketMessageDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  text?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsUrl({ require_tld: false }, { each: true })
  photoUrls?: string[];

  @IsOptional()
  @IsUrl({ require_tld: false })
  voiceNoteUrl?: string;
}
