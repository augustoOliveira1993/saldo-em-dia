import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsBoolean,
  IsArray,
  ArrayMaxSize,
  ArrayMinSize,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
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

  @ApiProperty({
    example: "500.00",
    description: "Saldo de abertura em reais, com até duas casas.",
  })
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

  @ApiPropertyOptional({ enum: ["SHARED", "INCOME_SOURCE"] })
  @IsOptional()
  @IsIn(["SHARED", "INCOME_SOURCE"])
  fundingType?: "SHARED" | "INCOME_SOURCE";

  @ApiPropertyOptional({ description: "Fonte de renda que paga esta conta." })
  @IsOptional()
  @IsString()
  fundingSourceId?: string;
}

export class UpdateIncomeSourceDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiProperty({
    example: "2026-12",
    description: "Competência em que a nova revisão passa a valer.",
  })
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  effectiveFrom!: string;

  @ApiPropertyOptional({ example: "Salário principal" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ example: "4000.00" })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,12}([,.]\d{1,2})?$/)
  amount?: string;

  @ApiPropertyOptional({ example: 5, minimum: 1, maximum: 31 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  expectedDay?: number;

  @ApiPropertyOptional({ example: "Salário" })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  category?: string;

  @ApiPropertyOptional({
    example: false,
    description: "Desativa a geração futura sem apagar o histórico.",
  })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateExpenseRuleDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiProperty({
    example: "2026-12",
    description: "Competência em que a nova revisão passa a valer.",
  })
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  effectiveFrom!: string;

  @ApiPropertyOptional({ example: "Aluguel" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ example: "Moradia" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  category?: string;

  @ApiPropertyOptional({ example: "1500.00" })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,12}([,.]\d{1,2})?$/)
  amount?: string;

  @ApiPropertyOptional({ example: 6, minimum: 1, maximum: 31 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  dueDay?: number;

  @ApiPropertyOptional({ enum: ["UNSPECIFIED", "SHARED", "INCOME_SOURCE"] })
  @IsOptional()
  @IsIn(["UNSPECIFIED", "SHARED", "INCOME_SOURCE"])
  fundingType?: "UNSPECIFIED" | "SHARED" | "INCOME_SOURCE";

  @ApiPropertyOptional({ description: "Fonte de renda que pagará esta conta." })
  @IsOptional()
  @IsString()
  fundingSourceId?: string;

  @ApiPropertyOptional({
    example: false,
    description: "Desativa a geração futura sem apagar o histórico.",
  })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class CancelOccurrenceDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  version!: number;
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

  @ApiPropertyOptional({ enum: ["SHARED", "INCOME_SOURCE"] })
  @IsOptional()
  @IsIn(["SHARED", "INCOME_SOURCE"])
  fundingType?: "SHARED" | "INCOME_SOURCE";

  @ApiPropertyOptional({ description: "Fonte de renda que paga esta conta." })
  @IsOptional()
  @IsString()
  fundingSourceId?: string;
}

export class HistoricalImportRowDto {
  @ApiProperty({ example: "agosto" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  sourceSheet!: string;

  @ApiProperty({ example: "B2" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  sourceCell!: string;

  @ApiProperty({ example: "2026-08" })
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  competence!: string;

  @ApiProperty({ enum: ["INCOME", "EXPENSE"] })
  @IsIn(["INCOME", "EXPENSE"])
  kind!: "INCOME" | "EXPENSE";

  @ApiProperty({ example: "CARTAO ALESSANDRA" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  description!: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 40 })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  category!: string | null;

  @ApiProperty({ example: "357.00" })
  @IsString()
  @Matches(/^\d{1,12}([,.]\d{1,2})?$/)
  amount!: string;

  @ApiProperty({ example: "2026-08-31" })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  expectedDate!: string;

  @ApiProperty({ example: "357.00" })
  @IsString()
  @Matches(/^\d{1,12}([,.]\d{1,2})?$/)
  settledAmount!: string;

  @ApiPropertyOptional({ example: "2026-08-31", nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  settledOn!: string | null;

  @ApiPropertyOptional({ enum: ["SHARED", "INCOME_SOURCE"] })
  @IsOptional()
  @IsIn(["SHARED", "INCOME_SOURCE"])
  fundingType?: "SHARED" | "INCOME_SOURCE";

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fundingSourceId?: string;
}

export class HistoricalImportDto {
  @ApiProperty({ example: "Conta ano 2026.xlsx" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  sourceFileName!: string;

  @ApiProperty({ type: [HistoricalImportRowDto], maxItems: 200 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => HistoricalImportRowDto)
  rows!: HistoricalImportRowDto[];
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

  @ApiPropertyOptional({ example: "Moradia" })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  category?: string;

  @ApiPropertyOptional({ enum: ["UNSPECIFIED", "SHARED", "INCOME_SOURCE"] })
  @IsOptional()
  @IsIn(["UNSPECIFIED", "SHARED", "INCOME_SOURCE"])
  fundingType?: "UNSPECIFIED" | "SHARED" | "INCOME_SOURCE";

  @ApiPropertyOptional({ description: "Fonte que financia uma despesa." })
  @IsOptional()
  @IsString()
  fundingSourceId?: string;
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

export class MonthLedgerQueryDto {
  @ApiProperty({ enum: ["INCOME", "EXPENSE"] })
  @IsIn(["INCOME", "EXPENSE"])
  kind!: "INCOME" | "EXPENSE";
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

export class AnnualOverviewQueryDto {
  @ApiProperty({ example: 2026, minimum: 1900, maximum: 2100 })
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  @Max(2100)
  year!: number;
}

export class AnnualExpenseComparisonQueryDto {
  @ApiProperty({ example: "2026-10", description: "Competência base da comparação." })
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  fromCompetence!: string;

  @ApiProperty({ example: "2026-12", description: "Competência comparada com o mês base." })
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  toCompetence!: string;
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
