import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { POSITIVE_TWO_DECIMAL_AMOUNT_PATTERN } from '../../normalization/validation-patterns';

import { CategoryResponseDto } from './category-response.dto';
import { CategoryRuleResponseDto } from '../../category-rules/presentation/category-rule-response.dto';

type ApiSchemaOptionsWithAdditionalProperties = {
  name?: string;
  description?: string;
  additionalProperties?: boolean;
};

@ApiSchema({
  additionalProperties: false,
} as ApiSchemaOptionsWithAdditionalProperties)
export class CategoryConfigurationBudgetResponseDto {
  @ApiProperty({
    description: 'Positive exact two-decimal Budget amount in PHP.',
    pattern: POSITIVE_TWO_DECIMAL_AMOUNT_PATTERN.source,
    example: '250.00',
  })
  amount!: string;

  @ApiProperty({ enum: ['PHP'], example: 'PHP' })
  currency!: 'PHP';

  @ApiProperty({ enum: ['monthly', 'annual', 'selected'] }) frequency!:
    'monthly' | 'annual' | 'selected';
  @ApiProperty({ type: [Number] }) months!: number[];
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 99 })
  warningPercent!: number;
  @ApiProperty() nearLimitEnabled!: boolean;
  @ApiProperty() underuseEnabled!: boolean;
  @ApiProperty({ example: '2026-01' }) effectiveMonth!: string;
}

@ApiSchema({
  additionalProperties: false,
} as ApiSchemaOptionsWithAdditionalProperties)
export class CategoryConfigurationResponseDto {
  @ApiProperty({ type: () => CategoryResponseDto })
  category!: CategoryResponseDto;

  @ApiProperty({
    type: () => CategoryConfigurationBudgetResponseDto,
    nullable: true,
    description:
      'The last submitted schedule version, or null when the Category has none.',
  })
  budget!: CategoryConfigurationBudgetResponseDto | null;

  @ApiProperty({
    type: () => [CategoryRuleResponseDto],
    description: 'Complete Category Rules ordered by ascending identifier.',
  })
  rules!: CategoryRuleResponseDto[];

  @ApiProperty({
    description:
      'Space-wide Rule revision for detecting concurrent Rule changes.',
    pattern: '^\\d+$',
    example: '3',
  })
  rulesRevision!: string;
}
