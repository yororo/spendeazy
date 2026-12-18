import { authorizedRequest, type AuthorizedRequestOptions } from './authorized-request.ts';
import { decodeApiResponse } from './request-failure.ts';

import {
  annualReport,
  habitDismissal,
  monthlyReview,
  reviewInvestigation,
  reviewMonthOptions,
  spendingHabit,
  spendingHabits,
  type AnnualReport,
  type Decoder,
} from './monthly-review-response.ts';

export type {
  AnnualReport,
  MonthlyReview,
  ReviewInvestigation,
  ReviewMonthOptions,
  SpendingHabit,
  SpendingHabits,
} from './monthly-review-response.ts';

async function request<T>(
  options: AuthorizedRequestOptions,
  spaceId: string,
  route: string,
  decode: Decoder<T>,
  method: 'GET' | 'PUT' | 'POST' = 'GET',
  body?: object,
): Promise<T> {
  const path = '/api/v1/users/me/spaces/' + encodeURIComponent(spaceId) + '/reporting/monthly-review/' + route;
  const response = await authorizedRequest<unknown>(options, path, {
    method,
    body,
  });
  return decodeApiResponse(() => decode(response));
}

export function loadReviewMonths(options: AuthorizedRequestOptions, spaceId: string) {
  return request(options, spaceId, 'months', reviewMonthOptions);
}

export function loadMonthlyReview(options: AuthorizedRequestOptions, spaceId: string, month: string) {
  return request(options, spaceId, encodeURIComponent(month), monthlyReview);
}

export function acknowledgeMonthlyReview(options: AuthorizedRequestOptions, spaceId: string, month: string, revision: string) {
  return request(options, spaceId, encodeURIComponent(month) + '/acknowledgement', monthlyReview, 'PUT', { revision });
}

export function loadCategoryInvestigation(options: AuthorizedRequestOptions, spaceId: string, month: string, categoryId: string, window: '6' | '12' | 'ytd' = '6') {
  return request(options, spaceId, encodeURIComponent(month) + '/categories/' + encodeURIComponent(categoryId) + '?window=' + window, reviewInvestigation);
}

export function loadSpendingHabits(options: AuthorizedRequestOptions, spaceId: string) {
  return request(options, spaceId, 'habits', spendingHabits);
}

export function acceptSpendingHabit(options: AuthorizedRequestOptions, spaceId: string, categoryId: string, month: string) {
  return request(options, spaceId, 'habits/accept', spendingHabit, 'POST', { categoryId, month });
}

export function initiateSpendingHabit(options: AuthorizedRequestOptions, spaceId: string, categoryId: string, month: string) {
  return request(options, spaceId, 'habits/initiate', spendingHabit, 'POST', { categoryId, month });
}

export function dismissSpendingHabit(options: AuthorizedRequestOptions, spaceId: string, categoryId: string, month: string) {
  return request(options, spaceId, 'habits/dismiss', habitDismissal, 'POST', { categoryId, month });
}

export function discontinueSpendingHabit(options: AuthorizedRequestOptions, spaceId: string, habitId: string) {
  return request(options, spaceId, 'habits/' + encodeURIComponent(habitId) + '/discontinuation', spendingHabit, 'PUT', {});
}

export async function loadAnnualReport(
  options: AuthorizedRequestOptions,
  spaceId: string,
  year?: string,
): Promise<AnnualReport> {
  const path = '/api/v1/users/me/spaces/' + encodeURIComponent(spaceId) + '/reporting/annual';
  const url = year === undefined ? path : path + '?year=' + encodeURIComponent(year);
  const response = await authorizedRequest<unknown>(options, url, { method: 'GET' });
  return decodeApiResponse(() => annualReport(response));
}
