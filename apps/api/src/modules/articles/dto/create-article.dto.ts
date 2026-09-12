import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  MinLength,
} from "class-validator";

export class CreateArticleDto {
  @IsString()
  @MinLength(1, { message: "Choisissez une catégorie." })
  categoryId!: string;

  @IsString()
  @MinLength(1, { message: "Choisissez un grade d'état." })
  gradeId!: string;

  @IsString()
  @MinLength(3, { message: "Le titre doit contenir au moins 3 caractères." })
  @MaxLength(100)
  title!: string;

  @IsString()
  @MinLength(10, { message: "La description doit contenir au moins 10 caractères." })
  @MaxLength(2000)
  description!: string;

  @IsOptional()
  @IsString()
  brand?: string;

  @IsOptional()
  @IsString()
  size?: string;

  // Sélection via le catalogue structuré — quand fournis, dénormalisent
  // brand/size (texte) automatiquement, voir ArticlesService.
  @IsOptional()
  @IsString()
  brandId?: string;

  @IsOptional()
  @IsString()
  sizeOptionId?: string;

  @IsInt()
  @IsPositive({ message: "Le prix doit être supérieur à 0." })
  price!: number;

  @IsArray()
  @ArrayNotEmpty({ message: "Ajoutez au moins une photo." })
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @IsUrl({ require_tld: false }, { each: true, message: "URL de photo invalide." })
  photoUrls!: string[];

  @IsOptional()
  @IsInt()
  @IsPositive({ message: "La quantité doit être supérieure à 0." })
  @Max(500, { message: "Quantité maximale : 500." })
  quantity?: number;

  @IsOptional()
  @IsBoolean()
  acceptCgv?: boolean;
}
