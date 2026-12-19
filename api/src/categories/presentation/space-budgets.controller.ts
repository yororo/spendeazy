import {
  Body,
  Get,
  Query,
  Controller,
  Post,
  Put,
  HttpCode,
  Param,
  Req,
} from '@nestjs/common';
import { warningSettings } from '../application/budget-warnings';
import {
  BudgetPlanCategoryDto,
  BudgetPlanParamsDto,
  BudgetPlanQueryDto,
} from './budget-plan.dto';
import { toSpaceCategoryResponse } from './category-response.mapper';
import { ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CategoryConfigurationsService } from '../application/category-configurations.service';
import {
  PreviewBudgetDto,
  ConfirmBudgetDto,
  BudgetPreviewDto,
} from './schedule-revision.dto';
import {
  requireAuthenticatedUserId,
  type AuthenticatedRequest,
} from '../../authentication/authentication';
import { ApiStandardErrorResponses } from '../../http/api-error.dto';
import { POSITIVE_INTEGER_ID_PATTERN } from '../../normalization/validation-patterns';
import { SpaceAccessService } from '../../spaces/application/space-access.service';
import { SpaceCategoryParamsDto } from './space-category.dto';

@Controller('users/me/spaces/:spaceId/categories/:categoryId/budget')
@ApiTags('Budgets')
@ApiParam({
  name: 'spaceId',
  description: 'Positive bigint Space identifier encoded as a string.',
  schema: {
    type: 'string',
    pattern: POSITIVE_INTEGER_ID_PATTERN.source,
    example: '7',
  },
})
@ApiParam({
  name: 'categoryId',
  description: 'Positive bigint Category identifier encoded as a string.',
  schema: {
    type: 'string',
    pattern: POSITIVE_INTEGER_ID_PATTERN.source,
    example: '42',
  },
})
export class SpaceBudgetsController {
  constructor(
    private readonly budgetsService: CategoryConfigurationsService,
    private readonly spaceAccessService: SpaceAccessService,
  ) {}

  @Post('preview')
  @HttpCode(200)
  @ApiResponse({ status: 200, type: BudgetPreviewDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'ConflictError',
    'NotAcceptableError',
    'UnsupportedMediaTypeError',
    'HttpError',
    'InternalError',
  )
  async preview(
    @Req() request: AuthenticatedRequest,
    @Param() { spaceId, categoryId }: SpaceCategoryParamsDto,
    @Body() input: PreviewBudgetDto,
  ) {
    await this.spaceAccessService.requireWriteAccess(
      requireAuthenticatedUserId(request),
      spaceId,
    );
    return this.budgetsService.reviseBudget(spaceId, categoryId, input);
  }

  @Put()
  @ApiResponse({ status: 200, type: BudgetPreviewDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'ConflictError',
    'NotAcceptableError',
    'UnsupportedMediaTypeError',
    'HttpError',
    'InternalError',
  )
  async confirm(
    @Req() request: AuthenticatedRequest,
    @Param() { spaceId, categoryId }: SpaceCategoryParamsDto,
    @Body() input: ConfirmBudgetDto,
  ) {
    await this.spaceAccessService.requireWriteAccess(
      requireAuthenticatedUserId(request),
      spaceId,
    );
    return this.budgetsService.reviseBudget(spaceId, categoryId, input, input);
  }
}

@Controller('users/me/spaces/:spaceId/budget-plan')
@ApiTags('Budgets')
@ApiParam({
  name: 'spaceId',
  schema: { type: 'string', pattern: POSITIVE_INTEGER_ID_PATTERN.source },
})
export class SpaceBudgetPlanController {
  constructor(
    private readonly budgetsService: CategoryConfigurationsService,
    private readonly spaceAccessService: SpaceAccessService,
  ) {}

  @Get()
  @ApiResponse({ status: 200, type: [BudgetPlanCategoryDto] })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'HttpError',
    'InternalError',
  )
  async read(
    @Req() request: AuthenticatedRequest,
    @Param() { spaceId }: BudgetPlanParamsDto,
    @Query() { month }: BudgetPlanQueryDto,
  ): Promise<BudgetPlanCategoryDto[]> {
    await this.spaceAccessService.requireReadAccess(
      requireAuthenticatedUserId(request),
      spaceId,
    );
    const rows = await this.budgetsService.readBudgetPlan(spaceId, month);
    return rows.map(
      ({ category, version, total, payments, exceptions, upcoming }) => ({
        category: toSpaceCategoryResponse(category),
        version: version
          ? {
              amount: version.amount,
              effectiveMonth: version.effectiveMonth,
              months: [...version.months],
              frequency: version.frequency,
              currency: 'PHP',
              ...warningSettings(version),
            }
          : null,
        total,
        payments,
        exceptions: exceptions.map(
          ({ originalMonth, targetMonth, amountOverride, skipped }) => ({
            originalMonth,
            targetMonth,
            amountOverride,
            skipped,
          }),
        ),
        upcoming,
      }),
    );
  }
}
