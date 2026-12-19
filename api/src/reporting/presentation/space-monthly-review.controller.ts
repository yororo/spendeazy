import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches } from 'class-validator';
import {
  requireAuthenticatedUserId,
  type AuthenticatedRequest,
} from '../../authentication/authentication';
import { ApiStandardErrorResponses } from '../../http/api-error.dto';
import { POSITIVE_INTEGER_ID_PATTERN } from '../../normalization/validation-patterns';
import { SpaceAccessService } from '../../spaces/application/space-access.service';
import { SpaceParamsDto } from '../../spaces/presentation/space.dto';
import { MonthlyReviewService } from '../application/monthly-review.service';
import { SpendingHabitsService } from '../application/spending-habits.service';
import type {
  HabitDismissal,
  SpendingHabit,
} from '../application/spending-habit-store';
import type { HabitProgress } from '../application/habit-progress';
import {
  MonthlyReviewDto,
  ReviewMonthOptionsDto,
  ReviewInvestigationDto,
  SpendingHabitsDto,
  SpendingHabitDto,
  HabitDismissalDto,
} from './monthly-review-response.dto';

const monthPattern = /^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/u;
const revisionPattern = /^[a-f0-9]{64}$/u;
const investigationWindows = ['6', '12', 'ytd'] as const;

class ReviewMonthParamsDto extends SpaceParamsDto {
  @ApiProperty({ pattern: monthPattern.source })
  @IsString()
  @Matches(monthPattern)
  month!: string;
}

class InvestigationParamsDto extends ReviewMonthParamsDto {
  @ApiProperty({ pattern: POSITIVE_INTEGER_ID_PATTERN.source })
  @IsString()
  @Matches(POSITIVE_INTEGER_ID_PATTERN)
  categoryId!: string;
}

class InvestigationQueryDto {
  @ApiPropertyOptional({ enum: investigationWindows, default: '6' })
  @IsOptional()
  @IsIn(investigationWindows)
  window?: (typeof investigationWindows)[number];
}

class HabitParamsDto extends SpaceParamsDto {
  @ApiProperty({ pattern: POSITIVE_INTEGER_ID_PATTERN.source })
  @IsString()
  @Matches(POSITIVE_INTEGER_ID_PATTERN)
  habitId!: string;
}

class ReviewRevisionDto {
  @ApiProperty({ pattern: revisionPattern.source })
  @IsString()
  @Matches(revisionPattern)
  revision!: string;
}

class HabitSourceDto {
  @ApiProperty({ pattern: monthPattern.source })
  @IsString()
  @Matches(monthPattern)
  month!: string;

  @ApiProperty({ pattern: POSITIVE_INTEGER_ID_PATTERN.source })
  @IsString()
  @Matches(POSITIVE_INTEGER_ID_PATTERN)
  categoryId!: string;
}

@Controller('users/me/spaces/:spaceId/reporting/monthly-review')
@ApiTags('Monthly Review')
export class SpaceMonthlyReviewController {
  constructor(
    private readonly review: MonthlyReviewService,
    private readonly habits: SpendingHabitsService,
    private readonly access: SpaceAccessService,
  ) {}

