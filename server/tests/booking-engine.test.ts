import request from 'supertest';
import { app } from '../src/app';
import {
  cancelBooking,
  createBooking,
  validateBookingWindow,
} from '../src/services/booking.service';
import { Booking } from '../src/models/Booking';
import { Resource } from '../src/models/Resource';
import { WaitlistEntry } from '../src/models/WaitlistEntry';
import { AppError } from '../src/utils/AppError';
import { joinWaitlist, leaveWaitlist } from '../src/services/waitlist.service';
import { createResource } from './helpers/createResource';
import { createUser, type TestUser } from './helpers/createUser';
import { futureSlot } from './helpers/futureSlot';
import { loginAs } from './helpers/loginAs';
import { tokenFor } from './helpers/tokenFor';

describe('booking engine', () => {
  let resourceId: string;
  let ownerId: string;
  let otherUserId: string;
  let adminId: string;
  let ownerUser: TestUser;
  let otherUser: TestUser;
  let adminUser: TestUser;

  beforeEach(async () => {
    ownerUser = await createUser('member');
    otherUser = await createUser('member');
    adminUser = await createUser('admin');
    ownerId = ownerUser.id;
    otherUserId = otherUser.id;
    adminId = adminUser.id;

    const resource = await createResource({ name: 'Test Room' });
    resourceId = resource._id.toString();
  });

  it('returns a typed error for each invalid booking window', () => {
    const { start, end } = futureSlot();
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

    const futureDay = futureSlot().start;
    const exactOpen = new Date(
      Date.UTC(
        futureDay.getUTCFullYear(),
        futureDay.getUTCMonth(),
        futureDay.getUTCDate(),
        8,
      ),
    );
    const exactCloseStart = new Date(
      Date.UTC(
        futureDay.getUTCFullYear(),
        futureDay.getUTCMonth(),
        futureDay.getUTCDate(),
        18,
      ),
    );
    expect(
      validateBookingWindow(
        resource,
        exactOpen,
        new Date(exactOpen.getTime() + 120 * 60 * 1000),
        now,
      ),
    ).toBeNull();
    expect(
      validateBookingWindow(
        resource,
        exactCloseStart,
        new Date(
          Date.UTC(
            futureDay.getUTCFullYear(),
            futureDay.getUTCMonth(),
            futureDay.getUTCDate(),
            20,
          ),
        ),
        now,
      ),
    ).toBeNull();
  });

  it('allows only one of two concurrent overlapping bookings', async () => {
    const { start, end } = futureSlot();
    const input = {
      resourceId,
      start,
      end,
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

  it('allows exactly one of 50 parallel requests for an identical slot', async () => {
    const users = await Promise.all(
      Array.from({ length: 50 }, () => createUser('member')),
    );
    const { start, end } = futureSlot();
    const responses = await Promise.all(
      users.map((user) =>
        request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${tokenFor(user)}`)
          .send({
            resourceId,
            start: start.toISOString(),
            end: end.toISOString(),
          }),
      ),
    );

    expect(
      responses.filter((response) => response.status === 201),
    ).toHaveLength(1);
    expect(
      responses.filter((response) => response.status === 409),
    ).toHaveLength(49);
    expect(await Booking.countDocuments({ status: 'CONFIRMED' })).toBe(1);
  });

  it('never commits overlapping bookings from 50 partially overlapping slots', async () => {
    const users = await Promise.all(
      Array.from({ length: 50 }, () => createUser('member')),
    );
    const firstStart = new Date(futureSlot().start);
    firstStart.setUTCHours(8, 0, 0, 0);
    const slotDurationMs = 60 * 60 * 1000;
    const slotStepMs = 15 * 60 * 1000;
    const responses = await Promise.all(
      users.map((user, index) => {
        const start = new Date(
          firstStart.getTime() + (index % 24) * slotStepMs,
        );
        const end = new Date(start.getTime() + slotDurationMs);

        return request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${tokenFor(user)}`)
          .send({
            resourceId,
            start: start.toISOString(),
            end: end.toISOString(),
          });
      }),
    );
    const unexpectedResponses = responses
      .filter((response) => ![201, 409].includes(response.status))
      .map((response) => ({
        status: response.status,
        code: response.body?.error?.code,
        message: response.body?.error?.message,
      }));

    if (unexpectedResponses.length > 0) {
      console.error(
        'Unexpected responses in partial-overlap concurrency test:',
        unexpectedResponses,
      );
    }

    const confirmed = await Booking.find({ status: 'CONFIRMED' }).sort({
      start: 1,
    });

    expect(unexpectedResponses).toHaveLength(0);
    expect(confirmed.length).toBeGreaterThan(1);

    for (let first = 0; first < confirmed.length; first += 1) {
      for (let second = first + 1; second < confirmed.length; second += 1) {
        expect(
          confirmed[first].start < confirmed[second].end &&
            confirmed[first].end > confirmed[second].start,
        ).toBe(false);
      }
    }
  });

  it('allows bookings that touch at an interval boundary', async () => {
    const start = futureSlot().start;
    const middle = new Date(start.getTime() + 60 * 60 * 1000);
    const end = new Date(middle.getTime() + 60 * 60 * 1000);
    const ownerToken = await loginAs('member', ownerUser);
    const otherToken = await loginAs('member', otherUser);
    const first = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        resourceId,
        start: start.toISOString(),
        end: middle.toISOString(),
      });
    const second = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({
        resourceId,
        start: middle.toISOString(),
        end: end.toISOString(),
      });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
  });

  it('creates bookings through the API and filters the member booking list', async () => {
    const { start, end } = futureSlot();
    const memberToken = await loginAs('member', ownerUser);
    const adminToken = await loginAs('admin', adminUser);

    const created = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ resourceId, start: start.toISOString(), end: end.toISOString() });
    const mine = await request(app)
      .get('/api/bookings/me?status=CONFIRMED')
      .set('Authorization', `Bearer ${memberToken}`);
    const allMine = await request(app)
      .get('/api/bookings/me')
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
    expect(allMine.body.data).toHaveLength(1);
    expect(adminList.body.data).toHaveLength(1);
    expect(forbiddenList.status).toBe(403);
  });

  it('returns 422 for past, misaligned, and out-of-hours booking requests', async () => {
    const token = await loginAs('member', ownerUser);
    const future = futureSlot().start;
    const date = future.toISOString().slice(0, 10);
    const invalidRequests = [
      {
        start: new Date('2020-01-01T10:00:00.000Z'),
        end: new Date('2020-01-01T11:00:00.000Z'),
      },
      {
        start: new Date(future.getTime() + 5 * 60 * 1000),
        end: new Date(future.getTime() + 65 * 60 * 1000),
      },
      {
        start: new Date(`${date}T07:00:00.000Z`),
        end: new Date(`${date}T08:00:00.000Z`),
      },
    ];

    const responses = await Promise.all(
      invalidRequests.map(({ start, end }) =>
        request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${token}`)
          .send({
            resourceId,
            start: start.toISOString(),
            end: end.toISOString(),
          }),
      ),
    );

    expect(responses.map((response) => response.status)).toEqual([
      422, 422, 422,
    ]);
  });

  it('cancels through the API and rejects a second cancellation', async () => {
    const ownerToken = await loginAs('member', ownerUser);
    const otherToken = await loginAs('member', otherUser);
    const { start, end } = futureSlot();
    const bookingResponse = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ resourceId, start: start.toISOString(), end: end.toISOString() });
    const bookingId = bookingResponse.body.data._id as string;
    const otherCancellation = await request(app)
      .delete(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    const cancellation = await request(app)
      .delete(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    const repeatedCancellation = await request(app)
      .delete(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(otherCancellation.status).toBe(403);
    expect(cancellation.status).toBe(200);
    expect(cancellation.body.data.cancelled.status).toBe('CANCELLED');
    expect(repeatedCancellation.status).toBe(409);
    expect(repeatedCancellation.body.error.code).toBe('ALREADY_CANCELLED');
  });

  it('promotes the earliest free waitlist entry atomically on cancellation', async () => {
    const { start, end } = futureSlot();
    const booking = await createBooking(ownerId, { resourceId, start, end });
    const ownerToken = await loginAs('member', ownerUser);
    const memberToken = await loginAs('member', otherUser);
    const joined = await request(app)
      .post('/api/waitlist')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ resourceId, start: start.toISOString(), end: end.toISOString() });
    const cancellation = await request(app)
      .delete(`/api/bookings/${booking._id}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(joined.status).toBe(201);
    expect(cancellation.status).toBe(200);
    expect(cancellation.body.data.cancelled.status).toBe('CANCELLED');
    expect(cancellation.body.data.promoted.userId).toBe(otherUserId);
    expect(await WaitlistEntry.countDocuments({})).toBe(0);
    expect(
      await Booking.countDocuments({ status: 'CONFIRMED', resourceId }),
    ).toBe(1);

    const myBookings = await request(app)
      .get('/api/bookings/me?status=CONFIRMED')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(myBookings.body.data).toHaveLength(1);
  });

  it('skips an earlier waitlist interval that remains blocked', async () => {
    const start = futureSlot().start;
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
    await WaitlistEntry.create({
      resourceId,
      userId: ownerId,
      start,
      end: new Date(start.getTime() + 180 * 60 * 1000),
    });
    await joinWaitlist(otherUserId, { resourceId, start, end });
    await joinWaitlist(adminId, { resourceId, start, end: middle });

    const result = await cancelBooking(
      { id: ownerId, role: 'member' },
      bookingToCancel._id.toString(),
    );

    expect(result.promoted?.userId.toString()).toBe(adminId);
    expect(await WaitlistEntry.countDocuments({})).toBe(2);
  });

  it('does not promote waitlist entries after a resource is deactivated', async () => {
    const { start, end } = futureSlot();
    const booking = await createBooking(ownerId, { resourceId, start, end });
    await joinWaitlist(otherUserId, { resourceId, start, end });
    await Resource.updateOne({ _id: resourceId }, { isActive: false });

    const result = await cancelBooking(
      { id: ownerId, role: 'member' },
      booking._id.toString(),
    );

    expect(result.promoted).toBeNull();
    expect(await WaitlistEntry.countDocuments({})).toBe(1);
  });

  it('rejects waitlist requests for missing users, resources, and invalid windows', async () => {
    const { start, end } = futureSlot();
    const nonexistentId = '507f1f77bcf86cd799439011';

    await expect(
      joinWaitlist(nonexistentId, { resourceId, start, end }),
    ).rejects.toMatchObject({ statusCode: 404 });
    await expect(
      joinWaitlist(otherUserId, {
        resourceId: nonexistentId,
        start,
        end,
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
    await expect(
      joinWaitlist(otherUserId, {
        resourceId,
        start: new Date('2020-01-01T10:00:00.000Z'),
        end: new Date('2020-01-01T11:00:00.000Z'),
      }),
    ).rejects.toMatchObject({ statusCode: 422, code: 'IN_PAST' });

    await Resource.updateOne({ _id: resourceId }, { isActive: false });
    await expect(
      joinWaitlist(otherUserId, { resourceId, start, end }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'RESOURCE_INACTIVE',
    });
  });

  it('rejects waitlisting a slot that has no confirmed conflict', async () => {
    const start = futureSlot().start;
    await expect(
      joinWaitlist(otherUserId, {
        resourceId,
        start,
        end: new Date(start.getTime() + 60 * 60 * 1000),
      }),
    ).rejects.toMatchObject({ code: 'SLOT_AVAILABLE' });
  });

  it('rejects duplicate waitlist entries', async () => {
    const { start, end } = futureSlot();
    const input = { resourceId, start, end };
    await createBooking(ownerId, input);
    await joinWaitlist(otherUserId, input);

    await expect(joinWaitlist(otherUserId, input)).rejects.toMatchObject({
      statusCode: 409,
      code: 'ALREADY_WAITLISTED',
    });
  });

  it('allows only the waitlist owner to remove an entry', async () => {
    const { start, end } = futureSlot();
    await createBooking(ownerId, { resourceId, start, end });
    const entry = await joinWaitlist(otherUserId, { resourceId, start, end });

    await expect(
      leaveWaitlist(ownerId, entry._id.toString()),
    ).rejects.toMatchObject({ statusCode: 404 });

    await leaveWaitlist(otherUserId, entry._id.toString());
    expect(await WaitlistEntry.countDocuments({})).toBe(0);
  });

  it('serves waitlist join, list, and leave routes', async () => {
    const { start, end } = futureSlot();
    const memberToken = await loginAs('member', otherUser);
    const freeJoin = await request(app)
      .post('/api/waitlist')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ resourceId, start: start.toISOString(), end: end.toISOString() });
    await createBooking(ownerId, { resourceId, start, end });

    const joined = await request(app)
      .post('/api/waitlist')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ resourceId, start: start.toISOString(), end: end.toISOString() });
    const duplicate = await request(app)
      .post('/api/waitlist')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ resourceId, start: start.toISOString(), end: end.toISOString() });
    const entries = await request(app)
      .get('/api/waitlist/me')
      .set('Authorization', `Bearer ${memberToken}`);
    const removed = await request(app)
      .delete(`/api/waitlist/${joined.body.data._id}`)
      .set('Authorization', `Bearer ${memberToken}`);

    expect(freeJoin.status).toBe(422);
    expect(freeJoin.body.error.code).toBe('SLOT_AVAILABLE');
    expect(joined.status).toBe(201);
    expect(duplicate.status).toBe(409);
    expect(entries.body.data).toHaveLength(1);
    expect(removed.status).toBe(200);
    expect(await WaitlistEntry.countDocuments({})).toBe(0);
  });

  it('returns availability with owned bookings and free intervals', async () => {
    const date = futureSlot().start.toISOString().slice(0, 10);
    const openStart = new Date(`${date}T08:00:00.000Z`);
    const openEnd = new Date(`${date}T09:00:00.000Z`);
    const start = new Date(`${date}T10:00:00.000Z`);
    const end = new Date(`${date}T11:00:00.000Z`);
    await Booking.create([
      {
        resourceId,
        userId: otherUserId,
        start: openStart,
        end: openEnd,
        status: 'CONFIRMED',
      },
      { resourceId, userId: ownerId, start, end, status: 'CONFIRMED' },
      {
        resourceId,
        userId: ownerId,
        start: new Date(`${date}T10:15:00.000Z`),
        end: new Date(`${date}T10:45:00.000Z`),
        status: 'CONFIRMED',
      },
    ]);
    await Booking.create({
      resourceId,
      userId: otherUserId,
      start: new Date(`${date}T21:00:00.000Z`),
      end: new Date(`${date}T22:00:00.000Z`),
      status: 'CONFIRMED',
    });
    const memberToken = await loginAs('member', ownerUser);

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
          isMine: true,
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

    const memberToken = await loginAs('member', ownerUser);
    const adminToken = await loginAs('admin', adminUser);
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

    const duplicateCreate = await request(app)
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
    const resourceDetail = await request(app)
      .get(`/api/resources/${resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    const updatedResource = await request(app)
      .patch(`/api/resources/${resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ capacity: 10 });
    const duplicateNameUpdate = await request(app)
      .patch(`/api/resources/${resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'New Admin Room' });
    const missingResource = await request(app)
      .get('/api/resources/507f1f77bcf86cd799439011')
      .set('Authorization', `Bearer ${adminToken}`);
    const missingUpdate = await request(app)
      .patch('/api/resources/507f1f77bcf86cd799439011')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ capacity: 10 });

    expect(duplicateCreate.status).toBe(409);
    expect(resourceDetail.status).toBe(200);
    expect(updatedResource.body.data.capacity).toBe(10);
    expect(duplicateNameUpdate.status).toBe(409);
    expect(missingResource.status).toBe(404);
    expect(missingUpdate.status).toBe(404);

    const invalidUpdate = await request(app)
      .patch(`/api/resources/${resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ openHour: 21 });
    expect(invalidUpdate.status).toBe(422);
  });

  it('soft-deletes resources without exposing them to members', async () => {
    const adminToken = await loginAs('admin', adminUser);
    const memberToken = await loginAs('member', ownerUser);

    const deletion = await request(app)
      .delete(`/api/resources/${resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    const repeatedDeletion = await request(app)
      .delete(`/api/resources/${resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    const memberList = await request(app)
      .get('/api/resources')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(deletion.status).toBe(200);
    expect(deletion.body.data.isActive).toBe(false);
    expect(repeatedDeletion.status).toBe(200);
    expect(memberList.body.data).toHaveLength(0);
  });

  it('cancels a booking only for its owner or an admin', async () => {
    const { start, end } = futureSlot();
    const booking = await createBooking(ownerId, { resourceId, start, end });

    await expect(
      cancelBooking(
        { id: otherUserId, role: 'member' },
        booking._id.toString(),
      ),
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
  });

  it('rejects cancellation of past and already-cancelled bookings', async () => {
    const { start, end } = futureSlot();
    const booking = await createBooking(ownerId, { resourceId, start, end });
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
