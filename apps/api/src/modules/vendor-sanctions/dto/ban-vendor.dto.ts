import { IsString, MinLength } from "class-validator";

export class BanVendorDto {
  @IsString()
  @MinLength(5, { message: "Précisez le motif du bannissement (au moins 5 caractères)." })
  note!: string;
}
