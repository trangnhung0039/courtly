import { createHash } from 'node:crypto';
import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { cloudinary } from '../../lib/cloudinary.js';
import { AppError } from '../../lib/error.js';

// ─── Helpers ─────────────────────────────────────────────

function timeToDate(timeStr) {
  return new Date(`1970-01-01T${timeStr}:00.000Z`);
}

function extractTime(dateObj) {
  if (!dateObj) return null;
  return dateObj.toISOString().slice(11, 16);
}

/** Khoảng cách giữa hai điểm (km), Haversine */
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatBranch(branch) {
  return {
    id: branch.id,
    name: branch.name,
    brand_name: branch.brandName ?? null,
    address: branch.address ?? null,
    city: branch.city ?? null,
    district: branch.district ?? null,
    lat: branch.lat ? Number(branch.lat) : null,
    lng: branch.lng ? Number(branch.lng) : null,
    description: branch.description ?? null,
    amenities: branch.amenities ?? [],
    images: branch.images ?? [],
    opening_hour: extractTime(branch.openingHour),
    closing_hour: extractTime(branch.closingHour),
    slot_duration: branch.slotDuration,
    peak_hours: branch.peakHours ?? [],
    has_break: branch.hasBreak,
    break_start: extractTime(branch.breakStart),
    break_end: extractTime(branch.breakEnd),
    operating_days: branch.operatingDays ?? [],
    default_price: branch.defaultPrice ?? null,
    peak_price: branch.peakPrice ?? null,
    off_peak_price: branch.offPeakPrice ?? null,
    avg_rating: Number(branch.avgRating),
    total_reviews: branch.totalReviews,
    total_bookings: branch.totalBookings,
    total_courts: branch.totalCourts,
    contact_name: branch.contactName ?? null,
    contact_phone: branch.contactPhone ?? null,
    contact_email: branch.contactEmail ?? null,
    status: branch.status,
    wizard_step: branch.wizardStep,
    admin_note: branch.adminNote ?? null,
    created_at: branch.createdAt.toISOString(),
    updated_at: branch.updatedAt.toISOString(),
    courts: branch.courts?.map(formatCourt) ?? undefined,
    branding: branch.branchBranding ? formatBranding(branch.branchBranding) : undefined,
    vip: getVipBenefits(branch.owner?.ownerTier?.subscriptionPlan),
  };
}

function getVipBenefits(tier) {
  const normalized = tier ?? 'STARTER';
  return {
    tier: normalized,
    is_featured: normalized !== 'STARTER',
    search_boost: normalized === 'ELITE' ? '×3' : normalized === 'PREMIUM' ? '×2' : normalized === 'PARTNER' ? '×1.5' : '×1',
    featured_slots: normalized === 'ELITE' ? 5 : normalized === 'PREMIUM' ? 3 : normalized === 'PARTNER' ? 1 : 0,
    promotions_tool: normalized === 'PREMIUM' || normalized === 'ELITE',
    branding: normalized === 'ELITE',
  };
}

function formatBranchCard(branch) {
  return {
    id: branch.id,
    name: branch.name,
    address: branch.address ?? null,
    city: branch.city ?? null,
    district: branch.district ?? null,
    images: branch.images ?? [],
    default_price: branch.defaultPrice ?? null,
    avg_rating: Number(branch.avgRating),
    total_reviews: branch.totalReviews,
    total_courts: branch.totalCourts,
    amenities: branch.amenities ?? [],
    status: branch.status,
    total_bookings: branch.totalBookings,
    vip: getVipBenefits(branch.owner?.ownerTier?.subscriptionPlan),
    created_at: branch.createdAt.toISOString(),
  };
}

/** @type {import('@prisma/client').Prisma.BranchInclude} */
const BRANCH_DETAIL_INCLUDE = {
  owner: {
    select: {
      ownerTier: {
        select: { subscriptionPlan: true },
      },
    },
  },
  courts: { where: { status: 'ACTIVE' }, orderBy: { name: 'asc' } },
  branchBranding: true,
  reviews: {
    where: { isHidden: false },
    orderBy: { createdAt: 'desc' },
    take: 30,
    include: {
      customer: { select: { fullName: true } },
      booking: { select: { court: { select: { name: true } } } },
    },
  },
};

