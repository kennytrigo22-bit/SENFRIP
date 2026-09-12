import { IsInt, Min } from "class-validator";

export class ConfirmDeliveryDto {
  @IsInt()
  @Min(0)
  cashCollected!: number;
}
