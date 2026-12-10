import type { NextFunction, Request, Response } from 'express';
import { JsonWebTokenError } from 'jsonwebtoken';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details: Record<string, unknown>;
  };
}

interface DuplicateKeyError extends Error {
  code: 11000;
  keyValue?: Record<string, unknown>;
}

interface PayloadTooLargeError extends Error {
  type: 'entity.too.large';
  limit?: number;
}

const isDuplicateKeyError = (error: unknown): error is DuplicateKeyError =>
  error instanceof Error && 'code' in error && error.code === 11000;

const isPayloadTooLargeError = (
  error: unknown,
): error is PayloadTooLargeError =>
  error instanceof Error &&
  'type' in error &&
  error.type === 'entity.too.large';

const getErrorDetails = (
  error: unknown,
  details: Record<string, unknown>,
): Record<string, unknown> => {
  if (process.env.NODE_ENV !== 'production' && error instanceof Error) {
    return { ...details, stack: error.stack };
  }

  return details;
};

export const errorHandler = (
  error: unknown,
  _request: Request,
  response: Response<ErrorResponse>,
  _next: NextFunction,
): void => {
  let statusCode = 500;
  let code = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected error occurred';
  let details: Record<string, unknown> = {};

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error instanceof ZodError) {
    statusCode = 422;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed';
    details = { issues: error.issues };
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    code = 'INVALID_VALUE';
    message = `Invalid value for ${error.path}`;
    details = { path: error.path };
  } else if (isDuplicateKeyError(error)) {
    statusCode = 409;
    code = 'DUPLICATE_KEY';
    message = 'A record with the provided unique value already exists';
    details = { keyValue: error.keyValue ?? {} };
  } else if (error instanceof JsonWebTokenError) {
    statusCode = 401;
    code = 'UNAUTHORIZED';
    message = 'The provided authentication token is invalid or expired';
  } else if (isPayloadTooLargeError(error)) {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'The request body exceeds the 1 MB limit';
    details = { limit: error.limit ?? 1024 * 1024 };
  } else if (error instanceof Error) {
    message =
      process.env.NODE_ENV === 'production'
        ? 'An unexpected error occurred'
        : error.message;
    logger.error('Unhandled request error', {
      name: error.name,
      message: error.message,
    });
  } else {
    logger.error('Unhandled request error', { error: String(error) });
  }

  response.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      details: getErrorDetails(error, details),
    },
  });
};