function formatBranchDetail(branch) {
  return {
    ...formatBranch(branch),
    recent_reviews: branch.reviews.map((r) => ({
      id: r.id,
      customer_name: r.customer.fullName,
      court_name: r.booking?.court?.name ?? null,
      rating: r.rating,
      comment: r.comment ?? null,
      created_at: r.createdAt.toISOString(),
    })),
  };
}

function formatCourt(court) {
  return {
    id: court.id,
    name: court.name,
    court_type: court.courtType,
    surface_type: court.surfaceType,
    has_lighting: court.hasLighting,
    status: court.status,
    lock_reason: court.lockReason ?? null,
  };
}

function formatBranding(b) {
  return {
    tagline: b.tagline ?? null,
    color: b.brandColor ?? null,
    logo_url: b.logoUrl ?? null,
    banner_url: b.bannerUrl ?? null,
    announcement: b.announcement ?? null,
    show_rating: b.showRating,
    show_booking_count: b.showBookingCount,
    website: b.website ?? null,
    facebook: b.facebook ?? null,
    instagram: b.instagram ?? null,
  };
}

export async function invalidateBranchCaches(branchId) {
  const keys = [];

  if (branchId) {
    keys.push(`branch:${branchId}`);
  }

  for await (const key of redis.scanIterator({ MATCH: 'branches:list:*', COUNT: 100 })) {
    keys.push(key);
  }
  for await (const key of redis.scanIterator({ MATCH: 'branches:map:*', COUNT: 100 })) {
    keys.push(key);
  }

  keys.push('branches:locations');

  if (keys.length > 0) {
    await redis.del(keys);
  }
}

function buildUpdateData(data) {
  const updateData = {};

  const stringFields = [
    ['name', 'name'], ['brand_name', 'brandName'], ['description', 'description'],
    ['address', 'address'], ['city', 'city'], ['district', 'district'],
    ['contact_name', 'contactName'], ['contact_phone', 'contactPhone'],
    ['contact_email', 'contactEmail'],
  ];
  for (const [src, dest] of stringFields) {
    if (data[src] !== undefined) updateData[dest] = data[src];
  }

  const numberFields = [
    ['lat', 'lat'], ['lng', 'lng'],
    ['default_price', 'defaultPrice'], ['peak_price', 'peakPrice'],
    ['off_peak_price', 'offPeakPrice'], ['slot_duration', 'slotDuration'],
  ];
  for (const [src, dest] of numberFields) {
    if (data[src] !== undefined) updateData[dest] = data[src];
  }

  const boolFields = [['has_break', 'hasBreak']];
  for (const [src, dest] of boolFields) {
    if (data[src] !== undefined) updateData[dest] = data[src];
  }

  const jsonFields = [['amenities', 'amenities'], ['peak_hours', 'peakHours']];
  for (const [src, dest] of jsonFields) {
    if (data[src] !== undefined) updateData[dest] = data[src];
  }

  if (data.images !== undefined) {
    updateData.images = Array.isArray(data.images) ? data.images.slice(0, 10) : [];
  }

  if (data.operating_days !== undefined) updateData.operatingDays = data.operating_days;

  const timeFields = [
    ['opening_hour', 'openingHour'], ['closing_hour', 'closingHour'],
    ['break_start', 'breakStart'], ['break_end', 'breakEnd'],
  ];
  for (const [src, dest] of timeFields) {
    if (data[src] !== undefined) {
      updateData[dest] = data[src] ? timeToDate(data[src]) : null;
    }
  }

  return updateData;
}

// ─── Service Methods ──────────────────────────────────────

export async function createDraft(ownerId, data) {
  const branch = await db.branch.create({
    data: {
      ownerId,
      name: data.name,
      brandName: data.brand_name ?? null,
      description: data.description ?? null,
      amenities: data.amenities ?? [],
      status: 'DRAFT',
      wizardStep: 1,
    },
  });

  return { id: branch.id, status: branch.status, wizard_step: branch.wizardStep };
}

