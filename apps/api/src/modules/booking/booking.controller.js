import * as bookingService from './booking.service.js';
import * as loyaltyService from '../loyalty/loyalty.service.js';
import * as reviewService from '../review/review.service.js';

export async function createBooking(req, res, next) {
  try {
    const data = await bookingService.createBooking(req.user.sub, req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getMyBookings(req, res, next) {
  try {
    const result = await bookingService.getMyBookings(
      req.user.sub, req.query,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getBookingById(req, res, next) {
  try {
    const data = await bookingService.getBookingById(
      req.params.id, req.user.sub, req.user.role,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function cancelBooking(req, res, next) {
  try {
    const data = await bookingService.cancelBooking(
      req.params.id, req.user.sub,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function submitBookingReview(req, res, next) {
  try {
    const { rating, comment, images } = req.body;
    const data = await reviewService.createReview(req.user.sub, {
      booking_id: req.params.id,
      rating,
      comment,
      images,
    });
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getOwnerBookings(req, res, next) {
  try {
    const result = await bookingService.getOwnerBookings(
      req.user.sub, req.query,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function redeemPoints(req, res, next) {
  try {
    const data = await loyaltyService.redeemPoints(
      req.user.sub,
      req.params.id,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
