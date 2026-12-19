import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { POSITIVE_INTEGER_ID_PATTERN } from '../../normalization/validation-patterns';
import { SpaceParamsDto } from '../../spaces/presentation/space.dto';

const MONTH = /^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/u;
const DATE = /^(?!0000)[0-9]{4}-[0-9]{2}-[0-9]{2}$/u;
const REASONS = [
  'no_activity',
  'already_recorded',
  'independently_checked',
] as const;
const STATUSES = [
  'complete',
  'incomplete',
  'unconfirmed',
  'in_progress',
] as const;

export class FinancialAccountParamsDto extends SpaceParamsDto {
  @ApiProperty({ pattern: POSITIVE_INTEGER_ID_PATTERN.source, maxLength: 19 })
  @MaxLength(19)
  @Matches(POSITIVE_INTEGER_ID_PATTERN)
  accountId!: string;
}

export class CoverageConfirmationParamsDto extends FinancialAccountParamsDto {
  @ApiProperty({ pattern: POSITIVE_INTEGER_ID_PATTERN.source, maxLength: 19 })
  @MaxLength(19)
  @Matches(POSITIVE_INTEGER_ID_PATTERN)
  confirmationId!: string;
}

export class CoverageMonthParamsDto extends SpaceParamsDto {
  @ApiProperty({ pattern: MONTH.source, example: '2026-11' })
  @Matches(MONTH)
  month!: string;
}

export class UpdateFinancialAccountDto {
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  nickname?: string | null;

  @ApiPropertyOptional({ type: String, pattern: MONTH.source })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Matches(MONTH)
  startMonth?: string;

  @ApiPropertyOptional({ type: String, nullable: true, pattern: MONTH.source })
  @IsOptional()
  @Matches(MONTH)
  endMonth?: string | null;
}

export class CoverageRangeDto {
  @ApiProperty({ pattern: DATE.source, format: 'date' })
  @Matches(DATE)
  fromDate!: string;

  @ApiProperty({ pattern: DATE.source, format: 'date' })
  @Matches(DATE)
  toDate!: string;
}

export class ConfirmCoverageDto extends CoverageRangeDto {
  @ApiProperty({ enum: REASONS })
  @IsIn(REASONS)
  reason!: (typeof REASONS)[number];
}

export class CoverageConfirmationDto extends ConfirmCoverageDto {
  @ApiProperty() id!: string;
  @ApiProperty() accountId!: string;
  @ApiProperty() confirmedAt!: Date;
}

export class AccountImportDto {
  @ApiProperty() accountId!: string;
  @ApiProperty() importId!: string;
  @ApiProperty({ type: String, nullable: true, format: 'date' })
  fromDate!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date' })
  toDate!: string | null;
}

export class FinancialAccountDto {
  @ApiProperty() id!: string;
  @ApiProperty() provider!: string;
  @ApiProperty({ enum: ['credit_card', 'e_wallet'] })
  statementType!: 'credit_card' | 'e_wallet';
  @ApiProperty({ type: String, nullable: true }) accountFormat!: string | null;
  @ApiProperty({ type: String, nullable: true }) nickname!: string | null;
  @ApiProperty({ type: String, nullable: true }) lastFour!: string | null;
  @ApiProperty({ pattern: MONTH.source }) startMonth!: string;
  @ApiProperty({ type: String, nullable: true, pattern: MONTH.source })
  endMonth!: string | null;
}

export class CoverageSettingsDto {
  @ApiProperty({ type: [FinancialAccountDto] })
  accounts!: FinancialAccountDto[];
  @ApiProperty({ type: [AccountImportDto] }) imports!: AccountImportDto[];
  @ApiProperty({ type: [CoverageConfirmationDto] })
  confirmations!: CoverageConfirmationDto[];
}

class AccountMonthCoverageDto {
  @ApiProperty() accountId!: string;
  @ApiProperty({ type: [CoverageRangeDto] }) statements!: CoverageRangeDto[];
  @ApiProperty({ type: [CoverageRangeDto] }) confirmations!: CoverageRangeDto[];
  @ApiProperty({ type: [CoverageRangeDto] }) gaps!: CoverageRangeDto[];
  @ApiProperty() hasUndatedStatement!: boolean;
}

export class MonthCoverageDto {
  @ApiProperty({ pattern: MONTH.source }) month!: string;
  @ApiProperty({ enum: STATUSES }) status!: (typeof STATUSES)[number];
  @ApiProperty({ type: [AccountMonthCoverageDto] })
  accounts!: AccountMonthCoverageDto[];
}
