import type {
  ParamsDictionary,
  Request,
  Response,
} from 'express-serve-static-core';
import type { ParsedQs } from 'qs';
import {
  cancelBooking,
  createBooking,
  getAllBookings,
  getMyBookings,
} from '../services/booking.service';
import { asyncHandler } from '../utils/asyncHandler';
import type {
  AdminBookingsQuery,
  BookingWindowInput,
  MyBookingsQuery,
} from '../validators/booking.schema';

type MyBookingsRequestQuery = MyBookingsQuery & ParsedQs;
type AdminBookingsRequestQuery = AdminBookingsQuery & ParsedQs;

export const createBookingController = asyncHandler<BookingWindowInput>(
  async (
    request: Request<ParamsDictionary, unknown, BookingWindowInput>,
    response: Response<unknown>,
  ) => {
    const booking = await createBooking(request.user.id, request.body);
    response.status(201).json({ success: true, data: booking });
  },
);

export const getMyBookingsController = asyncHandler<
  unknown,
  MyBookingsRequestQuery
>(
  async (
    request: Request<
      ParamsDictionary,
      unknown,
      unknown,
      MyBookingsRequestQuery
    >,
    response: Response<unknown>,
  ) => {
    const bookings = await getMyBookings(request.user.id, request.query);
    response.json({ success: true, data: bookings });
  },
);

export const getAllBookingsController = asyncHandler<
  unknown,
  AdminBookingsRequestQuery
>(
  async (
    request: Request<
      ParamsDictionary,
      unknown,
      unknown,
      AdminBookingsRequestQuery
    >,
    response: Response<unknown>,
  ) => {
    const bookings = await getAllBookings(request.query);
    response.json({ success: true, data: bookings });
  },
);

export const cancelBookingController = asyncHandler(
  async (request: Request, response: Response) => {
    const result = await cancelBooking(request.user, request.params.id);
    response.json({ success: true, data: result });
  },
);
