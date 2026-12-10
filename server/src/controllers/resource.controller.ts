import type { Request, Response } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { ParsedQs } from 'qs';
import { getResourceAvailability } from '../services/availability.service';
import {
  createResource,
  deactivateResource,
  getResourceById,
  listResources,
  updateResource,
} from '../services/resource.service';
import { asyncHandler } from '../utils/asyncHandler';
import type {
  AvailabilityQuery,
  CreateResourceInput,
  UpdateResourceInput,
} from '../validators/resource.schema';

type AvailabilityRequestQuery = AvailabilityQuery & ParsedQs;

export const listResourcesController = asyncHandler(
  async (request: Request, response: Response) => {
    const resources = await listResources(request.user.role);
    response.json({ success: true, data: resources });
  },
);

export const getResourceController = asyncHandler(
  async (request: Request, response: Response) => {
    const resource = await getResourceById(
      request.params.id,
      request.user.role,
    );
    response.json({ success: true, data: resource });
  },
);

export const createResourceController = asyncHandler<CreateResourceInput>(
  async (
    request: Request<ParamsDictionary, unknown, CreateResourceInput>,
    response: Response,
  ) => {
    const resource = await createResource(request.body);
    response.status(201).json({ success: true, data: resource });
  },
);

export const updateResourceController = asyncHandler<UpdateResourceInput>(
  async (
    request: Request<ParamsDictionary, unknown, UpdateResourceInput>,
    response: Response,
  ) => {
    const resource = await updateResource(request.params.id, request.body);
    response.json({ success: true, data: resource });
  },
);

export const deactivateResourceController = asyncHandler(
  async (request: Request, response: Response) => {
    const resource = await deactivateResource(request.params.id);
    response.json({ success: true, data: resource });
  },
);

export const getResourceAvailabilityController = asyncHandler<
  unknown,
  AvailabilityRequestQuery
>(
  async (
    request: Request<
      ParamsDictionary,
      unknown,
      unknown,
      AvailabilityRequestQuery
    >,
    response: Response,
  ) => {
    const availability = await getResourceAvailability(
      request.params.id,
      request.query.date,
      request.user.id,
      request.user.role,
    );
    response.json({ success: true, data: availability });
  },
);
