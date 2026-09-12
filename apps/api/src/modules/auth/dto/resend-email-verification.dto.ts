import { IsEmail } from "class-validator";

export class ResendEmailVerificationDto {
  @IsEmail({}, { message: "Adresse email invalide." })
  email!: string;
}
