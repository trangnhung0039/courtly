import { z } from 'zod';
import {
  branchNameSchema, addressSchema, amenitiesSchema,
  courtSchema, slotDurationSchema, peakHoursSchema,
  operatingDaysSchema, timeSchema,
} from '../schemas/branch.js';
import { phoneSchema, emailSchema } from '../schemas/user.js';

// Step 1: POST /branches (create draft)
export const createBranchDraftSchema = z.object({
  name: branchNameSchema,
  brand_name: z.string().max(150).optional(),
  description: z.string().max(2000).optional(),
  amenities: amenitiesSchema.default([]),
});

// Step 2: PATCH address & contact
export const updateBranchAddressSchema = z.object({
  address: addressSchema,
  city: z.string().min(1).max(50),
  district: z.string().min(1).max(50),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  contact_name: z.string().min(2).max(100),
  contact_phone: phoneSchema,
  contact_email: emailSchema,
});

// Step 3: PATCH courts & pricing
export const updateBranchCourtsSchema = z.object({
  courts: z.array(courtSchema).min(1, 'Phải có ít nhất 1 sân'),
  default_price: z.number().int().positive('Giá phải lớn hơn 0'),
  peak_price: z.number().int().positive().optional().nullable(),
  off_peak_price: z.number().int().positive().optional().nullable(),
  peak_hours: peakHoursSchema.default([]),
  slot_duration: slotDurationSchema.default(60),
  opening_hour: timeSchema,
  closing_hour: timeSchema,
  has_break: z.boolean().default(false),
  break_start: timeSchema.optional().nullable(),
  break_end: timeSchema.optional().nullable(),
  operating_days: operatingDaysSchema,
}).refine((data) => data.opening_hour < data.closing_hour, {
  message: 'Giờ mở cửa phải trước giờ đóng cửa',
  path: ['closing_hour'],
}).refine((data) => {
  if (data.has_break) return data.break_start && data.break_end;
  return true;
}, {
  message: 'Phải có giờ nghỉ khi bật nghỉ giữa ngày',
  path: ['break_start'],
});

// General update (for ACTIVE branches and draft PATCH)
export const updateBranchSchema = z.object({
  name: branchNameSchema.optional(),
  brand_name: z.string().max(150).optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  amenities: amenitiesSchema.optional(),
  address: addressSchema.optional(),
  city: z.string().min(1).max(50).optional(),
  district: z.string().min(1).max(50).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  default_price: z.number().int().positive().optional(),
  peak_price: z.number().int().positive().optional().nullable(),
  off_peak_price: z.number().int().positive().optional().nullable(),
  peak_hours: peakHoursSchema.optional(),
  slot_duration: slotDurationSchema.optional(),
  opening_hour: timeSchema.optional(),
  closing_hour: timeSchema.optional(),
  has_break: z.boolean().optional(),
  break_start: timeSchema.optional().nullable(),
  break_end: timeSchema.optional().nullable(),
  operating_days: operatingDaysSchema.optional(),
  contact_name: z.string().min(2).max(100).optional(),
  contact_phone: phoneSchema.optional(),
  contact_email: emailSchema.optional(),
  courts: z.array(courtSchema).optional(),
  images: z.array(z.string().min(1).max(2048)).max(10).optional(),
});

// Search params
export const searchBranchSchema = z.object({
  city: z.string().optional(),
  district: z.string().optional(),
  min_price: z.coerce.number().int().positive().optional(),
  max_price: z.coerce.number().int().positive().optional(),
  min_rating: z.coerce.number().min(0).max(5).optional(),
  amenities: z.string().optional(),
  search: z.string().max(150).optional(),
  sort: z.enum([
    'avg_rating', '-avg_rating',
    'default_price', '-default_price',
    'popular',
    'rating',
    'rating_desc',
    'newest',
    'price_asc',
    'price_desc',
  ]).default('-avg_rating'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// GET /branches/map — tâm + bán kính (km)
export const branchesMapQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().positive().max(50).default(10),
});

// Geocode
export const geocodeSearchSchema = z.object({
  q: z.string().min(2).max(200),
});

// Court create (standalone)
export const createCourtSchema = z.object({
  name: z.string().min(1).max(50),
  court_type: z.enum(['single', 'double', 'multi']),
  surface_type: z.enum(['pvc', 'wood', 'concrete', 'synthetic']),
  has_lighting: z.boolean().default(false),
});

// Court update
export const updateCourtSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  court_type: z.enum(['single', 'double', 'multi']).optional(),
  surface_type: z.enum(['pvc', 'wood', 'concrete', 'synthetic']).optional(),
  has_lighting: z.boolean().optional(),
});

// Court lock/unlock
export const courtStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'LOCKED']),
  lock_reason: z.string().max(500).optional().nullable(),
}).refine((data) => {
  if (data.status === 'LOCKED') return !!data.lock_reason;
  return true;
}, {
  message: 'Phải có lý do khi khóa sân',
  path: ['lock_reason'],
});

// Schedule query
export const scheduleQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

// Maintenance
export const maintenanceSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: timeSchema,
  end_time: timeSchema,
  action: z.enum(['add', 'remove']),
}).refine((data) => data.start_time < data.end_time, {
  message: 'Giờ bắt đầu phải trước giờ kết thúc',
  path: ['end_time'],
});
