import bcrypt from 'bcrypt';
import { Types } from 'mongoose';
import { env } from '../config/env';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { Booking, type BookingStatus } from '../models/Booking';
import { Resource, type ResourceType } from '../models/Resource';
import { User, type UserRole } from '../models/User';
import { WaitlistEntry } from '../models/WaitlistEntry';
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
  {
    name: 'Demo Study Room',
    type: 'ROOM',
    capacity: 6,
    openHour: 8,
    closeHour: 20,
    maxDurationMins: 120,
    isActive: true,
  },
  {
    name: 'Demo Meeting Room',
    type: 'ROOM',
    capacity: 10,
    openHour: 8,
    closeHour: 21,
    maxDurationMins: 180,
    isActive: true,
  },
  {
    name: 'Demo Computing Lab',
    type: 'LAB',
    capacity: 24,
    openHour: 9,
    closeHour: 18,
    maxDurationMins: 240,
    isActive: true,
  },
  {
    name: 'Demo Portable Projector',
    type: 'EQUIPMENT',
    capacity: 1,
    openHour: 8,
    closeHour: 20,
    maxDurationMins: 120,
    isActive: true,
  },
  {
    name: 'Demo Deactivated Room',
    type: 'ROOM',
    capacity: 4,
    openHour: 8,
    closeHour: 20,
    maxDurationMins: 60,
    isActive: false,
  },
];

type FixtureResult = 'created' | 'existing' | 'skipped';

const utcSlot = (dayOffset: number, hour: number): Date => {
  const today = new Date();

  return new Date(
    Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate() + dayOffset,
      hour,
    ),
  );
};

const ensureFixtureBooking = async (input: {
  resourceId: Types.ObjectId;
  userId: Types.ObjectId;
  start: Date;
  end: Date;
  status?: BookingStatus;
  cancelledAt?: Date | null;
}): Promise<FixtureResult> => {
  const existing = await Booking.findOne({
    resourceId: input.resourceId,
    userId: input.userId,
    start: input.start,
    end: input.end,
  }).exec();

  if (existing) {
    return 'existing';
  }

  const status = input.status ?? 'CONFIRMED';

  if (status === 'CONFIRMED') {
    const overlappingBooking = await Booking.exists({
      resourceId: input.resourceId,
      status: 'CONFIRMED',
      start: { $lt: input.end },
      end: { $gt: input.start },
    }).exec();

    if (overlappingBooking) {
      return 'skipped';
    }
  }

  await Booking.create({
    resourceId: input.resourceId,
    userId: input.userId,
    start: input.start,
    end: input.end,
    status,
    cancelledAt: input.cancelledAt ?? null,
  });

  return 'created';
};

const ensureFixtureWaitlistEntry = async (input: {
  resourceId: Types.ObjectId;
  userId: Types.ObjectId;
  start: Date;
  end: Date;
  createdAt: Date;
}): Promise<FixtureResult> => {
  const existing = await WaitlistEntry.exists({
    resourceId: input.resourceId,
    userId: input.userId,
    start: input.start,
    end: input.end,
  }).exec();

  if (existing) {
    return 'existing';
  }

  await WaitlistEntry.create(input);
  return 'created';
};

