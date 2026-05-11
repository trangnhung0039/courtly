import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { AppError } from '../../lib/error.js';

// ─── Helpers ─────────────────────────────────────────────

function extractTime(dateObj) {
  if (!dateObj) return null;
  return dateObj.toISOString().slice(11, 16);
}

function formatCourt(court) {
  return {
    id: court.id,
    branch_id: court.branchId,
    name: court.name,
    court_type: court.courtType,
    surface_type: court.surfaceType,
    has_lighting: court.hasLighting,
    status: court.status,
    lock_reason: court.lockReason ?? null,
    created_at: court.createdAt.toISOString(),
    updated_at: court.updatedAt.toISOString(),
  };
}

async function verifyOwnership(branchId, ownerId) {
  const branch = await db.branch.findUnique({ where: { id: branchId } });
  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError('Không có quyền thao tác trên cơ sở này', 403, 'FORBIDDEN');
  }
  return branch;
}

function toMinutes(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function fromMinutes(mins) {
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function generateTimeSlots(openingHour, closingHour, slotDuration, hasBreak, breakStart, breakEnd) {
  const startMin = toMinutes(openingHour);
  const endMin = toMinutes(closingHour);
  const breakStartMin = hasBreak && breakStart ? toMinutes(breakStart) : null;
  const breakEndMin = hasBreak && breakEnd ? toMinutes(breakEnd) : null;

  const slots = [];
  let current = startMin;

  while (current + slotDuration <= endMin) {
    const slotEnd = current + slotDuration;
    if (breakStartMin !== null && breakEndMin !== null) {
      if (current < breakEndMin && slotEnd > breakStartMin) {
        current = breakEndMin;
        continue;
      }
    }
    slots.push({ start: fromMinutes(current), end: fromMinutes(slotEnd) });
    current = slotEnd;
  }
  return slots;
}

function isSlotInPeakHours(slotStart, peakHours) {
  if (!peakHours || peakHours.length === 0) return false;
  const slotMin = toMinutes(slotStart);
  return peakHours.some((range) => {
    const rangeStart = toMinutes(range.start);
    const rangeEnd = toMinutes(range.end);
    return slotMin >= rangeStart && slotMin < rangeEnd;
  });
}

export async function invalidateScheduleCache(courtId, dateStr) {
  await redis.del(`schedule:${courtId}:${dateStr}`);
}

function slotOverlapsRange(slotStart, slotEnd, rangeStart, rangeEnd) {
  const ss = toMinutes(slotStart);
  const se = toMinutes(slotEnd);
  const rs = toMinutes(rangeStart);
  const re = toMinutes(rangeEnd);
  return ss < re && se > rs;
}

function pendingBookingStillActive(bookingLike, now) {
  if (bookingLike.status !== 'PENDING') return true;
  if (!bookingLike.expiresAt) return true;
  return new Date(bookingLike.expiresAt) > now;
}

async function invalidateBranchCaches(branchId) {
  const keys = [`branch:${branchId}`];
  for await (const key of redis.scanIterator({ MATCH: 'branches:list:*', COUNT: 100 })) {
    keys.push(key);
  }
  if (keys.length > 0) {
    await redis.del(keys);
  }
}

// ─── Service Methods ──────────────────────────────────────

export async function listCourts(branchId) {
  const courts = await db.court.findMany({
    where: { branchId },
    orderBy: { createdAt: 'asc' },
  });
  return courts.map(formatCourt);
}

export async function createCourt(branchId, ownerId, data) {
  await verifyOwnership(branchId, ownerId);

  const court = await db.$transaction(async (tx) => {
    const created = await tx.court.create({
      data: {
        branchId,
        name: data.name,
        courtType: data.court_type,
        surfaceType: data.surface_type,
        hasLighting: data.has_lighting ?? false,
      },
    });

    await tx.branch.update({
      where: { id: branchId },
      data: { totalCourts: { increment: 1 } },
    });

    return created;
  });

  await invalidateBranchCaches(branchId);

  return formatCourt(court);
}

export async function updateCourt(branchId, courtId, ownerId, data) {
  await verifyOwnership(branchId, ownerId);

  const court = await db.court.findFirst({ where: { id: courtId, branchId } });
  if (!court) {
    throw new AppError('Không tìm thấy sân', 404, 'NOT_FOUND');
  }

  const updateData = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.court_type !== undefined) updateData.courtType = data.court_type;
  if (data.surface_type !== undefined) updateData.surfaceType = data.surface_type;
  if (data.has_lighting !== undefined) updateData.hasLighting = data.has_lighting;

  const updated = await db.court.update({ where: { id: courtId }, data: updateData });

  await invalidateBranchCaches(branchId);

  return formatCourt(updated);
}

export async function updateCourtStatus(branchId, courtId, ownerId, { status, lock_reason }) {
  await verifyOwnership(branchId, ownerId);

  const court = await db.court.findFirst({ where: { id: courtId, branchId } });
  if (!court) {
    throw new AppError('Không tìm thấy sân', 404, 'NOT_FOUND');
  }

  const updateData = { status };
  if (status === 'LOCKED') {
    updateData.lockReason = lock_reason ?? null;
  } else {
    updateData.lockReason = null;
  }

  const updated = await db.court.update({ where: { id: courtId }, data: updateData });

  // Invalidate today's schedule cache when status changes
  const today = new Date().toISOString().slice(0, 10);
  await Promise.all([
    invalidateScheduleCache(courtId, today),
    invalidateBranchCaches(branchId),
  ]);

  return formatCourt(updated);
}

export async function getSchedule(branchId, courtId, dateStr) {
  const targetDate = dateStr ?? new Date().toISOString().slice(0, 10);
  const cacheKey = `schedule:${courtId}:${targetDate}`;

  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const court = await db.court.findFirst({
    where: { id: courtId, branchId },
    include: { branch: true },
  });

  if (!court) {
    throw new AppError('Không tìm thấy sân', 404, 'NOT_FOUND');
  }

  const branch = court.branch;

  if (!branch.openingHour || !branch.closingHour) {
    throw new AppError('Cơ sở chưa cấu hình giờ hoạt động', 400, 'BRANCH_NOT_CONFIGURED');
  }

  const openingHour = extractTime(branch.openingHour);
  const closingHour = extractTime(branch.closingHour);
  const breakStart = extractTime(branch.breakStart);
  const breakEnd = extractTime(branch.breakEnd);
  const slotDuration = branch.slotDuration;
  const peakHours = branch.peakHours ?? [];

  const timeSlots = generateTimeSlots(
    openingHour,
    closingHour,
    slotDuration,
    branch.hasBreak,
    breakStart,
    breakEnd,
  );

  const dayStart = new Date(`${targetDate}T00:00:00.000Z`);
  const now = new Date();

  const [maintenanceSlots, hourlyBookings, sessionRows] = await Promise.all([
    db.maintenanceSlot.findMany({
      where: {
        courtId,
        date: dayStart,
      },
    }),
    db.booking.findMany({
      where: {
        courtId,
        date: dayStart,
        status: { in: ['PENDING', 'CONFIRMED'] },
      },
      select: {
        status: true,
        startTime: true,
        endTime: true,
        expiresAt: true,
      },
    }),
    db.bookingSession.findMany({
      where: {
        courtId,
        date: dayStart,
        status: 'CONFIRMED',
      },
      include: {
        booking: {
          select: {
            status: true,
            expiresAt: true,
          },
        },
      },
    }),
  ]);

  const occupancyBlocks = [];

  for (const b of hourlyBookings) {
    if (!pendingBookingStillActive(b, now)) continue;
    const st = extractTime(b.startTime);
    const en = extractTime(b.endTime);
    if (!st || !en) continue;
    occupancyBlocks.push({
      start: st,
      end: en,
      kind: b.status === 'CONFIRMED' ? 'booked' : 'pending',
    });
  }

  for (const s of sessionRows) {
    const book = s.booking;
    if (!book || book.status === 'CANCELLED') continue;
    if (!pendingBookingStillActive(book, now)) continue;
    const st = extractTime(s.startTime);
    const en = extractTime(s.endTime);
    if (!st || !en) continue;
    occupancyBlocks.push({
      start: st,
      end: en,
      kind: book.status === 'CONFIRMED' ? 'booked' : 'pending',
    });
  }

  const slots = timeSlots.map((slot) => {
    const isMaintenance = maintenanceSlots.some((m) => {
      const mStart = extractTime(m.startTime);
      const mEnd = extractTime(m.endTime);
      return slot.start < mEnd && slot.end > mStart;
    });

    if (isMaintenance) {
      return { start: slot.start, end: slot.end, status: 'maintenance', price: null };
    }

    const todayStr = now.toISOString().split('T')[0];
    const isToday = targetDate === todayStr;
    const nowTimeStr = extractTime(now);

    if (isToday && slot.start < nowTimeStr) {
      return { start: slot.start, end: slot.end, status: 'unavailable', price: null };
    }

    let booked = false;
    let pending = false;
    for (const block of occupancyBlocks) {
      if (!slotOverlapsRange(slot.start, slot.end, block.start, block.end)) {
        continue;
      }
      if (block.kind === 'booked') booked = true;
      else pending = true;
    }

    if (booked) {
      return { start: slot.start, end: slot.end, status: 'booked', price: null };
    }
    if (pending) {
      return { start: slot.start, end: slot.end, status: 'pending', price: null };
    }

    const inPeak = isSlotInPeakHours(slot.start, peakHours);
    let price;
    if (inPeak) {
      price = branch.peakPrice ?? branch.defaultPrice ?? null;
    } else {
      price = branch.offPeakPrice ?? branch.defaultPrice ?? null;
    }

    return { start: slot.start, end: slot.end, status: 'available', price };
  });

  const result = {
    court_id: court.id,
    court_name: court.name,
    date: targetDate,
    opening_hour: openingHour,
    closing_hour: closingHour,
    slot_duration: slotDuration,
    slots,
  };

  await redis.set(cacheKey, JSON.stringify(result), { EX: 30 });

  return result;
}

export async function manageMaintenance(branchId, courtId, ownerId, data) {
  const branch = await verifyOwnership(branchId, ownerId);

  const court = await db.court.findFirst({ where: { id: courtId, branchId } });
  if (!court) {
    throw new AppError('Không tìm thấy sân', 404, 'NOT_FOUND');
  }

  if (!branch.openingHour) {
    throw new AppError('Cơ sở chưa cấu hình giờ hoạt động', 400, 'BRANCH_NOT_CONFIGURED');
  }

  const openingHour = extractTime(branch.openingHour);
  const closingHour = extractTime(branch.closingHour);

  // Validate slot alignment
  const openingMin = toMinutes(openingHour);
  const closingMin = toMinutes(closingHour);
  const startMin = toMinutes(data.start_time);
  const endMin = toMinutes(data.end_time);
  const slotDuration = branch.slotDuration;

  if ((startMin - openingMin) % slotDuration !== 0) {
    throw new AppError(
      `Giờ bắt đầu phải khớp với ranh giới slot (${slotDuration} phút)`,
      400,
      'INVALID_SLOT_ALIGNMENT',
    );
  }

  if (startMin < openingMin || endMin > closingMin) {
    throw new AppError(
      'Thời gian bảo trì phải nằm trong giờ hoạt động của cơ sở',
      400,
      'OUT_OF_OPERATING_HOURS',
    );
  }

  const dateObj = new Date(`${data.date}T00:00:00.000Z`);
  const startTimeObj = new Date(`1970-01-01T${data.start_time}:00.000Z`);
  const endTimeObj = new Date(`1970-01-01T${data.end_time}:00.000Z`);

  if (data.action === 'add') {
    const existing = await db.maintenanceSlot.findFirst({
      where: { courtId, date: dateObj, startTime: startTimeObj },
    });
    if (existing) {
      throw new AppError('Slot bảo trì này đã tồn tại', 409, 'MAINTENANCE_EXISTS');
    }

    await db.maintenanceSlot.create({
      data: {
        courtId,
        date: dateObj,
        startTime: startTimeObj,
        endTime: endTimeObj,
        createdBy: ownerId,
      },
    });
  } else {
    await db.maintenanceSlot.deleteMany({
      where: { courtId, date: dateObj, startTime: startTimeObj },
    });
  }

  await invalidateScheduleCache(courtId, data.date);

  return { court_id: courtId, date: data.date, action: data.action, start_time: data.start_time };
}