export async function updateBranch(branchId, ownerId, data, step) {
  const branch = await db.branch.findUnique({ where: { id: branchId } });
  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError('Không có quyền chỉnh sửa cơ sở này', 403, 'FORBIDDEN');
  }

  const updateData = buildUpdateData(data);

  if (step && Number(step) > branch.wizardStep) {
    updateData.wizardStep = Number(step);
  }

  const courts = data.courts;

  const updated = await db.$transaction(async (tx) => {
    const b = await tx.branch.update({ where: { id: branchId }, data: updateData });

    if (courts !== undefined) {
      const existingCourts = await tx.court.findMany({ where: { branchId } });
      const existingIds = new Set(existingCourts.map((c) => c.id));

      const toCreate = courts.filter((c) => !c.id);
      const toUpdate = courts.filter((c) => c.id && existingIds.has(c.id));
      const incomingIds = new Set(courts.filter((c) => c.id).map((c) => c.id));
      const toDelete = existingCourts.filter((c) => !incomingIds.has(c.id));

      for (const c of toCreate) {
        await tx.court.create({
          data: {
            branchId,
            name: c.name,
            courtType: c.court_type,
            surfaceType: c.surface_type,
            hasLighting: c.has_lighting ?? false,
          },
        });
      }

      for (const c of toUpdate) {
        await tx.court.update({
          where: { id: c.id },
          data: {
            name: c.name,
            courtType: c.court_type,
            surfaceType: c.surface_type,
            hasLighting: c.has_lighting ?? false,
          },
        });
      }

      for (const c of toDelete) {
        await tx.court.delete({ where: { id: c.id } });
      }

      const courtCount = await tx.court.count({ where: { branchId } });
      await tx.branch.update({ where: { id: branchId }, data: { totalCourts: courtCount } });
    }

    return b;
  });

  await invalidateBranchCaches(branchId);

  return formatBranch(updated);
}

export async function submitBranch(branchId, ownerId) {
  const branch = await db.branch.findUnique({
    where: { id: branchId },
    include: { courts: { where: { status: 'ACTIVE' } } },
  });

  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError('Không có quyền chỉnh sửa cơ sở này', 403, 'FORBIDDEN');
  }
  if (!['DRAFT', 'REVISION_REQUESTED'].includes(branch.status)) {
    throw new AppError(
      'Chỉ có thể nộp cơ sở ở trạng thái nháp hoặc cần chỉnh sửa',
      400,
      'INVALID_STATUS',
    );
  }

  const missing = [];
  if (!branch.name) missing.push('name');
  if (!branch.address) missing.push('address');
  if (!branch.city) missing.push('city');
  if (!branch.district) missing.push('district');
  if (!branch.defaultPrice || branch.defaultPrice <= 0) missing.push('default_price');
  if (!branch.openingHour) missing.push('opening_hour');
  if (!branch.closingHour) missing.push('closing_hour');
  if (!branch.operatingDays || branch.operatingDays.length < 1) missing.push('operating_days');
  if (!branch.courts || branch.courts.length < 1) missing.push('courts');
  if (!branch.contactName) missing.push('contact_name');
  if (!branch.contactPhone) missing.push('contact_phone');
  if (!branch.contactEmail) missing.push('contact_email');

  if (missing.length > 0) {
    throw new AppError(
      `Cơ sở chưa hoàn thiện. Thiếu: ${missing.join(', ')}`,
      400,
      'INCOMPLETE_BRANCH',
    );
  }

  const admins = await db.user.findMany({
    where: { role: 'ADMIN' },
    select: { id: true },
  });

  await db.$transaction(async (tx) => {
    await tx.branch.update({
      where: { id: branchId },
      data: { status: 'PENDING' },
    });

    if (admins.length > 0) {
      await tx.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: 'BRANCH_SUBMITTED',
          title: 'Cơ sở mới chờ duyệt',
          message: `Cơ sở "${branch.name}" đang chờ được phê duyệt`,
          data: { branchId, branchName: branch.name, ownerId },
        })),
      });
    }
  });

  await invalidateBranchCaches(branchId);

  return {
    id: branchId,
    status: 'PENDING',
    message: 'Cơ sở đang chờ Admin phê duyệt',
  };
}