const seedDemoScenarios = async (): Promise<void> => {
  const configuredEmail = process.env.SLOTSYNC_DEMO_MEMBER_EMAIL;
  const defaultMemberEmail = seedUsers.find(
    (user) => user.role === 'member',
  )?.email;
  const memberEmail = (configuredEmail?.trim() || defaultMemberEmail)
    ?.trim()
    .toLowerCase();

  if (!memberEmail) {
    throw new Error('No member account is configured for demo fixtures');
  }

  const demoMember = await User.findOne({
    email: memberEmail,
    role: 'member',
  }).exec();

  if (!demoMember) {
    throw new Error(
      'Demo member account was not found. Register it first; the seed does not change account passwords.',
    );
  }

  const otherUsers = await User.find({ _id: { $ne: demoMember._id } })
    .sort({ role: 1, email: 1 })
    .limit(2)
    .exec();
  const otherMembers = otherUsers.filter((user) => user.role === 'member');
  const primaryOtherUser = otherMembers[0] ?? otherUsers[0];
  const waitlistUsers = otherUsers.slice(0, 2);

  if (!primaryOtherUser || waitlistUsers.length < 2) {
    throw new Error('At least two additional seeded users are required');
  }

  const demoResourceNames = [
    'Demo Study Room',
    'Demo Meeting Room',
    'Demo Computing Lab',
    'Demo Portable Projector',
  ];
  const demoResources = await Resource.find({
    name: { $in: demoResourceNames },
  }).exec();
  const resourceByName = new Map(
    demoResources.map((resource) => [resource.name, resource]),
  );
  const getDemoResource = (name: string) => {
    const resource = resourceByName.get(name);

    if (!resource) {
      throw new Error(`Demo resource "${name}" was not found`);
    }

    return resource;
  };

  const studyRoom = getDemoResource('Demo Study Room');
  const meetingRoom = getDemoResource('Demo Meeting Room');
  const lab = getDemoResource('Demo Computing Lab');
  const projector = getDemoResource('Demo Portable Projector');
  const fixtureStats = { bookings: 0, waitlistEntries: 0, skipped: 0 };

  const recordBooking = async (
    input: Parameters<typeof ensureFixtureBooking>[0],
  ): Promise<FixtureResult> => {
    const result = await ensureFixtureBooking(input);
    if (result === 'created') fixtureStats.bookings += 1;
    if (result === 'skipped') fixtureStats.skipped += 1;
    return result;
  };

  const recordWaitlistEntry = async (
    input: Parameters<typeof ensureFixtureWaitlistEntry>[0],
  ): Promise<void> => {
    const result = await ensureFixtureWaitlistEntry(input);
    if (result === 'created') fixtureStats.waitlistEntries += 1;
    if (result === 'skipped') fixtureStats.skipped += 1;
  };

  const oneHourAfter = (start: Date): Date =>
    new Date(start.getTime() + 60 * 60 * 1000);
  const now = new Date();

  const upcomingOwnStart = utcSlot(1, 10);
  await recordBooking({
    resourceId: studyRoom._id,
    userId: demoMember._id,
    start: upcomingOwnStart,
    end: oneHourAfter(upcomingOwnStart),
  });

  const touchingStart = oneHourAfter(upcomingOwnStart);
  await recordBooking({
    resourceId: studyRoom._id,
    userId: primaryOtherUser._id,
    start: touchingStart,
    end: oneHourAfter(touchingStart),
  });

  const conflictingStart = utcSlot(1, 13);
  await recordBooking({
    resourceId: studyRoom._id,
    userId: primaryOtherUser._id,
    start: conflictingStart,
    end: oneHourAfter(conflictingStart),
  });

  const pastStart = utcSlot(-1, 10);
  await recordBooking({
    resourceId: lab._id,
    userId: demoMember._id,
    start: pastStart,
    end: oneHourAfter(pastStart),
  });

  const cancelledStart = utcSlot(3, 10);
  await recordBooking({
    resourceId: lab._id,
    userId: demoMember._id,
    start: cancelledStart,
    end: oneHourAfter(cancelledStart),
    status: 'CANCELLED',
    cancelledAt: now,
  });

  const waitlistedStart = utcSlot(2, 10);
  await recordBooking({
    resourceId: lab._id,
    userId: primaryOtherUser._id,
    start: waitlistedStart,
    end: oneHourAfter(waitlistedStart),
  });
  await recordWaitlistEntry({
    resourceId: lab._id,
    userId: demoMember._id,
    start: waitlistedStart,
    end: oneHourAfter(waitlistedStart),
    createdAt: new Date(now.getTime() - 60 * 60 * 1000),
  });

  const promotionStart = utcSlot(2, 14);
  await recordBooking({
    resourceId: meetingRoom._id,
    userId: demoMember._id,
    start: promotionStart,
    end: oneHourAfter(promotionStart),
  });
  const activePromotionBooking = await Booking.exists({
    resourceId: meetingRoom._id,
    userId: demoMember._id,
    start: promotionStart,
    end: oneHourAfter(promotionStart),
    status: 'CONFIRMED',
  }).exec();

  if (activePromotionBooking) {
    await recordWaitlistEntry({
      resourceId: meetingRoom._id,
      userId: waitlistUsers[0]._id,
      start: promotionStart,
      end: oneHourAfter(promotionStart),
      createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
    });
    await recordWaitlistEntry({
      resourceId: meetingRoom._id,
      userId: waitlistUsers[1]._id,
      start: promotionStart,
      end: oneHourAfter(promotionStart),
      createdAt: new Date(now.getTime() - 60 * 60 * 1000),
    });
  }

  const adminUser = await User.findOne({ role: 'admin' }).exec();
  if (adminUser) {
    const adminBookingStart = utcSlot(1, 12);
    await recordBooking({
      resourceId: projector._id,
      userId: adminUser._id,
      start: adminBookingStart,
      end: oneHourAfter(adminBookingStart),
    });
  }

  console.log(
    `Demo scenarios ready: ${fixtureStats.bookings} bookings and ${fixtureStats.waitlistEntries} waitlist entries created; ${fixtureStats.skipped} skipped to avoid overlap. Existing bookings were not deleted, and the configured demo member password was not changed.`,
  );
};

const seed = async (): Promise<void> => {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed default credentials in production');
  }

  try {
    await connectDatabase(env.MONGODB_URI);
    await Promise.all([
      User.init(),
      Resource.init(),
      Booking.init(),
      WaitlistEntry.init(),
    ]);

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

    await seedDemoScenarios();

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
