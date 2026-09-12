import { IsNotEmpty, IsString } from "class-validator";

export class AssignPointRelaisAgentDto {
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @IsString()
  @IsNotEmpty()
  pointRelaisId!: string;
}
