import { Resource } from '../models/Resource';
import type { UserRole } from '../models/User';
import { AppError, notFound } from '../utils/AppError';
import {
  resourceSettingsSchema,
  type CreateResourceInput,
  type UpdateResourceInput,
} from '../validators/resource.schema';

const isDuplicateKeyError = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === 11000;

export const listResources = async (role: UserRole) =>
  Resource.find(role === 'admin' ? {} : { isActive: true })
    .sort({ name: 1 })
    .exec();

export const getResourceById = async (id: string, role: UserRole) => {
  const resource = await Resource.findOne({
    _id: id,
    ...(role === 'member' ? { isActive: true } : {}),
  }).exec();

  if (!resource) {
    throw notFound('Resource was not found');
  }

  return resource;
};

export const createResource = async (input: CreateResourceInput) => {
  resourceSettingsSchema.parse(input);

  try {
    return await Resource.create({ ...input, isActive: true });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(
        409,
        'RESOURCE_NAME_TAKEN',
        'A resource with this name already exists',
      );
    }

    throw error;
  }
};

export const updateResource = async (
  id: string,
  input: UpdateResourceInput,
) => {
  const resource = await Resource.findById(id).exec();

  if (!resource) {
    throw notFound('Resource was not found');
  }

  resourceSettingsSchema.parse({
    openHour: input.openHour ?? resource.openHour,
    closeHour: input.closeHour ?? resource.closeHour,
    maxDurationMins: input.maxDurationMins ?? resource.maxDurationMins,
  });
  resource.set(input);

  try {
    return await resource.save();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(
        409,
        'RESOURCE_NAME_TAKEN',
        'A resource with this name already exists',
      );
    }

    throw error;
  }
};

export const deactivateResource = async (id: string) => {
  const resource = await Resource.findById(id).exec();

  if (!resource) {
    throw notFound('Resource was not found');
  }

  if (resource.isActive) {
    resource.isActive = false;
    await resource.save();
  }

  return resource;
};
