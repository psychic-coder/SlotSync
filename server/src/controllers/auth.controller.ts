import type {
  ParamsDictionary,
  Request,
  Response,
} from 'express-serve-static-core';
import { getMe, login, register } from '../services/auth.service';
import { asyncHandler } from '../utils/asyncHandler';
import type { LoginInput, RegisterInput } from '../validators/auth.schema';

export const registerController = asyncHandler<RegisterInput>(
  async (
    request: Request<ParamsDictionary, unknown, RegisterInput>,
    response: Response<unknown>,
  ) => {
    const result = await register(request.body);

    response.status(201).json({
      success: true,
      data: result,
    });
  },
);

export const loginController = asyncHandler<LoginInput>(
  async (
    request: Request<ParamsDictionary, unknown, LoginInput>,
    response: Response<unknown>,
  ) => {
    const result = await login(request.body);

    response.json({
      success: true,
      data: result,
    });
  },
);

export const getMeController = asyncHandler(
  async (request: Request, response: Response) => {
    const user = await getMe(request.user.id);

    response.json({
      success: true,
      data: { user },
    });
  },
);
