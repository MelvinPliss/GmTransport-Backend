export class AppError extends Error {
  constructor(message: string, public readonly statusCode: number, public readonly code: string) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class InvalidPlanError extends AppError {
  constructor(plan: string) {
    super(`Plan '${plan}' is not valid`, 400, 'INVALID_PLAN');
  }
}

export class PaymentProcessingError extends AppError {
  constructor(detail: string) {
    super(`Payment processing failed: ${detail}`, 402, 'PAYMENT_FAILED');
  }
}

export class SubscriptionAlreadyActiveError extends AppError {
  constructor(userId: string) {
    super(`User '${userId}' already has an active subscription`, 409, 'SUBSCRIPTION_ACTIVE');
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404, 'NOT_FOUND');
  }
}

export class InvalidOperationError extends AppError {
  constructor(message: string) {
    super(message, 422, 'INVALID_OPERATION');
  }
}

export class DatabaseError extends AppError {
  constructor(message: string) {
    super(message, 503, 'DATABASE_ERROR');
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION_ERROR');
  }
}
