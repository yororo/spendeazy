import { ApplicationError, type ErrorDetail } from './application-error';
import { VALIDATION_FAILED_CODE } from './application-error-codes';

export class RequestValidationError extends ApplicationError {
  constructor(details: ErrorDetail[]) {
    super(
      VALIDATION_FAILED_CODE,
      'The request contains invalid fields.',
      details,
    );
  }
}
