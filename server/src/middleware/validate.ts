import type { Request, RequestHandler } from 'express';
import { ZodError, type ZodIssue, type ZodType, type ZodTypeDef } from 'zod';

type RequestSchema = ZodType<unknown, ZodTypeDef, unknown>;

interface RequestSchemas {
  body?: RequestSchema;
  params?: RequestSchema;
  query?: RequestSchema;
}

const replaceRequestValue = (
  request: Request,
  key: keyof RequestSchemas,
  value: unknown,
): void => {
  Object.defineProperty(request, key, {
    configurable: true,
    enumerable: true,
    value,
    writable: true,
  });
};

export const validate = (schemas: RequestSchemas): RequestHandler => {
  return (request, _response, next) => {
    const issues: ZodIssue[] = [];

    for (const key of ['body', 'params', 'query'] as const) {
      const schema = schemas[key];

      if (!schema) {
        continue;
      }

      const result = schema.safeParse(request[key]);

      if (result.success) {
        replaceRequestValue(request, key, result.data);
      } else {
        issues.push(
          ...result.error.issues.map((issue) => ({
            ...issue,
            path: [key, ...issue.path],
          })),
        );
      }
    }

    if (issues.length > 0) {
      next(new ZodError(issues));
      return;
    }

    next();
  };
};