export async function getDraft(branchId, ownerId) {
  const branch = await db.branch.findUnique({
    where: { id: branchId },
    include: { courts: true },
  });

  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError('Không có quyền truy cập cơ sở này', 403, 'FORBIDDEN');
  }
  if (!['DRAFT', 'REVISION_REQUESTED'].includes(branch.status)) {
    throw new AppError(
      'Cơ sở này không ở trạng thái có thể chỉnh sửa theo wizard',
      400,
      'INVALID_STATUS',
    );
  }

  return formatBranch(branch);
}

export async function getOwnerBranches(ownerId) {
  const branches = await db.branch.findMany({
    where: { ownerId, status: { not: 'DELETED' } },
    orderBy: { createdAt: 'desc' },
    include: {
      owner: {
        select: {
          ownerTier: {
            select: { subscriptionPlan: true },
          },
        },
      },
    },
  });

  return branches.map(formatBranchCard);
}

export async function getBranchById(branchId, requester = null) {
  if (requester?.role === 'OWNER') {
    const ownedBranch = await db.branch.findUnique({
      where: { id: branchId },
      include: BRANCH_DETAIL_INCLUDE,
    });

    if (ownedBranch?.ownerId === requester.sub && ownedBranch.status !== 'DELETED') {
      return formatBranchDetail(ownedBranch);
    }
  }

  const cacheKey = `branch:${branchId}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const branch = await db.branch.findUnique({
    where: { id: branchId, status: 'ACTIVE' },
    include: BRANCH_DETAIL_INCLUDE,
  });

  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }

  const result = formatBranchDetail(branch);

  await redis.set(cacheKey, JSON.stringify(result), { EX: 300 });

  return result;
}

export async function searchBranches(query) {
  const { city, district, min_price, max_price, min_rating, amenities, search, sort, page, limit }
    = query;

  const queryHash = createHash('md5').update(JSON.stringify(query)).digest('hex');
  const cacheKey = `branches:list:${queryHash}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  /** @type {import('@prisma/client').Prisma.BranchWhereInput} */
  const where = { status: 'ACTIVE' };

  if (city) where.city = city;
  if (district) where.district = district;
  if (search) where.name = { contains: search, mode: 'insensitive' };
  if (min_price !== undefined || max_price !== undefined) {
    where.defaultPrice = {};
    if (min_price !== undefined) where.defaultPrice.gte = min_price;
    if (max_price !== undefined) where.defaultPrice.lte = max_price;
  }
  if (min_rating !== undefined) {
    where.avgRating = { gte: min_rating };
  }
  if (amenities) {
    const list = amenities.split(',').map((a) => a.trim()).filter(Boolean);
    if (list.length > 0) {
      where.amenities = { array_contains: list };
    }
  }

  const sortMap = {
    'avg_rating': [{ avgRating: 'asc' }],
    '-avg_rating': [{ avgRating: 'desc' }],
    'rating': [{ avgRating: 'desc' }],
    'rating_desc': [{ avgRating: 'desc' }],
    'default_price': [{ defaultPrice: 'asc' }],
    '-default_price': [{ defaultPrice: 'desc' }],
    'price_asc': [{ defaultPrice: 'asc' }],
    'price_desc': [{ defaultPrice: 'desc' }],
    'popular': [{ totalBookings: 'desc' }],
    'newest': [{ createdAt: 'desc' }],
  };
  const orderBy = sortMap[sort] ?? [{ avgRating: 'desc' }];

  const skip = (page - 1) * limit;

  /** @type {import('@prisma/client').Prisma.BranchInclude} */
  const branchInclude = {
    owner: {
      select: {
        ownerTier: {
          select: { subscriptionPlan: true },
        },
      },
    },
  };

  const [branches, total] = await Promise.all([
    db.branch.findMany({ where, orderBy, skip, take: limit, include: branchInclude }),
    db.branch.count({ where }),
  ]);

  const result = {
    data: branches.map(formatBranchCard),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };

  await redis.set(cacheKey, JSON.stringify(result), { EX: 120 });

  return result;
}

