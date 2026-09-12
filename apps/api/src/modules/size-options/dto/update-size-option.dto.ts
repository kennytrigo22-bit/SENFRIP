import { PartialType } from "@nestjs/mapped-types";
import { CreateSizeOptionDto } from "./create-size-option.dto";

export class UpdateSizeOptionDto extends PartialType(CreateSizeOptionDto) {}
