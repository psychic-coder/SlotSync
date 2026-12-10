import type { NextFunction, Request, Response } from 'express';
import { notFound as createNotFoundError } from '../utils/AppError';

export const notFound = (
  request: Request,
  _response: Response,
  next: NextFunction,
): void => {
  next(
    createNotFoundError(
      `Route ${request.method} ${request.originalUrl} was not found`,
    ),
  );
};
