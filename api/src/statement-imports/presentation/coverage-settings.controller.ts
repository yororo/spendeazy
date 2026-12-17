import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  requireAuthenticatedUserId,
  type AuthenticatedRequest,
} from '../../authentication/authentication';
import { ApiStandardErrorResponses } from '../../http/api-error.dto';
import { SpaceParamsDto } from '../../spaces/presentation/space.dto';
import { CoverageSettingsService } from '../application/coverage-settings.service';
import {
  ConfirmCoverageDto,
  CoverageConfirmationDto,
  CoverageConfirmationParamsDto,
  CoverageMonthParamsDto,
  CoverageSettingsDto,
  FinancialAccountDto,
  FinancialAccountParamsDto,
  MonthCoverageDto,
  UpdateFinancialAccountDto,
} from './coverage-settings.dto';

@Controller('users/me/spaces/:spaceId')
@ApiTags('Financial Accounts and coverage')
export class CoverageSettingsController {
  constructor(private readonly settings: CoverageSettingsService) {}

  @Get('financial-accounts')
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'HttpError',
    'InternalError',
  )
  @ApiOperation({
    summary:
      'List Financial Accounts, linked imports and active confirmations.',
  })
  @ApiResponse({ status: 200, type: CoverageSettingsDto })
  list(@Req() request: AuthenticatedRequest, @Param() params: SpaceParamsDto) {
    return this.settings.settings(
      requireAuthenticatedUserId(request),
      params.spaceId,
    );
  }

  @Get('coverage/:month')
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'HttpError',
    'InternalError',
  )
  @ApiOperation({ summary: 'Get calendar-month coverage and account gaps.' })
  @ApiResponse({ status: 200, type: MonthCoverageDto })
  month(
    @Req() request: AuthenticatedRequest,
    @Param() params: CoverageMonthParamsDto,
  ): Promise<MonthCoverageDto> {
    return this.settings.month(
      requireAuthenticatedUserId(request),
      params.spaceId,
      params.month,
    );
  }

  @Patch('financial-accounts/:accountId')
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'HttpError',
    'InternalError',
  )
  @ApiOperation({
    summary: 'Rename, correct the start or retire a Financial Account.',
  })
  @ApiResponse({ status: 200, type: FinancialAccountDto })
  update(
    @Req() request: AuthenticatedRequest,
    @Param() params: FinancialAccountParamsDto,
    @Body() body: UpdateFinancialAccountDto,
  ) {
    return this.settings.updateAccount(
      requireAuthenticatedUserId(request),
      params.spaceId,
      params.accountId,
      body,
    );
  }

  @Post('financial-accounts/:accountId/coverage-confirmations')
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'HttpError',
    'InternalError',
  )
  @ApiOperation({
    summary: 'Confirm one account gap with a predefined reason.',
  })
  @ApiResponse({ status: 201, type: CoverageConfirmationDto })
  confirm(
    @Req() request: AuthenticatedRequest,
    @Param() params: FinancialAccountParamsDto,
    @Body() body: ConfirmCoverageDto,
  ) {
    return this.settings.confirm(
      requireAuthenticatedUserId(request),
      params.spaceId,
      params.accountId,
      body,
    );
  }

  @Delete(
    'financial-accounts/:accountId/coverage-confirmations/:confirmationId',
  )
  @HttpCode(204)
  @ApiStandardErrorResponses(
    'UnauthenticatedError',
    'UserNotProvisionedError',
    'ValidationError',
    'NotFoundError',
    'HttpError',
    'InternalError',
  )
  @ApiOperation({ summary: 'Revoke a manual coverage confirmation.' })
  @ApiResponse({ status: 204 })
  revoke(
    @Req() request: AuthenticatedRequest,
    @Param() params: CoverageConfirmationParamsDto,
  ) {
    return this.settings.revoke(
      requireAuthenticatedUserId(request),
      params.spaceId,
      params.accountId,
      params.confirmationId,
    );
  }
}
