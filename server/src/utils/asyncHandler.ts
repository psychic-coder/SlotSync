import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';

type AsyncController<ReqBody> = (
  request: Request<ParamsDictionary, unknown, ReqBody>,
  response: Response<unknown>,
  next: NextFunction,
) => Promise<unknown>;

export const asyncHandler = <ReqBody = unknown>(
  controller: AsyncController<ReqBody>,
): RequestHandler<ParamsDictionary, unknown, ReqBody> => {
  return (request, response, next) => {
    void controller(request, response, next).catch(next);
  };
};
