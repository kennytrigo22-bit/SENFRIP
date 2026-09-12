import { IsInt, IsPositive } from "class-validator";

export class SetNegotiatedPriceDto {
  @IsInt()
  @IsPositive({ message: "Le prix doit être supérieur à 0." })
  price!: number;
}
