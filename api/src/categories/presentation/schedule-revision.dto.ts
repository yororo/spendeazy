import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  Matches,
  ValidateIf,
  IsBoolean,
  IsIn,
  IsObject,
  IsString,
  ValidateNested,
} from 'class-validator';
import { POSITIVE_TWO_DECIMAL_AMOUNT_PATTERN } from '../../normalization/validation-patterns';
import { CategoryConfigurationBudgetDto } from './category-configuration.dto';
const actions = ['recurring', 'move', 'adjust', 'skip', 'restore'] as const;
const month = /^\d{4}-(0[1-9]|1[0-2])$/;
export class PreviewBudgetDto {
  @ApiProperty({ enum: actions })
  @IsIn(actions)
  action!: (typeof actions)[number];
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => CategoryConfigurationBudgetDto)
  budget?: CategoryConfigurationBudgetDto;
  @ApiPropertyOptional({ pattern: month.source })
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @Matches(month)
  originalMonth?: string;
  @ApiPropertyOptional({ pattern: month.source })
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @Matches(month)
  targetMonth?: string;
  @ApiPropertyOptional({ pattern: POSITIVE_TWO_DECIMAL_AMOUNT_PATTERN.source })
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @Matches(POSITIVE_TWO_DECIMAL_AMOUNT_PATTERN)
  amount?: string;
}
export class ConfirmBudgetDto extends PreviewBudgetDto {
  @ApiProperty() @Matches(/^[a-f0-9]{64}$/) token!: string;
  @ApiProperty() @IsBoolean() confirmCombined!: boolean;
}
export class PaymentDto {
  @ApiProperty() originalMonth!: string;
  @ApiProperty() ordinaryAmount!: string;
  @ApiProperty() amount!: string;
}
export class AllocationDto {
  @ApiProperty() total!: string;
  @ApiProperty() remaining!: string;
  @ApiProperty({ type: [PaymentDto] }) payments!: PaymentDto[];
}
export class AffectedMonthDto {
  @ApiProperty() month!: string;
  @ApiProperty() actual!: string;
  @ApiProperty() planBefore!: string;
  @ApiProperty() planAfter!: string;
  @ApiProperty() before!: AllocationDto;
  @ApiProperty() after!: AllocationDto;
}
export class BudgetPreviewDto {
  @ApiProperty() token!: string;
  @ApiProperty() requiresCombinedConfirmation!: boolean;
  @ApiProperty({ type: [AffectedMonthDto] })
  affectedMonths!: AffectedMonthDto[];
}
