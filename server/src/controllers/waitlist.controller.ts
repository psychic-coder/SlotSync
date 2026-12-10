import type { Request, Response } from 'express';
import {
  getMyWaitlistEntries,
  joinWaitlist,
  leaveWaitlist,
} from '../services/waitlist.service';
import { asyncHandler } from '../utils/asyncHandler';
import type { JoinWaitlistInput } from '../validators/waitlist.schema';

export const joinWaitlistController = asyncHandler<JoinWaitlistInput>(
  async (request: Request, response: Response) => {
    const entry = await joinWaitlist(request.user.id, request.body);
    response.status(201).json({ success: true, data: entry });
  },
);

export const getMyWaitlistController = asyncHandler(
  async (request: Request, response: Response) => {
    const entries = await getMyWaitlistEntries(request.user.id);
    response.json({ success: true, data: entries });
  },
);

export const leaveWaitlistController = asyncHandler(
  async (request: Request, response: Response) => {
    const entry = await leaveWaitlist(request.user.id, request.params.id);
    response.json({ success: true, data: entry });
  },
);