export async function getMapBranches({ lat, lng, radius = 10 }) {
  const clampedRadius = Math.min(Number(radius), 50);
  const latNum = Number(lat);
  const lngNum = Number(lng);

  const queryHash = createHash('md5')
    .update(JSON.stringify({ lat: latNum, lng: lngNum, radius: clampedRadius }))
    .digest('hex');
  const cacheKey = `branches:map:${queryHash}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  // Bounding box trước (1° ≈ 111 km), rồi lọc Haversine chính xác
  const latDelta = clampedRadius / 111;
  const cosLat = Math.cos((latNum * Math.PI) / 180);
  const lngDelta = clampedRadius / (111 * Math.max(Math.abs(cosLat), 0.01));

  const branches = await db.branch.findMany({
    where: {
      status: 'ACTIVE',
      AND: [
        { lat: { not: null } },
        { lng: { not: null } },
        { lat: { gte: latNum - latDelta, lte: latNum + latDelta } },
        { lng: { gte: lngNum - lngDelta, lte: lngNum + lngDelta } },
      ],
    },
    select: {
      id: true,
      name: true,
      lat: true,
      lng: true,
      avgRating: true,
      defaultPrice: true,
      address: true,
      images: true,
      totalCourts: true,
      totalReviews: true,
      city: true,
      district: true,
    },
    take: 800,
  });

  const result = branches
    .map((b) => ({
      b,
      km: haversineKm(latNum, lngNum, Number(b.lat), Number(b.lng)),
    }))
    .filter(({ km }) => km <= clampedRadius)
    .sort((a, b) => a.km - b.km)
    .slice(0, 200)
    .map(({ b }) => ({
      id: b.id,
      name: b.name,
      lat: Number(b.lat),
      lng: Number(b.lng),
      avg_rating: Number(b.avgRating),
      default_price: b.defaultPrice ?? null,
      address: b.address ?? null,
      images: Array.isArray(b.images) ? b.images.slice(0, 4) : [],
      total_courts: b.totalCourts ?? 0,
      total_reviews: b.totalReviews ?? 0,
      city: b.city ?? null,
      district: b.district ?? null,
    }));

  await redis.set(cacheKey, JSON.stringify(result), { EX: 120 });

  return result;
}

export async function getLocations() {
  const cacheKey = 'branches:locations';
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const rows = await db.branch.findMany({
    where: { status: 'ACTIVE', city: { not: null } },
    select: { city: true, district: true },
    distinct: ['city', 'district'],
    orderBy: [{ city: 'asc' }, { district: 'asc' }],
  });

  const cityMap = {};
  for (const row of rows) {
    if (!row.city) continue;
    if (!cityMap[row.city]) cityMap[row.city] = [];
    if (row.district) cityMap[row.city].push(row.district);
  }

  const result = Object.entries(cityMap).map(([city, districts]) => ({ city, districts }));

  await redis.set(cacheKey, JSON.stringify(result), { EX: 600 });

  return result;
}

export async function deleteBranch(branchId, ownerId) {
  const branch = await db.branch.findUnique({ where: { id: branchId } });
  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError('Không có quyền xóa cơ sở này', 403, 'FORBIDDEN');
  }

  const futureBookings = await db.booking.count({
    where: {
      branchId,
      status: { in: ['PENDING', 'CONFIRMED'] },
      date: { gte: new Date() },
    },
  });

  if (futureBookings > 0) {
    throw new AppError(
      `Cơ sở này có ${futureBookings} booking chưa hoàn thành. Không thể xóa`,
      400,
      'HAS_ACTIVE_BOOKINGS',
    );
  }

  await db.branch.update({ where: { id: branchId }, data: { status: 'DELETED' } });
  await invalidateBranchCaches(branchId);

  return { message: 'Đã xóa cơ sở thành công' };
}

export async function updateOwnerBranchStatus(branchId, ownerId, nextStatus) {
  const branch = await db.branch.findUnique({ where: { id: branchId } });
  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError('Không có quyền cập nhật cơ sở này', 403, 'FORBIDDEN');
  }

  if (!['ACTIVE', 'INACTIVE'].includes(branch.status)) {
    throw new AppError(
      'Chỉ có thể đổi trạng thái với cơ sở đang hoạt động hoặc đang tạm ngừng',
      400,
      'INVALID_STATUS',
    );
  }

  if (branch.status === nextStatus) {
    return {
      id: branch.id,
      status: branch.status,
      message: nextStatus === 'INACTIVE'
        ? 'Cơ sở đang ở trạng thái ngừng hoạt động'
        : 'Cơ sở đang ở trạng thái hoạt động',
    };
  }

  if (nextStatus === 'INACTIVE') {
    const futureBookings = await db.booking.count({
      where: {
        branchId,
        status: { in: ['PENDING', 'CONFIRMED'] },
        date: { gte: new Date() },
      },
    });

    if (futureBookings > 0) {
      throw new AppError(
        `Cơ sở còn ${futureBookings} booking sắp tới. Vui lòng xử lý booking trước khi ngừng hoạt động`,
        400,
        'HAS_ACTIVE_BOOKINGS',
      );
    }
  }

  const updated = await db.branch.update({
    where: { id: branchId },
    data: { status: nextStatus },
  });
  await invalidateBranchCaches(branchId);

  return {
    id: updated.id,
    status: updated.status,
    message: nextStatus === 'INACTIVE'
      ? 'Đã chuyển cơ sở sang ngừng hoạt động'
      : 'Đã mở lại hoạt động cho cơ sở',
  };
}

export async function geocodeSearch(query) {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', `${query}, Vietnam`);
  url.searchParams.set('format', 'json');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', '5');
  url.searchParams.set('countrycodes', 'vn');

  const res = await fetch(url.toString(), {
    headers: { 'User-Agent': 'Courtly/1.0 (contact@courtly.vn)' },
  });

  if (!res.ok) {
    throw new AppError('Không thể tìm kiếm địa chỉ. Vui lòng thử lại', 502, 'GEOCODE_FAILED');
  }

  const items = await res.json();

  return items.map((item) => {
    const addr = item.address ?? {};
    const city = addr.city ?? addr.town ?? addr.province ?? addr.state ?? null;
    const district = addr.suburb ?? addr.district ?? addr.county ?? null;
    return {
      display_name: item.display_name,
      address: [addr.road, addr.house_number].filter(Boolean).join(' ') || item.display_name,
      city,
      district,
      lat: Number(item.lat),
      lng: Number(item.lon),
    };
  });
}

export async function uploadBranchImages(branchId, ownerId, files) {
  const branch = await db.branch.findUnique({ where: { id: branchId } });
  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError('Không có quyền upload ảnh cho cơ sở này', 403, 'FORBIDDEN');
  }

  const maxImages = 10;
  const room = Math.max(0, maxImages - branch.images.length);
  if (room === 0) {
    throw new AppError('Đã đạt tối đa 10 ảnh cho cơ sở', 400, 'IMAGE_LIMIT');
  }
  if (files.length > room) {
    throw new AppError(`Chỉ thêm được tối đa ${room} ảnh nữa`, 400, 'IMAGE_LIMIT');
  }

  const uploadPromises = files.map((file) => {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `courtly/branches/${branchId}`,
          resource_type: 'image',
          quality: 'auto',
          transformation: [{ width: 1200, crop: 'limit' }],
        },
        (error, result) => (error ? reject(error) : resolve(result.secure_url)),
      );
      stream.end(file.buffer);
    });
  });

  const urls = await Promise.all(uploadPromises);
  const updatedImages = [...branch.images, ...urls];

  await db.branch.update({ where: { id: branchId }, data: { images: updatedImages } });
  await redis.del(`branch:${branchId}`);

  return { urls };
}
