import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { app } from '../src/app';
import { env } from '../src/config/env';
import {
  cancelBooking,
  createBooking,
  validateBookingWindow,
} from '../src/services/booking.service';
import { Booking } from '../src/models/Booking';
import { Resource } from '../src/models/Resource';
import { User } from '../src/models/User';
import { WaitlistEntry } from '../src/models/WaitlistEntry';
import { AppError } from '../src/utils/AppError';
import { joinWaitlist, leaveWaitlist } from '../src/services/waitlist.service';

describe('booking engine', () => {
  let replicaSet: MongoMemoryReplSet;
  let resourceId: string;
  let ownerId: string;
  let otherUserId: string;
  let adminId: string;

  const futureStart = (): Date => {
    const start = new Date();
    start.setUTCDate(start.getUTCDate() + 1);
    start.setUTCHours(10, 0, 0, 0);
    return start;
  };

  const createTestToken = (id: string, role: 'admin' | 'member'): string =>
    jwt.sign({ role }, env.JWT_SECRET, { subject: id, expiresIn: 3600 });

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
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await replicaSet.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      Booking.deleteMany({}),
      Resource.deleteMany({}),
      User.deleteMany({}),
      WaitlistEntry.deleteMany({}),
    ]);

    const [owner, otherUser, admin] = await User.create([
      {
        name: 'Owner Member',
        email: 'owner@slotsync.test',
        passwordHash: 'test-hash',
        role: 'member',
      },
      {
        name: 'Other Member',
        email: 'other@slotsync.test',
        passwordHash: 'test-hash',
        role: 'member',
      },
      {
        name: 'Test Admin',
        email: 'admin@slotsync.test',
        passwordHash: 'test-hash',
        role: 'admin',
      },
    ]);
    ownerId = owner._id.toString();
    otherUserId = otherUser._id.toString();
    adminId = admin._id.toString();

    const resource = await Resource.create({
      name: 'Test Room',
      type: 'ROOM',
      capacity: 8,
      openHour: 8,
      closeHour: 20,
      maxDurationMins: 120,
      isActive: true,
    });
    resourceId = resource._id.toString();
  });

  it('returns a typed error for each invalid booking window', () => {
    const start = futureStart();
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const resource = {
      isActive: true,
      openHour: 8,
      closeHour: 20,
      maxDurationMins: 120,
    };
    const now = new Date();

    expect(validateBookingWindow(resource, start, end, now)).toBeNull();
    expect(validateBookingWindow(resource, end, start, now)?.code).toBe(
      'INVALID_RANGE',
    );
    expect(
      validateBookingWindow(
        resource,
        new Date('2020-01-01T10:00:00.000Z'),
        new Date('2020-01-01T11:00:00.000Z'),
        now,
      )?.code,
    ).toBe('IN_PAST');
    expect(
      validateBookingWindow(
        resource,
        new Date(start.getTime() + 5 * 60 * 1000),
        new Date(end.getTime() + 5 * 60 * 1000),
        now,
      )?.code,
    ).toBe('MISALIGNED');
    expect(
      validateBookingWindow(
        resource,
        start,
        new Date(start.getTime() + 150 * 60 * 1000),
        now,
      )?.code,
    ).toBe('TOO_LONG');
    expect(
      validateBookingWindow(
        resource,
        new Date(
          Date.UTC(
            start.getUTCFullYear(),
            start.getUTCMonth(),
            start.getUTCDate(),
            7,
          ),
        ),
        new Date(
          Date.UTC(
            start.getUTCFullYear(),
            start.getUTCMonth(),
            start.getUTCDate(),
            8,
          ),
        ),
        now,
      )?.code,
    ).toBe('OUTSIDE_HOURS');
    expect(
      validateBookingWindow({ ...resource, isActive: false }, start, end, now)
        ?.code,
    ).toBe('RESOURCE_INACTIVE');
  });

  it('allows only one of two concurrent overlapping bookings', async () => {
    const start = futureStart();
    const input = {
      resourceId,
      start,
      end: new Date(start.getTime() + 60 * 60 * 1000),
    };

    const results = await Promise.allSettled([
      createBooking(ownerId, input),
      createBooking(otherUserId, input),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    const rejected = results.find(
      (result): result is PromiseRejectedResult => result.status === 'rejected',
    );
    expect(rejected?.reason).toBeInstanceOf(AppError);
    expect(rejected?.reason.code).toBe('BOOKING_CONFLICT');
    expect(rejected?.reason.details.canJoinWaitlist).toBe(true);
    expect(await Booking.countDocuments({ status: 'CONFIRMED' })).toBe(1);
  });

  it('allows bookings that touch at an interval boundary', async () => {
    const start = futureStart();
    const middle = new Date(start.getTime() + 60 * 60 * 1000);
    const end = new Date(middle.getTime() + 60 * 60 * 1000);

    const first = await createBooking(ownerId, {
      resourceId,
      start,
      end: middle,
    });
    const second = await createBooking(otherUserId, {
      resourceId,
      start: middle,
      end,
    });

    expect(first.status).toBe('CONFIRMED');
    expect(second.status).toBe('CONFIRMED');
  });

  it('creates bookings through the API and filters the member booking list', async () => {
    const start = futureStart();
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const memberToken = createTestToken(ownerId, 'member');
    const adminToken = createTestToken(adminId, 'admin');

    const created = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ resourceId, start: start.toISOString(), end: end.toISOString() });
    const mine = await request(app)
      .get('/api/bookings/me?status=CONFIRMED')
      .set('Authorization', `Bearer ${memberToken}`);
    const adminList = await request(app)
      .get(
        `/api/bookings?resourceId=${resourceId}&date=${start.toISOString().slice(0, 10)}`,
      )
      .set('Authorization', `Bearer ${adminToken}`);
    const forbiddenList = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(created.status).toBe(201);
    expect(created.body.data.start).toBe(start.toISOString());
    expect(mine.body.data).toHaveLength(1);
    expect(adminList.body.data).toHaveLength(1);
    expect(forbiddenList.status).toBe(403);
  });

  it('promotes the earliest free waitlist entry atomically on cancellation', async () => {
    const start = futureStart();
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const booking = await createBooking(ownerId, { resourceId, start, end });
    await joinWaitlist(otherUserId, { resourceId, start, end });

    const result = await cancelBooking(
      { id: ownerId, role: 'member' },
      booking._id.toString(),
    );

    expect(result.cancelled.status).toBe('CANCELLED');
    expect(result.promoted?.userId.toString()).toBe(otherUserId);
    expect(await WaitlistEntry.countDocuments({})).toBe(0);
    expect(
      await Booking.countDocuments({ status: 'CONFIRMED', resourceId }),
    ).toBe(1);
  });

  it('skips an earlier waitlist interval that remains blocked', async () => {
    const start = futureStart();
    const middle = new Date(start.getTime() + 60 * 60 * 1000);
    const end = new Date(middle.getTime() + 60 * 60 * 1000);
    const bookingToCancel = await createBooking(ownerId, {
      resourceId,
      start,
      end: middle,
    });
    await createBooking(adminId, {
      resourceId,
      start: middle,
      end,
    });
    await joinWaitlist(otherUserId, { resourceId, start, end });
    await joinWaitlist(adminId, { resourceId, start, end: middle });

    const result = await cancelBooking(
      { id: ownerId, role: 'member' },
      bookingToCancel._id.toString(),
    );

    expect(result.promoted?.userId.toString()).toBe(adminId);
    expect(await WaitlistEntry.countDocuments({})).toBe(1);
  });

  it('rejects waitlisting a slot that has no confirmed conflict', async () => {
    const start = futureStart();
    await expect(
      joinWaitlist(otherUserId, {
        resourceId,
        start,
        end: new Date(start.getTime() + 60 * 60 * 1000),
      }),
    ).rejects.toMatchObject({ code: 'SLOT_AVAILABLE' });
  });

  it('rejects duplicate waitlist entries', async () => {
    const start = futureStart();
    const input = {
      resourceId,
      start,
      end: new Date(start.getTime() + 60 * 60 * 1000),
    };
    await createBooking(ownerId, input);
    await joinWaitlist(otherUserId, input);

    await expect(joinWaitlist(otherUserId, input)).rejects.toMatchObject({
      statusCode: 409,
      code: 'ALREADY_WAITLISTED',
    });
  });

  it('allows only the waitlist owner to remove an entry', async () => {
    const start = futureStart();
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    await createBooking(ownerId, { resourceId, start, end });
    const entry = await joinWaitlist(otherUserId, { resourceId, start, end });

    await expect(
      leaveWaitlist(ownerId, entry._id.toString()),
    ).rejects.toMatchObject({ statusCode: 404 });

    await leaveWaitlist(otherUserId, entry._id.toString());
    expect(await WaitlistEntry.countDocuments({})).toBe(0);
  });

  it('serves waitlist join, list, and leave routes', async () => {
    const start = futureStart();
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    await createBooking(ownerId, { resourceId, start, end });
    const memberToken = createTestToken(otherUserId, 'member');

    const joined = await request(app)
      .post('/api/waitlist')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ resourceId, start: start.toISOString(), end: end.toISOString() });
    const entries = await request(app)
      .get('/api/waitlist/me')
      .set('Authorization', `Bearer ${memberToken}`);
    const removed = await request(app)
      .delete(`/api/waitlist/${joined.body.data._id}`)
      .set('Authorization', `Bearer ${memberToken}`);

    expect(joined.status).toBe(201);
    expect(entries.body.data).toHaveLength(1);
    expect(removed.status).toBe(200);
    expect(await WaitlistEntry.countDocuments({})).toBe(0);
  });

  it('returns availability with owned bookings and free intervals', async () => {
    const start = futureStart();
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    await createBooking(ownerId, { resourceId, start, end });
    await Booking.create({
      resourceId,
      userId: otherUserId,
      start: new Date(`${start.toISOString().slice(0, 10)}T21:00:00.000Z`),
      end: new Date(`${start.toISOString().slice(0, 10)}T22:00:00.000Z`),
      status: 'CONFIRMED',
    });
    const date = start.toISOString().slice(0, 10);
    const memberToken = createTestToken(otherUserId, 'member');

    const response = await request(app)
      .get(`/api/resources/${resourceId}/availability`)
      .query({ date })
      .set('Authorization', `Bearer ${memberToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.bookings).toEqual(
      expect.arrayContaining([
        {
          start: start.toISOString(),
          end: end.toISOString(),
          isMine: false,
        },
      ]),
    );
    expect(response.body.data.freeIntervals).toHaveLength(2);
    expect(
      response.body.data.freeIntervals.every(
        (interval: { end: string }) =>
          new Date(interval.end) <= new Date(`${date}T20:00:00.000Z`),
      ),
    ).toBe(true);
  });

  it('limits members to active resources and allows admins to manage resources', async () => {
    await Resource.create({
      name: 'Inactive Room',
      type: 'ROOM',
      capacity: 4,
      openHour: 9,
      closeHour: 17,
      maxDurationMins: 120,
      isActive: false,
    });

    const memberToken = createTestToken(ownerId, 'member');
    const adminToken = createTestToken(adminId, 'admin');
    const memberList = await request(app)
      .get('/api/resources')
      .set('Authorization', `Bearer ${memberToken}`);
    const adminList = await request(app)
      .get('/api/resources')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(memberList.body.data).toHaveLength(1);
    expect(adminList.body.data).toHaveLength(2);

    const forbiddenCreate = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        name: 'Another Room',
        type: 'ROOM',
        capacity: 6,
        openHour: 8,
        closeHour: 18,
        maxDurationMins: 120,
      });
    expect(forbiddenCreate.status).toBe(403);

    const createdResource = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'New Admin Room',
        type: 'ROOM',
        capacity: 6,
        openHour: 8,
        closeHour: 18,
        maxDurationMins: 120,
      });
    expect(createdResource.status).toBe(201);

    const invalidUpdate = await request(app)
      .patch(`/api/resources/${resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ openHour: 21 });
    expect(invalidUpdate.status).toBe(422);
  });

  it('soft-deletes resources without exposing them to members', async () => {
    const adminToken = createTestToken(adminId, 'admin');
    const memberToken = createTestToken(ownerId, 'member');

    const deletion = await request(app)
      .delete(`/api/resources/${resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    const memberList = await request(app)
      .get('/api/resources')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(deletion.status).toBe(200);
    expect(deletion.body.data.isActive).toBe(false);
    expect(memberList.body.data).toHaveLength(0);
  });

  it('cancels a booking only for its owner or an admin', async () => {
    const start = futureStart();
    const booking = await createBooking(ownerId, {
      resourceId,
      start,
      end: new Date(start.getTime() + 60 * 60 * 1000),
    });

    await expect(
      cancelBooking(
        { id: otherUserId, role: 'member' },
        booking._id.toString(),
      ),
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
  });

  it('rejects cancellation of past and already-cancelled bookings', async () => {
    const start = futureStart();
    const booking = await createBooking(ownerId, {
      resourceId,
      start,
      end: new Date(start.getTime() + 60 * 60 * 1000),
    });
    await cancelBooking(
      { id: ownerId, role: 'member' },
      booking._id.toString(),
    );

    await expect(
      cancelBooking({ id: ownerId, role: 'member' }, booking._id.toString()),
    ).rejects.toMatchObject({ statusCode: 409, code: 'ALREADY_CANCELLED' });

    const pastBooking = await Booking.create({
      resourceId,
      userId: ownerId,
      start: new Date('2020-01-01T10:00:00.000Z'),
      end: new Date('2020-01-01T11:00:00.000Z'),
      status: 'CONFIRMED',
    });

    await expect(
      cancelBooking(
        { id: ownerId, role: 'member' },
        pastBooking._id.toString(),
      ),
    ).rejects.toMatchObject({ statusCode: 422, code: 'BOOKING_IN_PAST' });
  });
});
