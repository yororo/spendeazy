import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';
import {
  requireAuthenticatedUserId,
  type AuthenticatedRequest,
} from '../../authentication/authentication';
import { ApiStandardErrorResponses } from '../../http/api-error.dto';
import { SpaceAccessService } from '../../spaces/application/space-access.service';
import { SpaceParamsDto } from '../../spaces/presentation/space.dto';
import { AnnualReportService } from '../application/annual-report.service';
import { AnnualReportDto, annualYearPattern } from './annual-report.dto';

class AnnualReportQueryDto {
  @ApiPropertyOptional({
    pattern: annualYearPattern.source,
    description: 'Calendar year. Defaults to the current year in Manila.',
  })
  @IsOptional()
  @IsString()
  @Matches(annualYearPattern)
  year?: string;
}

@Controller('users/me/spaces/:spaceId/reporting/annual')
@ApiTags('Annual Reports')
export class SpaceAnnualReportController {
  constructor(
    private readonly annualReport: AnnualReportService,
    private readonly access: SpaceAccessService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Get complete-month spending and full-year allocations.',
  })
  @ApiOkResponse({ type: AnnualReportDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'NotAcceptableError',
    'InternalError',
  )
  async getAnnualReport(
    @Req() request: AuthenticatedRequest,
    @Param() params: SpaceParamsDto,
    @Query() query: AnnualReportQueryDto,
  ): Promise<AnnualReportDto> {
    await this.access.requireReadAccess(
      requireAuthenticatedUserId(request),
      params.spaceId,
    );
    return this.annualReport.getInSpace(params.spaceId, query.year);
  }
}
