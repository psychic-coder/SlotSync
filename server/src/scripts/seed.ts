import bcrypt from 'bcrypt';
import { env } from '../config/env';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { Resource, type ResourceType } from '../models/Resource';
import { User, type UserRole } from '../models/User';
import { logger } from '../utils/logger';

const seedUsers: Array<{
  name: string;
  email: string;
  password: string;
  role: UserRole;
}> = [
  {
    name: 'SlotSync Admin',
    email: 'admin@slotsync.local',
    password: 'AdminSlotSync123!',
    role: 'admin',
  },
  {
    name: 'Alex Member',
    email: 'member1@slotsync.local',
    password: 'MemberOne123!',
    role: 'member',
  },
  {
    name: 'Jordan Member',
    email: 'member2@slotsync.local',
    password: 'MemberTwo123!',
    role: 'member',
  },
];

const seedResources: Array<{
  name: string;
  type: ResourceType;
  capacity: number;
  openHour: number;
  closeHour: number;
  maxDurationMins: number;
  isActive: boolean;
}> = [
  {
    name: 'North Study Room',
    type: 'ROOM',
    capacity: 8,
    openHour: 8,
    closeHour: 20,
    maxDurationMins: 120,
    isActive: true,
  },
  {
    name: 'South Meeting Room',
    type: 'ROOM',
    capacity: 12,
    openHour: 8,
    closeHour: 21,
    maxDurationMins: 180,
    isActive: true,
  },
  {
    name: 'Computing Lab 1',
    type: 'LAB',
    capacity: 30,
    openHour: 9,
    closeHour: 18,
    maxDurationMins: 240,
    isActive: true,
  },
  {
    name: 'Portable Projector',
    type: 'EQUIPMENT',
    capacity: 1,
    openHour: 8,
    closeHour: 20,
    maxDurationMins: 120,
    isActive: true,
  },
];

const seed = async (): Promise<void> => {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed default credentials in production');
  }

  try {
    await connectDatabase(env.MONGODB_URI);
    await Promise.all([User.init(), Resource.init()]);

    for (const user of seedUsers) {
      const passwordHash = await bcrypt.hash(user.password, 10);
      await User.updateOne(
        { email: user.email },
        {
          $set: {
            name: user.name,
            email: user.email,
            passwordHash,
            role: user.role,
          },
        },
        { upsert: true, runValidators: true },
      );
    }

    for (const resource of seedResources) {
      await Resource.updateOne(
        { name: resource.name },
        { $set: resource },
        { upsert: true, runValidators: true },
      );
    }

    console.log('Seed data created. Development credentials:');
    for (const user of seedUsers) {
      console.log(`${user.role}: ${user.email} / ${user.password}`);
    }
  } finally {
    await disconnectDatabase();
  }
};

void seed().catch((error: unknown) => {
  logger.error('Seed script failed', {
    message: error instanceof Error ? error.message : String(error),
  });
  process.exitCode = 1;
});
