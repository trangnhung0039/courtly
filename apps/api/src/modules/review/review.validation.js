import { z } from 'zod';

const reviewRatingFields = {
  rating: z
    .number()
    .int('Số sao phải là số nguyên')
    .min(1, 'Số sao tối thiểu là 1')
    .max(5, 'Số sao tối đa là 5'),
  comment: z
    .string()
    .max(500, 'Nhận xét tối đa 500 ký tự')
    .optional(),
  images: z.array(z.string().url()).optional(),
};

/** POST /bookings/:id/review */
export const bookingReviewBody = z.object(reviewRatingFields);

export const createReviewBody = z.object({
  booking_id: z.string().uuid('booking_id phải là UUID hợp lệ'),
  ...reviewRatingFields,
});

export const branchReviewsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(['-created_at', 'rating', '-rating']).default('-created_at'),
});

export const myReviewsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
