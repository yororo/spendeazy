import { ApiProperty, PickType } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { CategoryResponseDto } from './category-response.dto';
import { CategoryConfigurationBudgetResponseDto } from './category-configuration-response.dto';
import { PaymentDto } from './schedule-revision.dto';
import { SpaceCategoryParamsDto } from './space-category.dto';

export class BudgetPlanParamsDto extends PickType(SpaceCategoryParamsDto, [
  'spaceId',
]) {}

export class BudgetPlanQueryDto {
  @ApiProperty({ example: '2026-11' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  month!: string;
}

export class BudgetExceptionDto {
  @ApiProperty({ type: String }) originalMonth!: string;
  @ApiProperty({ type: String, nullable: true }) targetMonth!: string | null;
  @ApiProperty({ type: String, nullable: true }) amountOverride!: string | null;
  @ApiProperty() skipped!: boolean;
}

export class UpcomingBudgetDto {
  @ApiProperty() month!: string;
  @ApiProperty() amount!: string;
}

export class BudgetPlanCategoryDto {
  @ApiProperty({ type: CategoryResponseDto }) category!: CategoryResponseDto;
  @ApiProperty({ type: CategoryConfigurationBudgetResponseDto, nullable: true })
  version!: CategoryConfigurationBudgetResponseDto | null;
  @ApiProperty() total!: string;
  @ApiProperty({ type: [PaymentDto] }) payments!: PaymentDto[];
  @ApiProperty({ type: [BudgetExceptionDto] })
  exceptions!: BudgetExceptionDto[];
  @ApiProperty({ type: UpcomingBudgetDto, nullable: true })
  upcoming!: UpcomingBudgetDto | null;
}
