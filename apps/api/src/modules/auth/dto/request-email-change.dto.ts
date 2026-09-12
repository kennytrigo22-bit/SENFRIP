import { IsEmail } from "class-validator";

export class RequestEmailChangeDto {
  @IsEmail({}, { message: "Email invalide." })
  newEmail!: string;
}
