import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../../shared/errors/AppErrors';
import logger from '../../../config/logger';

export interface ErrorResponse {
  success: false;
  code: string;
  message: string;
  requestId?: string;
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = req.headers['x-request-id'] as string | undefined;

  if (err instanceof AppError) {
    logger.warn(`[${err.code}] ${err.message}`, { requestId, path: req.path });
    const body: ErrorResponse = { success: false, code: err.code, message: err.message, requestId };
    res.status(err.statusCode).json(body);
    return;
  }

  // Unknown / unexpected errors
  logger.error('Unexpected error:', { err, requestId, path: req.path });
  res.status(500).json({
    success: false,
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred. Please try again later.',
    requestId,
  } as ErrorResponse);
}
