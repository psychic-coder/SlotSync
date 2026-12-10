import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Booking } from '../src/models/Booking';
import { Resource } from '../src/models/Resource';
import { User } from '../src/models/User';
import { WaitlistEntry } from '../src/models/WaitlistEntry';

let replicaSet: MongoMemoryReplSet | undefined;

beforeAll(async () => {
  replicaSet = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
  });
  await mongoose.connect(replicaSet.getUri());
  await Promise.all([
    Booking.init(),
    Resource.init(),
    User.init(),
    WaitlistEntry.init(),
  ]);
}, 120_000);

beforeEach(async () => {
  await Promise.all([
    Booking.deleteMany({}),
    Resource.deleteMany({}),
    User.deleteMany({}),
    WaitlistEntry.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await replicaSet?.stop();
});
