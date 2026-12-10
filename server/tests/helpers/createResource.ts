import { Resource, type ResourceRecord } from '../../src/models/Resource';

export type ResourceOverrides = Partial<
  Pick<
    ResourceRecord,
    | 'name'
    | 'type'
    | 'capacity'
    | 'openHour'
    | 'closeHour'
    | 'maxDurationMins'
    | 'isActive'
    | 'version'
  >
>;

let nextResourceNumber = 1;

export const createResource = async (overrides: ResourceOverrides = {}) => {
  const resourceNumber = nextResourceNumber;
  nextResourceNumber += 1;

  return Resource.create({
    name: `Test Resource ${resourceNumber}`,
    type: 'ROOM',
    capacity: 8,
    openHour: 8,
    closeHour: 20,
    maxDurationMins: 120,
    isActive: true,
    ...overrides,
  });
};
