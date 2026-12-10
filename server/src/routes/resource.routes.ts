import { Router } from 'express';
import {
  createResourceController,
  deactivateResourceController,
  getResourceAvailabilityController,
  getResourceController,
  listResourcesController,
  updateResourceController,
} from '../controllers/resource.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  availabilityQuerySchema,
  createResourceSchema,
  resourceIdParamsSchema,
  updateResourceSchema,
} from '../validators/resource.schema';

export const resourceRouter = Router();

resourceRouter.get('/', requireAuth, listResourcesController);
resourceRouter.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validate({ body: createResourceSchema }),
  createResourceController,
);
resourceRouter.get(
  '/:id/availability',
  requireAuth,
  validate({
    params: resourceIdParamsSchema,
    query: availabilityQuerySchema,
  }),
  getResourceAvailabilityController,
);
resourceRouter.get(
  '/:id',
  requireAuth,
  validate({ params: resourceIdParamsSchema }),
  getResourceController,
);
resourceRouter.patch(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate({
    params: resourceIdParamsSchema,
    body: updateResourceSchema,
  }),
  updateResourceController,
);
resourceRouter.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate({ params: resourceIdParamsSchema }),
  deactivateResourceController,
);
