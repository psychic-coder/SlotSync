export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: Record<string, unknown>;

  public constructor(
    statusCode: number,
    code: string,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const badRequest = (
  message: string,
  details?: Record<string, unknown>,
): AppError => new AppError(400, 'BAD_REQUEST', message, details);

export const unauthorized = (
  message = 'Authentication is required',
  details?: Record<string, unknown>,
): AppError => new AppError(401, 'UNAUTHORIZED', message, details);

export const forbidden = (
  message = 'You do not have permission to perform this action',
  details?: Record<string, unknown>,
): AppError => new AppError(403, 'FORBIDDEN', message, details);

export const notFound = (
  message = 'The requested resource was not found',
  details?: Record<string, unknown>,
): AppError => new AppError(404, 'NOT_FOUND', message, details);

export const conflict = (
  message: string,
  details?: Record<string, unknown>,
): AppError => new AppError(409, 'CONFLICT', message, details);

export const unprocessable = (
  message: string,
  details?: Record<string, unknown>,
): AppError => new AppError(422, 'UNPROCESSABLE_ENTITY', message, details);
