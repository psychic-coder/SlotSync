import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { ParsedQs } from 'qs';

type AsyncController<ReqBody, ReqQuery extends ParsedQs> = (
  request: Request<ParamsDictionary, unknown, ReqBody, ReqQuery>,
  response: Response<unknown>,
  next: NextFunction,
) => Promise<unknown>;

export const asyncHandler = <
  ReqBody = unknown,
  ReqQuery extends ParsedQs = ParsedQs,
>(
  controller: AsyncController<ReqBody, ReqQuery>,
): RequestHandler<ParamsDictionary, unknown, ReqBody, ReqQuery> => {
  return (request, response, next) => {
    void controller(request, response, next).catch(next);
  };
};
