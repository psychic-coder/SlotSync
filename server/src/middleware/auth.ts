import type { RequestHandler } from 'express';
import jwt, { JsonWebTokenError } from 'jsonwebtoken';
import { env } from '../config/env';
import type { UserRole } from '../models/User';
import { forbidden, unauthorized } from '../utils/AppError';

const isUserRole = (role: unknown): role is UserRole =>
  role === 'admin' || role === 'member';

export const requireAuth: RequestHandler = (request, _response, next) => {
  const authorization = request.get('authorization');
  const [scheme, token, ...extraParts] = authorization?.split(' ') ?? [];

  if (scheme?.toLowerCase() !== 'bearer' || !token || extraParts.length > 0) {
    next(unauthorized('A Bearer token is required'));
    return;
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);

    if (
      typeof payload === 'string' ||
      typeof payload.sub !== 'string' ||
      !isUserRole(payload.role)
    ) {
      next(unauthorized('The provided authentication token is invalid'));
      return;
    }

    request.user = {
      id: payload.sub,
      role: payload.role,
    };
    next();
  } catch (error) {
    if (error instanceof JsonWebTokenError) {
      next(
        unauthorized('The provided authentication token is invalid or expired'),
      );
      return;
    }

    next(error);
  }
};

export const requireRole = (...roles: UserRole[]): RequestHandler => {
  return (request, _response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      next(forbidden());
      return;
    }

    next();
  };
};
