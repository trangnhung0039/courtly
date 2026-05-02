import { z } from 'zod';
import { AMENITIES, COURT_TYPES, SURFACE_TYPES, SLOT_DURATIONS } from '../constants/branch.js';

export const branchNameSchema = z.string().min(2).max(150);

export const addressSchema = z.string().min(5).max(255);

export const amenitiesSchema = z.array(z.enum(AMENITIES));

export const courtTypeSchema = z.enum(COURT_TYPES);

export const surfaceTypeSchema = z.enum(SURFACE_TYPES);

export const slotDurationSchema = z.number().refine(
  (v) => SLOT_DURATIONS.includes(v),
  { message: 'Slot duration phải là 30, 60, 90, hoặc 120 phút' },
);

export const timeSchema = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  'Định dạng giờ phải là HH:mm',
);

export const peakHourRangeSchema = z.object({
  start: timeSchema,
  end: timeSchema,
}).refine((data) => data.start < data.end, {
  message: 'Giờ bắt đầu phải trước giờ kết thúc',
});

export const peakHoursSchema = z.array(peakHourRangeSchema).max(3);

export const courtSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(50),
  court_type: courtTypeSchema,
  surface_type: surfaceTypeSchema,
  has_lighting: z.boolean().default(false),
});

export const operatingDaysSchema = z.array(
  z.number().int().min(1).max(7),
).min(1).max(7);
