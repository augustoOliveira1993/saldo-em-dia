import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export class CreateWorkspaceDto {
  @ApiProperty({ example: "Meu espaço financeiro" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @ApiProperty({ example: "500.00", description: "Saldo de abertura em reais, com até duas casas." })
  @IsString()
  @Matches(/^-?\d{1,12}([,.]\d{1,2})?$/)
  openingBalance!: string;

  @ApiPropertyOptional({ example: "2026-12-01" })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate?: string;
}

export class CreateSourceDto {
  @ApiProperty({ example: "Salário principal" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @ApiProperty({ example: "4000.00" })
  @IsString()
  @Matches(/^\d{1,12}([,.]\d{1,2})?$/)
  amount!: string;

  @ApiProperty({ example: 5, minimum: 1, maximum: 31 })
  @IsInt()
  @Min(1)
  @Max(31)
  expectedDay!: number;

  @ApiProperty({ example: "2026-12" })
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  competence!: string;

  @ApiPropertyOptional({ example: "Salário" })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  category?: string;
}

export class CreateExpenseRuleDto {
  @ApiProperty({ example: "Aluguel" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @ApiProperty({ example: "Moradia" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  category!: string;

  @ApiProperty({ example: "1500.00" })
  @IsString()
  @Matches(/^\d{1,12}([,.]\d{1,2})?$/)
  amount!: string;

  @ApiProperty({ example: 6, minimum: 1, maximum: 31 })
  @IsInt()
  @Min(1)
  @Max(31)
  dueDay!: number;

  @ApiProperty({ example: "2026-12" })
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  competence!: string;
}

export class CreateOccurrenceDto {
  @ApiProperty({ enum: ["INCOME", "EXPENSE"] })
  @IsIn(["INCOME", "EXPENSE"])
  kind!: "INCOME" | "EXPENSE";

  @ApiProperty({ example: "Freelance" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  description!: string;

  @ApiPropertyOptional({ example: "Extra" })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  category?: string;

  @ApiProperty({ example: "850.00" })
  @IsString()
  @Matches(/^\d{1,12}([,.]\d{1,2})?$/)
  amount!: string;

  @ApiProperty({ example: "2026-12-20" })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  expectedDate!: string;

  @ApiProperty({ example: "2026-12" })
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  competence!: string;
}

export class SettleOccurrenceDto {
  @ApiProperty({ example: "100.00" })
  @IsString()
  @Matches(/^\d{1,12}([,.]\d{1,2})?$/)
  amount!: string;

  @ApiProperty({ example: "2026-12-08" })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  settledOn!: string;

  @ApiPropertyOptional({ example: "Pix" })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  method?: string;

  @ApiPropertyOptional({ example: "Pagamento manual" })
  @IsOptional()
  @IsString()
  @MaxLength(280)
  note?: string;
}

export class ReverseMovementDto {
  @ApiProperty({ example: "Valor registrado na conta incorreta." })
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  reason!: string;
}

export class UpdateOccurrenceDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiPropertyOptional({ example: "1500.00" })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,12}([,.]\d{1,2})?$/)
  amount?: string;

  @ApiPropertyOptional({ example: "2026-12-15" })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  expectedDate?: string;

  @ApiPropertyOptional({ example: "Mercado do mês" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  description?: string;
}

export class CloseMonthDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  confirmPending!: boolean;
}

export class ReopenMonthDto {
  @ApiProperty({ example: "Correção de lançamento em competência anterior." })
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  reason!: string;
}

export class OccurrenceQueryDto {
  @ApiProperty({ example: "2026-12" })
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  month!: string;

  @ApiPropertyOptional({ enum: ["INCOME", "EXPENSE"] })
  @IsOptional()
  @IsIn(["INCOME", "EXPENSE"])
  kind?: "INCOME" | "EXPENSE";

  @ApiPropertyOptional({ enum: ["all", "open", "done"] })
  @IsOptional()
  @IsIn(["all", "open", "done"])
  status?: "all" | "open" | "done";

  @ApiPropertyOptional({ example: "aluguel" })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 50;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  cursor?: string;
}

export class MovementQueryDto {
  @ApiPropertyOptional({ example: "2026-12" })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  month?: string;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 50;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  cursor?: string;
}
