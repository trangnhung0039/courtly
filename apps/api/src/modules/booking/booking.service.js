import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { AppError } from '../../lib/error.js';
import { getIO } from '../../lib/socket.js';
import { notify } from '../notification/notification.service.js';
import { bookingQueue } from '../../jobs/index.js';
import { invalidateScheduleCache } from '../court/court.service.js';

// ─── Helpers ─────────────────────────────────────────────

function timeToDate(timeStr) {
  return new Date(`1970-01-01T${timeStr}:00.000Z`);
}

function extractTime(dateObj) {
  if (!dateObj) return null;
  return dateObj.toISOString().slice(11, 16);
}

function timeToMinutes(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

const LONG_TERM_DISCOUNTS = { 1: 0, 3: 0.1, 6: 0.15, 12: 0.2 };

function isTimeInPeakHours(startMinutes, peakHours) {
  if (!Array.isArray(peakHours) || peakHours.length === 0) return false;
  return peakHours.some((range) => {
    if (!range?.start || !range?.end) return false;
    const rangeStart = timeToMinutes(range.start);
    const rangeEnd = timeToMinutes(range.end);
    return startMinutes >= rangeStart && startMinutes < rangeEnd;
  });
}

function getPricePerHour(branch, startMinutes) {
  const inPeak = isTimeInPeakHours(startMinutes, branch.peakHours ?? []);
  if (inPeak) {
    return branch.peakPrice ?? branch.defaultPrice;
  }
  return branch.offPeakPrice ?? branch.defaultPrice;
}

function generateSessionDates(weekdays, startDate, durationMonths) {
  const start = new Date(startDate);
  const end = new Date(startDate);
  end.setMonth(end.getMonth() + durationMonths);

  const dates = [];
  const current = new Date(start);

  while (current < end) {
    const jsDay = current.getUTCDay();
    const isoDay = jsDay === 0 ? 7 : jsDay;
    if (weekdays.includes(isoDay)) {
      dates.push(new Date(current));
    }
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return dates;
}

function formatBookingResponse(booking, branch, court) {
  return {
    id: booking.id,
    booking_type: booking.bookingType,
    court_name: court.name,
    branch_name: branch.name,
    date: booking.date
      ? booking.date.toISOString().slice(0, 10)
      : null,
    start_time: extractTime(booking.startTime),
    end_time: extractTime(booking.endTime),
    total_amount: booking.totalAmount,
    service_fee: booking.serviceFee,
    final_amount: booking.finalAmount,
    status: booking.status,
    expires_at: booking.expiresAt?.toISOString() ?? null,
  };
}

function formatBookingListItem(booking) {
  return {
    id: booking.id,
    booking_type: booking.bookingType,
    branch_name: booking.branch.name,
    branch_image: booking.branch.images?.[0] ?? null,
    court_name: booking.court.name,
    date: booking.date
      ? booking.date.toISOString().slice(0, 10)
      : null,
    start_time: extractTime(booking.startTime),
    end_time: extractTime(booking.endTime),
    total_amount: booking.totalAmount,
    service_fee: booking.serviceFee,
    discount_amount: booking.discountAmount,
    final_amount: booking.finalAmount,
    status: booking.status,
    has_review: !!booking.review,
    created_at: booking.createdAt.toISOString(),
    expires_at: booking.expiresAt?.toISOString() ?? null,
  };
}

function formatBookingDetail(booking) {
  return {
    id: booking.id,
    booking_type: booking.bookingType,
    customer: {
      id: booking.customer.id,
      full_name: booking.customer.fullName,
      phone: booking.customer.phone ?? null,
    },
    branch: {
      id: booking.branch.id,
      name: booking.branch.name,
      address: booking.branch.address ?? null,
      images: booking.branch.images ?? [],
    },
    court: {
      id: booking.court.id,
      name: booking.court.name,
    },
    date: booking.date
      ? booking.date.toISOString().slice(0, 10)
      : null,
    start_time: extractTime(booking.startTime),
    end_time: extractTime(booking.endTime),
    total_amount: booking.totalAmount,
    service_fee: booking.serviceFee,
    discount_amount: booking.discountAmount,
    final_amount: booking.finalAmount,
    voucher_code: booking.voucher?.code ?? null,
    points_used: booking.pointsUsed,
    status: booking.status,
    expires_at: booking.expiresAt?.toISOString() ?? null,
    payment: booking.payment
      ? {
        method: booking.payment.method,
        status: booking.payment.status,
        paid_at: booking.payment.paidAt?.toISOString() ?? null,
      }
      : null,
    event: booking.eventBooking
      ? {
        event_name: booking.eventBooking.eventName,
        num_participants: booking.eventBooking.numParticipants,
        num_courts: booking.eventBooking.numCourts,
        description: booking.eventBooking.description ?? null,
      }
      : null,
    long_term: booking.longTermBooking
      ? {
        weekdays: booking.longTermBooking.weekdays,
        duration_months: booking.longTermBooking.durationMonths,
        discount_percent: booking.longTermBooking.discountPercent,
        start_date: booking.longTermBooking.startDate.toISOString().slice(0, 10),
        end_date: booking.longTermBooking.endDate.toISOString().slice(0, 10),
      }
      : null,
    review: booking.review
      ? {
        id: booking.review.id,
        rating: booking.review.rating,
        comment: booking.review.comment ?? null,
        images: booking.review.images,
        created_at: booking.review.createdAt.toISOString(),
      }
      : null,
    created_at: booking.createdAt.toISOString(),
  };
}

async function checkOverlap(courtId, date, startTimeDate, endTimeDate) {
  const now = new Date();
  const overlap = await db.booking.findFirst({
    where: {
      courtId,
      date: new Date(date),
      OR: [
        { status: 'CONFIRMED' },
        {
          status: 'PENDING',
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      ],
      startTime: { lt: endTimeDate },
      endTime: { gt: startTimeDate },
    },
  });
  return !!overlap;
}

async function checkSessionOverlap(courtId, date, startTimeDate, endTimeDate) {
  const overlap = await db.bookingSession.findFirst({
    where: {
      courtId,
      date: new Date(date),
      status: 'CONFIRMED',
      startTime: { lt: endTimeDate },
      endTime: { gt: startTimeDate },
    },
  });
  return !!overlap;
}

async function checkMaintenanceOverlap(courtId, date, startTimeDate, endTimeDate) {
  const overlap = await db.maintenanceSlot.findFirst({
    where: {
      courtId,
      date: new Date(date),
      startTime: { lt: endTimeDate },
      endTime: { gt: startTimeDate },
    },
  });
  return !!overlap;
}

export function emitScheduleUpdate(courtId, date) {
  try {
    const io = getIO();
    io.to(`court:${courtId}`).emit('court:schedule_update', { courtId, date });
  } catch {
    // Socket not initialized in tests
  }
}

// ─── Service Methods ──────────────────────────────────────

export async function createBooking(customerId, data) {
  const {
    booking_type, court_id, branch_id,
    date, start_time, end_time,
    event, long_term,
  } = data;

  const [branch, court] = await Promise.all([
    db.branch.findUnique({ where: { id: branch_id } }),
    db.court.findUnique({ where: { id: court_id } }),
  ]);

  if (!branch || branch.status !== 'ACTIVE') {
    throw new AppError(
      'Cơ sở này hiện không hoạt động', 400, 'BRANCH_INACTIVE',
    );
  }
  if (!court || court.branchId !== branch_id) {
    throw new AppError('Không tìm thấy sân', 404, 'NOT_FOUND');
  }
  if (court.status !== 'ACTIVE') {
    throw new AppError('Sân này đang bị khóa', 400, 'COURT_LOCKED');
  }

  const startMinutes = timeToMinutes(start_time);
  const endMinutes = timeToMinutes(end_time);
  if (startMinutes >= endMinutes) {
    throw new AppError(
      'Giờ bắt đầu phải nhỏ hơn giờ kết thúc', 400, 'VALIDATION_ERROR',
    );
  }

  if (branch.openingHour && branch.closingHour) {
    const openMinutes = timeToMinutes(extractTime(branch.openingHour));
    const closeMinutes = timeToMinutes(extractTime(branch.closingHour));
    if (startMinutes < openMinutes || endMinutes > closeMinutes) {
      throw new AppError(
        'Khung giờ ngoài giờ hoạt động của cơ sở', 400, 'OUTSIDE_HOURS',
      );
    }
  }

  const startTimeDate = timeToDate(start_time);
  const endTimeDate = timeToDate(end_time);
  const hours = (endMinutes - startMinutes) / 60;

  if (booking_type === 'LONG_TERM') {
    return createLongTermBooking(
      customerId, branch, court, long_term,
      start_time, end_time, startTimeDate, endTimeDate, hours,
    );
  }

  const lockKey = `booking_lock:${court_id}:${date}:${start_time}`;
  const existingLock = await redis.get(lockKey);
  if (existingLock) {
    throw new AppError(
      'Khung giờ này vừa được đặt. Vui lòng chọn khung giờ khác',
      400, 'SLOT_TAKEN',
    );
  }

  const [hasBookingOverlap, hasSessionOverlap, hasMaintenance] =
    await Promise.all([
      checkOverlap(court_id, date, startTimeDate, endTimeDate),
      checkSessionOverlap(court_id, date, startTimeDate, endTimeDate),
      checkMaintenanceOverlap(court_id, date, startTimeDate, endTimeDate),
    ]);

  if (hasMaintenance) {
    throw new AppError(
      'Khung giờ đang trong thời gian bảo trì', 400, 'SLOT_MAINTENANCE',
    );
  }
  if (hasBookingOverlap || hasSessionOverlap) {
    throw new AppError(
      'Khung giờ này vừa được đặt. Vui lòng chọn khung giờ khác',
      400, 'SLOT_TAKEN',
    );
  }

  const pricePerHour = getPricePerHour(branch, startMinutes);
  let totalAmount;

  if (booking_type === 'EVENT') {
    totalAmount = pricePerHour * hours * event.num_courts;
  } else {
    totalAmount = pricePerHour * hours;
  }

  const serviceFee = 0;
  const finalAmount = totalAmount + serviceFee;
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  const booking = await db.$transaction(async (tx) => {
    const b = await tx.booking.create({
      data: {
        customerId,
        courtId: court_id,
        branchId: branch_id,
        bookingType: booking_type,
        date: new Date(date),
        startTime: startTimeDate,
        endTime: endTimeDate,
        totalAmount: Math.round(totalAmount),
        serviceFee,
        finalAmount: Math.round(finalAmount),
        status: 'PENDING',
        expiresAt,
      },
    });

    if (booking_type === 'EVENT') {
      await tx.eventBooking.create({
        data: {
          bookingId: b.id,
          eventName: event.event_name,
          numParticipants: event.num_participants,
          numCourts: event.num_courts,
          description: event.description ?? null,
        },
      });
    }

    return b;
  });

  await redis.set(lockKey, booking.id, { EX: 600 });

  await invalidateScheduleCache(court_id, date).catch(() => {});
  emitScheduleUpdate(court_id, date);

  return formatBookingResponse(booking, branch, court);
}

async function createLongTermBooking(
  customerId, branch, court, longTerm,
  startTime, endTime, startTimeDate, endTimeDate, hours,
) {
  const { weekdays, duration_months, start_date } = longTerm;
  const sessionDates = generateSessionDates(
    weekdays, start_date, duration_months,
  );

  if (sessionDates.length === 0) {
    throw new AppError(
      'Không có buổi nào trong khoảng thời gian đã chọn',
      400, 'VALIDATION_ERROR',
    );
  }

  for (const sessionDate of sessionDates) {
    const dateStr = sessionDate.toISOString().slice(0, 10);

    const [hasBookingOverlap, hasSessionOverlap, hasMaintenance] =
      await Promise.all([
        checkOverlap(court.id, dateStr, startTimeDate, endTimeDate),
        checkSessionOverlap(court.id, dateStr, startTimeDate, endTimeDate),
        checkMaintenanceOverlap(court.id, dateStr, startTimeDate, endTimeDate),
      ]);

    if (hasMaintenance) {
      throw new AppError(
        `Khung giờ ngày ${dateStr} đang trong thời gian bảo trì`,
        400, 'SLOT_MAINTENANCE',
      );
    }
    if (hasBookingOverlap || hasSessionOverlap) {
      throw new AppError(
        `Khung giờ ngày ${dateStr} đã được đặt`,
        400, 'SLOT_TAKEN',
      );
    }
  }

  const startMinutes = timeToMinutes(startTime);
  const pricePerHour = getPricePerHour(branch, startMinutes);
  const discount = LONG_TERM_DISCOUNTS[duration_months] ?? 0;
  const totalAmount = pricePerHour * hours * sessionDates.length * (1 - discount);
  const serviceFee = 0;
  const finalAmount = totalAmount + serviceFee;
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  const endDate = new Date(start_date);
  endDate.setMonth(endDate.getMonth() + duration_months);

  const booking = await db.$transaction(async (tx) => {
    const b = await tx.booking.create({
      data: {
        customerId,
        courtId: court.id,
        branchId: branch.id,
        bookingType: 'LONG_TERM',
        date: null,
        startTime: startTimeDate,
        endTime: endTimeDate,
        totalAmount: Math.round(totalAmount),
        serviceFee,
        finalAmount: Math.round(finalAmount),
        status: 'PENDING',
        expiresAt,
      },
    });

    await tx.longTermBooking.create({
      data: {
        bookingId: b.id,
        weekdays,
        durationMonths: duration_months,
        discountPercent: Math.round(discount * 100),
        startDate: new Date(start_date),
        endDate,
      },
    });

    for (const sessionDate of sessionDates) {
      await tx.bookingSession.create({
        data: {
          bookingId: b.id,
          courtId: court.id,
          date: sessionDate,
          startTime: startTimeDate,
          endTime: endTimeDate,
          status: 'CONFIRMED',
        },
      });
    }

    return b;
  });

  const lockPromises = sessionDates.map((sessionDate) => {
    const dateStr = sessionDate.toISOString().slice(0, 10);
    const lockKey = `booking_lock:${court.id}:${dateStr}:${startTime}`;
    return redis.set(lockKey, booking.id, { EX: 600 });
  });
  await Promise.all(lockPromises);

  for (const sessionDate of sessionDates) {
    const ds = sessionDate.toISOString().slice(0, 10);
    await invalidateScheduleCache(court.id, ds).catch(() => {});
    emitScheduleUpdate(court.id, ds);
  }

  return formatBookingResponse(booking, branch, court);
}

export async function getMyBookings(customerId, query) {
  const { status, page, limit } = query;
  const where = { customerId };
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (status === 'upcoming') {
    where.status = { in: ['PENDING', 'CONFIRMED'] };
    where.OR = [
      { date: { gte: today } },
      { date: null },
    ];
  } else if (status === 'completed') {
    where.status = 'COMPLETED';
  } else if (status === 'cancelled') {
    where.status = 'CANCELLED';
  }

  const skip = (page - 1) * limit;

  const [bookings, total] = await Promise.all([
    db.booking.findMany({
      where,
      include: {
        branch: { select: { name: true, images: true } },
        court: { select: { name: true } },
        review: { select: { id: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    db.booking.count({ where }),
  ]);

  return {
    data: bookings.map(formatBookingListItem),
    meta: { page, limit, total },
  };
}

export async function getBookingById(bookingId, userId, userRole) {
  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: {
      customer: { select: { id: true, fullName: true, phone: true } },
      branch: {
        select: {
          id: true,
          name: true,
          address: true,
          ownerId: true,
          images: true,
        },
      },
      court: { select: { id: true, name: true } },
      payment: true,
      eventBooking: true,
      longTermBooking: true,
      review: true,
      voucher: { select: { code: true } },
    },
  });

  if (!booking) {
    throw new AppError('Không tìm thấy booking', 404, 'NOT_FOUND');
  }

  if (userRole === 'CUSTOMER' && booking.customerId !== userId) {
    throw new AppError('Không có quyền xem booking này', 403, 'FORBIDDEN');
  }
  if (userRole === 'OWNER' && booking.branch.ownerId !== userId) {
    throw new AppError('Không có quyền xem booking này', 403, 'FORBIDDEN');
  }

  return formatBookingDetail(booking);
}

export async function cancelBooking(bookingId, customerId) {
  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: {
      court: { select: { name: true } },
      branch: { select: { ownerId: true } },
      payment: { select: { status: true } },
    },
  });

  if (!booking) {
    throw new AppError('Không tìm thấy booking', 404, 'NOT_FOUND');
  }
  if (booking.customerId !== customerId) {
    throw new AppError('Không có quyền hủy booking này', 403, 'FORBIDDEN');
  }
  if (booking.status !== 'PENDING' && booking.status !== 'CONFIRMED') {
    throw new AppError(
      'Chỉ có thể hủy booking đang chờ hoặc đã xác nhận',
      400, 'INVALID_STATUS',
    );
  }

  await db.booking.update({
    where: { id: bookingId },
    data: { status: 'CANCELLED', cancelledAt: new Date() },
  });

  if (booking.bookingType === 'LONG_TERM') {
    await db.bookingSession.updateMany({
      where: { bookingId, status: 'CONFIRMED' },
      data: { status: 'CANCELLED' },
    });
  }

  if (booking.status === 'PENDING') {
    const dateStr = booking.date
      ? booking.date.toISOString().slice(0, 10)
      : null;
    const startStr = extractTime(booking.startTime);

    if (booking.bookingType === 'LONG_TERM') {
      const sessions = await db.bookingSession.findMany({
        where: { bookingId },
        select: { date: true },
      });
      const delPromises = sessions.map((s) => {
        const sDateStr = s.date.toISOString().slice(0, 10);
        return redis.del(
          `booking_lock:${booking.courtId}:${sDateStr}:${startStr}`,
        );
      });
      await Promise.all(delPromises);
    } else if (dateStr && startStr) {
      await redis.del(
        `booking_lock:${booking.courtId}:${dateStr}:${startStr}`,
      );
    }
  }

  const datesToRefresh = [];
  if (booking.bookingType === 'LONG_TERM') {
    const sessions = await db.bookingSession.findMany({
      where: { bookingId },
      select: { date: true },
    });
    for (const s of sessions) {
      datesToRefresh.push(s.date.toISOString().slice(0, 10));
    }
  } else if (booking.date) {
    datesToRefresh.push(booking.date.toISOString().slice(0, 10));
  }

  for (const d of datesToRefresh) {
    await redis.del(`schedule:${booking.courtId}:${d}`).catch(() => {});
    emitScheduleUpdate(booking.courtId, d);
  }

  if (booking.branch?.ownerId) {
    await notify({
      userId: booking.branch.ownerId,
      type: 'BOOKING_CANCELLED',
      title: 'Booking đã bị hủy',
      message: `Booking #${booking.id.slice(0, 8)} đã bị khách hàng hủy`,
      data: { bookingId: booking.id, branchId: booking.branchId },
    });
  }

  if (booking.payment?.status === 'COMPLETED') {
    await bookingQueue.add(
      'recalculate-reputation', { userId: customerId },
    );
  }

  return {
    id: bookingId,
    status: 'CANCELLED',
    message: booking.payment?.status === 'COMPLETED'
      ? 'Booking đã được hủy. Theo chính sách, tiền không được hoàn lại.'
      : 'Booking đã được hủy.',
  };
}

export async function getOwnerBookings(ownerId, query) {
  const { branch_id, court_id, date, status, page, limit } = query;

  const ownerBranches = await db.branch.findMany({
    where: { ownerId },
    select: { id: true },
  });

  if (ownerBranches.length === 0) {
    return { data: [], meta: { page, limit, total: 0 } };
  }

  const ownerBranchIds = ownerBranches.map((b) => b.id);

  const where = { branchId: { in: ownerBranchIds } };

  if (branch_id) {
    if (!ownerBranchIds.includes(branch_id)) {
      throw new AppError('Không có quyền xem cơ sở này', 403, 'FORBIDDEN');
    }
    where.branchId = branch_id;
  }
  if (court_id) where.courtId = court_id;
  if (date) where.date = new Date(date);
  if (status) where.status = status;

  const skip = (page - 1) * limit;

  const [bookings, total] = await Promise.all([
    db.booking.findMany({
      where,
      include: {
        branch: { select: { name: true, images: true } },
        court: { select: { name: true } },
        customer: { select: { fullName: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    db.booking.count({ where }),
  ]);

  const data = bookings.map((b) => ({
    id: b.id,
    booking_type: b.bookingType,
    customer_name: b.customer.fullName,
    customer_phone: b.customer.phone ?? null,
    branch_name: b.branch.name,
    court_name: b.court.name,
    date: b.date ? b.date.toISOString().slice(0, 10) : null,
    start_time: extractTime(b.startTime),
    end_time: extractTime(b.endTime),
    final_amount: b.finalAmount,
    status: b.status,
    created_at: b.createdAt.toISOString(),
  }));

  return { data, meta: { page, limit, total } };
}
