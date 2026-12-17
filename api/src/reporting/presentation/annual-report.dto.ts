import { ApiProperty } from '@nestjs/swagger';
import { annualCoverageStatuses } from '../application/annual-report.service';
import { ReviewAmountsDto } from './monthly-review-response.dto';

export const annualYearPattern = /^(?!0000)[0-9]{4}$/u;
const monthPattern = '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$';
const moneyPattern = '^[0-9]+\\.[0-9]{2}$';

export class AnnualReportMonthDto {
  @ApiProperty({ pattern: monthPattern })
  month!: string;

  @ApiProperty({ enum: annualCoverageStatuses })
  coverageStatus!: (typeof annualCoverageStatuses)[number];

  @ApiProperty({
    type: () => ReviewAmountsDto,
    nullable: true,
    description: 'Actuals and effective allocations for a complete month.',
  })
  comparison!: ReviewAmountsDto | null;

  @ApiProperty({ pattern: moneyPattern })
  forecastAllocated!: string;
}

export class AnnualReportSummaryDto {
  @ApiProperty({
    type: () => ReviewAmountsDto,
    description: 'Totals across complete months.',
  })
  comparison!: ReviewAmountsDto;

  @ApiProperty({
    pattern: moneyPattern,
    description: 'Total allocations across all twelve months.',
  })
  forecastAllocated!: string;

  @ApiProperty({
    type: () => [AnnualReportMonthDto],
    minItems: 12,
    maxItems: 12,
  })
  months!: AnnualReportMonthDto[];
}

export class AnnualReportCategoryDto extends AnnualReportSummaryDto {
  @ApiProperty({ pattern: '^[1-9][0-9]{0,18}$' })
  categoryId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  iconKey!: string | null;

  @ApiProperty({ type: String, nullable: true })
  colorKey!: string | null;
}

export class AnnualReportDto extends AnnualReportSummaryDto {
  @ApiProperty({ pattern: annualYearPattern.source })
  year!: string;

  @ApiProperty({ pattern: monthPattern })
  currentMonth!: string;

  @ApiProperty({ type: 'integer', minimum: 0, maximum: 12 })
  completeMonthCount!: number;

  @ApiProperty({ type: () => [AnnualReportCategoryDto] })
  categories!: AnnualReportCategoryDto[];
}