  @Get('months')
  @ApiOperation({
    summary: 'Get review month options and the latest Complete Month.',
  })
  @ApiOkResponse({ type: ReviewMonthOptionsDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'NotAcceptableError',
    'InternalError',
  )
  async getMonths(
    @Req() request: AuthenticatedRequest,
    @Param() params: SpaceParamsDto,
  ): Promise<ReviewMonthOptionsDto> {
    await this.access.requireReadAccess(
      requireAuthenticatedUserId(request),
      params.spaceId,
    );
    return this.review.getMonthsInSpace(params.spaceId);
  }

  @Get('habits')
  @ApiOperation({
    summary: 'Get ongoing commitments, suggestions and history.',
  })
  @ApiOkResponse({ type: SpendingHabitsDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'NotAcceptableError',
    'InternalError',
  )
  async getHabits(
    @Req() request: AuthenticatedRequest,
    @Param() params: SpaceParamsDto,
  ): Promise<SpendingHabitsDto> {
    await this.access.requireReadAccess(
      requireAuthenticatedUserId(request),
      params.spaceId,
    );
    const { ongoing, history, suggestions, dismissals } =
      await this.habits.getHabitsInSpace(params.spaceId);
    return {
      ongoing: ongoing.map(mapEvaluatedHabit),
      history: history.map(mapEvaluatedHabit),
      suggestions,
      dismissals: dismissals.map(mapDismissal),
    };
  }

  @Post('habits/accept')
  @HttpCode(200)
  @ApiOperation({ summary: 'Accept an available spending habit suggestion.' })
  @ApiOkResponse({ type: SpendingHabitDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'NotAcceptableError',
    'InternalError',
    'ConflictError',
    'UnsupportedMediaTypeError',
    'InvalidJsonError',
  )
  async accept(
    @Req() request: AuthenticatedRequest,
    @Param() params: SpaceParamsDto,
    @Body() body: HabitSourceDto,
  ): Promise<SpendingHabitDto> {
    const actor = requireAuthenticatedUserId(request);
    await this.access.requireWriteAccess(actor, params.spaceId);
    return mapHabit(
      await this.habits.acceptInSpace(
        params.spaceId,
        actor,
        body.categoryId,
        body.month,
      ),
    );
  }

  @Post('habits/initiate')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Start a spending commitment from a Category finding.',
  })
  @ApiOkResponse({ type: SpendingHabitDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'NotAcceptableError',
    'InternalError',
    'ConflictError',
    'UnsupportedMediaTypeError',
    'InvalidJsonError',
  )
  async initiate(
    @Req() request: AuthenticatedRequest,
    @Param() params: SpaceParamsDto,
    @Body() body: HabitSourceDto,
  ): Promise<SpendingHabitDto> {
    const actor = requireAuthenticatedUserId(request);
    await this.access.requireWriteAccess(actor, params.spaceId);
    return mapHabit(
      await this.habits.initiateInSpace(
        params.spaceId,
        actor,
        body.categoryId,
        body.month,
      ),
    );
  }

  @Post('habits/dismiss')
  @HttpCode(200)
  @ApiOperation({ summary: 'Dismiss a spending habit suggestion.' })
  @ApiOkResponse({ type: HabitDismissalDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'NotAcceptableError',
    'InternalError',
    'ConflictError',
    'UnsupportedMediaTypeError',
    'InvalidJsonError',
  )
  async dismiss(
    @Req() request: AuthenticatedRequest,
    @Param() params: SpaceParamsDto,
    @Body() body: HabitSourceDto,
  ): Promise<HabitDismissalDto> {
    const actor = requireAuthenticatedUserId(request);
    await this.access.requireWriteAccess(actor, params.spaceId);
    return mapDismissal(
      await this.habits.dismissInSpace(
        params.spaceId,
        actor,
        body.categoryId,
        body.month,
      ),
    );
  }

  @Put('habits/:habitId/discontinuation')
  @ApiBody({
    schema: { type: 'object', additionalProperties: false, example: {} },
  })
  @ApiOperation({ summary: 'Discontinue an ongoing spending commitment.' })
  @ApiOkResponse({ type: SpendingHabitDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'NotAcceptableError',
    'InternalError',
    'ConflictError',
    'UnsupportedMediaTypeError',
    'InvalidJsonError',
  )
  async discontinue(
    @Req() request: AuthenticatedRequest,
    @Param() params: HabitParamsDto,
  ): Promise<SpendingHabitDto> {
    const actor = requireAuthenticatedUserId(request);
    await this.access.requireWriteAccess(actor, params.spaceId);
    return mapHabit(
      await this.habits.discontinueInSpace(
        params.spaceId,
        actor,
        params.habitId,
      ),
    );
  }

  @Get(':month')
  @ApiOperation({ summary: 'Get the selected Monthly Review.' })
  @ApiOkResponse({ type: MonthlyReviewDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'NotAcceptableError',
    'InternalError',
  )
  async getReview(
    @Req() request: AuthenticatedRequest,
    @Param() params: ReviewMonthParamsDto,
  ): Promise<MonthlyReviewDto> {
    await this.access.requireReadAccess(
      requireAuthenticatedUserId(request),
      params.spaceId,
    );
    return mapReview(
      await this.review.getReviewInSpace(params.spaceId, params.month),
    );
  }

  @Put(':month/acknowledgement')
  @ApiOperation({ summary: 'Acknowledge the current Complete Month revision.' })
  @ApiOkResponse({ type: MonthlyReviewDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'NotAcceptableError',
    'InternalError',
    'ConflictError',
    'UnsupportedMediaTypeError',
    'InvalidJsonError',
  )
  async acknowledge(
    @Req() request: AuthenticatedRequest,
    @Param() params: ReviewMonthParamsDto,
    @Body() body: ReviewRevisionDto,
  ): Promise<MonthlyReviewDto> {
    const actor = requireAuthenticatedUserId(request);
    await this.access.requireWriteAccess(actor, params.spaceId);
    return mapReview(
      await this.review.acknowledgeInSpace(
        params.spaceId,
        params.month,
        actor,
        body.revision,
      ),
    );
  }

  @Get(':month/categories/:categoryId')
  @ApiOperation({
    summary: 'Inspect Category history and the selected month’s Expenses.',
  })
  @ApiOkResponse({ type: ReviewInvestigationDto })
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'NotAcceptableError',
    'InternalError',
  )
  async investigate(
    @Req() request: AuthenticatedRequest,
    @Param() params: InvestigationParamsDto,
    @Query() query: InvestigationQueryDto,
  ): Promise<ReviewInvestigationDto> {
    await this.access.requireReadAccess(
      requireAuthenticatedUserId(request),
      params.spaceId,
    );
    return this.review.investigateInSpace(
      params.spaceId,
      params.month,
      params.categoryId,
      query.window ?? '6',
    );
  }
}

function mapReview({
  report,
  acknowledgement,
  ...review
}: Awaited<
  ReturnType<MonthlyReviewService['getReviewInSpace']>
>): MonthlyReviewDto {
  return {
    ...review,
    report: {
      ...report,
      categories: report.categories.map((category) => {
        const summary: Omit<typeof category, 'expenses'> & {
          expenses?: typeof category.expenses;
        } = { ...category };
        delete summary.expenses;
        return summary;
      }),
    },
    acknowledgement: acknowledgement && {
      id: acknowledgement.id,
      actorUserId: acknowledgement.actorUserId,
      acknowledgedAt: acknowledgement.acknowledgedAt.toISOString(),
    },
  };
}

function mapHabit({
  id,
  categoryId,
  baseline,
  sourceMonth,
  origin,
  startedAt,
  endedAt,
  endedMonth,
  outcome,
}: SpendingHabit): SpendingHabitDto {
  return {
    id,
    categoryId,
    baseline,
    sourceMonth,
    origin,
    startedAt: startedAt.toISOString(),
    endedAt: endedAt?.toISOString() ?? null,
    endedMonth,
    outcome,
  };
}

function mapEvaluatedHabit(habit: SpendingHabit & { progress: HabitProgress }) {
  return { ...mapHabit(habit), progress: habit.progress };
}

function mapDismissal({
  id,
  categoryId,
  suggestion,
  throughMonth,
  dismissedAt,
}: HabitDismissal): HabitDismissalDto {
  return {
    id,
    categoryId,
    suggestion,
    throughMonth,
    dismissedAt: dismissedAt.toISOString(),
  };
}
