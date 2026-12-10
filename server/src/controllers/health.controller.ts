import type { Request, Response } from 'express';
import { getDatabaseStatus } from '../services/health.service';

export const getHealth = (_request: Request, response: Response): void => {
  response.json({
    success: true,
    data: {
      status: 'ok',
      db: getDatabaseStatus(),
    },
  });
};
