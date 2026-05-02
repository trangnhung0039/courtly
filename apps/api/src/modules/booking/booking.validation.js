import { z } from 'zod';

const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, 'Format HH:mm');
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format YYYY-MM-DD');

export const createBookingSchema = z.object({
  booking_type: z.enum(['HOURLY', 'EVENT', 'LONG_TERM']),
  court_id: z.string().uuid(),
  branch_id: z.string().uuid(),
  date: dateSchema.optional(),
  start_time: timeSchema,
  end_time: timeSchema,
  event: z.object({
    event_name: z.string().min(1).max(200),
    num_participants: z.number().int().positive(),
    num_courts: z.number().int().min(1),
    description: z.string().max(1000).optional(),
  }).optional(),
  long_term: z.object({
    weekdays: z.array(z.number().int().min(1).max(7)).min(1),
    duration_months: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]),
    start_date: dateSchema,
  }).optional(),
}).refine(
  (data) => {
    if (data.booking_type === 'HOURLY' || data.booking_type === 'EVENT') {
      return !!data.date;
    }
    return true;
  },
  { message: 'Ngày đặt sân là bắt buộc', path: ['date'] },
).refine(
  (data) => {
    if (data.booking_type === 'EVENT') return !!data.event;
    return true;
  },
  { message: 'Thông tin sự kiện là bắt buộc', path: ['event'] },
).refine(
  (data) => {
    if (data.booking_type === 'LONG_TERM') return !!data.long_term;
    return true;
  },
  { message: 'Thông tin dài hạn là bắt buộc', path: ['long_term'] },
);

export const myBookingsQuerySchema = z.object({
  status: z.enum(['upcoming', 'completed', 'cancelled']).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const ownerBookingsQuerySchema = z.object({
  branch_id: z.string().uuid().optional(),
  court_id: z.string().uuid().optional(),
  date: dateSchema.optional(),
  status: z.enum(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED']).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
