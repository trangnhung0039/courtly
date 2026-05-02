import { z } from 'zod';

export const bookingTypeSchema = z.enum(['HOURLY', 'EVENT', 'LONG_TERM']);

export const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, 'Format HH:mm');

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format YYYY-MM-DD');
