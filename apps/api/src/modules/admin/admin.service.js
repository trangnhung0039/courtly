import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { resend } from '../../lib/resend.js';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/error.js';
import { notify } from '../notification/notification.service.js';
import {
  renderVerificationApprovedEmail,
  renderVerificationRejectedEmail,
  renderVerificationRevisionEmail,
} from '@courtly/email';

function formatAdminWithdrawal(withdrawal) {
  return {
    id: withdrawal.id,
    amount: withdrawal.amount,
    status: withdrawal.status,
    note: withdrawal.note,
    admin_note: withdrawal.adminNote,
    created_at: withdrawal.createdAt.toISOString(),
    reviewed_at: withdrawal.reviewedAt?.toISOString() ?? null,
    owner: {
      id: withdrawal.owner.id,
      full_name: withdrawal.owner.fullName,
      email: withdrawal.owner.email,
      phone: withdrawal.owner.phone,
    },
    bank_account: {
      id: withdrawal.bankAccount.id,
      bank_name: withdrawal.bankAccount.bankName,
      account_number: withdrawal.bankAccount.accountNumber,
      account_holder: withdrawal.bankAccount.accountHolder,
      status: withdrawal.bankAccount.status,
    },
  };
}

export async function getDashboard() {
  const [owners, branches, bankAccounts] = await Promise.all([
    db.ownerVerification.count({ where: { status: 'PENDING' } }),
    db.branch.count({ where: { status: 'PENDING' } }),
    db.bankAccount.count({ where: { status: 'PENDING' } }),
  ]);

  return {
    pending_approvals: {
      owners,
      branches,
      bank_accounts: bankAccounts,
    },
  };
}

/**
 * @param {{
 *   page?: number;
 *   limit?: number;
 *   status?: import('@prisma/client').VerificationStatus;
 *   search?: string;
 * }} query
 */
export async function listOwnerVerifications({ page = 1, limit = 20, status, search }) {
  /** @type {import('@prisma/client').Prisma.OwnerVerificationWhereInput} */
  const where = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { ownerName: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
    ];
  }

  const [items, total] = /** @type {[Array<import('@prisma/client').OwnerVerification & {
    owner: { id: string; avatarUrl: string | null };
  }>, number]} */ (await Promise.all([
    db.ownerVerification.findMany({
      where,
      include: { owner: { select: { id: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.ownerVerification.count({ where }),
  ]));

  const data = items.map((v) => ({
    id: v.id,
    owner_name: v.ownerName,
    phone: v.phone,
    email: v.email,
    status: v.status,
    created_at: v.createdAt.toISOString(),
    avatar_url: v.owner.avatarUrl,
  }));

  return {
    data,
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

export async function getOwnerVerification(id) {
  const v = /** @type {import('@prisma/client').OwnerVerification & {
    owner: { id: string; email: string; avatarUrl: string | null; createdAt: Date };
  } | null} */ (await db.ownerVerification.findUnique({
    where: { id },
    include: { owner: { select: { id: true, email: true, avatarUrl: true, createdAt: true } } },
  }));
  if (!v) {
    throw new AppError('Hồ sơ xác minh không tồn tại', 404, 'VERIFICATION_NOT_FOUND');
  }

  return {
    id: v.id,
    owner_name: v.ownerName,
    phone: v.phone,
    email: v.email,
    id_type: v.idType,
    id_card_number: v.idCardNumber,
    id_card_issued_date: v.idCardIssuedDate.toISOString().split('T')[0],
    id_card_issued_place: v.idCardIssuedPlace,
    id_card_front_url: v.idCardFrontUrl,
    id_card_back_url: v.idCardBackUrl,
    court_photo_overview: v.courtPhotoOverview,
    court_photo_signage: v.courtPhotoSignage,
    court_photo_playing: v.courtPhotoPlaying,
    court_photo_exterior: v.courtPhotoExterior,
    branch_name: v.branchName,
    address: v.address,
    district: v.district,
    city: v.city,
    google_maps_link: v.googleMapsLink,
    agreed_terms: v.agreedTerms,
    agreed_accuracy: v.agreedAccuracy,
    status: v.status,
    admin_note: v.adminNote,
    created_at: v.createdAt.toISOString(),
    reviewed_at: v.reviewedAt?.toISOString() ?? null,
    avatar_url: v.owner.avatarUrl,
    user_email: v.owner.email,
    user_created_at: v.owner.createdAt.toISOString(),
  };
}

export async function reviewOwnerVerification(verificationId, adminId, { action, note }) {
  const STATUS_MAP = {
    APPROVE: 'APPROVED',
    REJECT: 'REJECTED',
    REQUEST_REVISION: 'REVISION_REQUESTED',
  };

  const result = await db.$transaction(async (tx) => {
    // Optimistic locking: only update if status is PENDING
    const { count } = await tx.ownerVerification.updateMany({
      where: { id: verificationId, status: 'PENDING' },
      data: {
        status: STATUS_MAP[action],
        adminNote: note ?? null,
        reviewedBy: adminId,
        reviewedAt: new Date(),
      },
    });

    if (count === 0) {
      const existing = await tx.ownerVerification.findUnique({ where: { id: verificationId } });
      if (!existing) {
        throw new AppError('Hồ sơ xác minh không tồn tại', 404, 'VERIFICATION_NOT_FOUND');
      }
      throw new AppError('Hồ sơ này đã được xử lý', 409, 'ALREADY_REVIEWED');
    }

    const verification = await tx.ownerVerification.findUnique({
      where: { id: verificationId },
    });

    if (action === 'APPROVE') {
      await tx.user.update({ where: { id: verification.ownerId }, data: { status: 'ACTIVE' } });
    } else if (action === 'REQUEST_REVISION') {
      await tx.user.update({
        where: { id: verification.ownerId },
        data: { status: 'PENDING_VERIFICATION' },
      });
    }

    return verification;
  });

  // Send email outside transaction (fire-and-forget)
  sendReviewEmail(action, result.ownerName, result.email, note).catch((err) => {
    console.error('Failed to send review email:', err);
  });

  await notify({
    userId: result.ownerId,
    type: 'APPROVAL_RESULT',
    title: action === 'APPROVE'
      ? 'Hồ sơ được phê duyệt'
      : 'Kết quả xét duyệt hồ sơ',
    message: action === 'APPROVE'
      ? 'Hồ sơ xác minh chủ sân đã được phê duyệt. Bạn có thể bắt đầu đăng cơ sở.'
      : `Hồ sơ xác minh: ${action === 'REJECT' ? 'bị từ chối' : 'cần chỉnh sửa'}. ${note || ''}`,
    data: { action, verificationId },
  });

  return {
    id: result.id,
    status: result.status,
    reviewed_at: result.reviewedAt.toISOString(),
  };
}

async function sendReviewEmail(action, ownerName, email, note) {
  const templates = {
    APPROVE: {
      render: () => renderVerificationApprovedEmail({ name: ownerName, ownerUrl: env.OWNER_URL }),
      subject: 'Hồ sơ xác minh đã được duyệt — Courtly',
    },
    REJECT: {
      render: () => renderVerificationRejectedEmail({ name: ownerName, adminNote: note }),
      subject: 'Hồ sơ xác minh không được chấp nhận — Courtly',
    },
    REQUEST_REVISION: {
      render: () =>
        renderVerificationRevisionEmail({ name: ownerName, adminNote: note, ownerUrl: env.OWNER_URL }),
      subject: 'Hồ sơ xác minh cần bổ sung — Courtly',
    },
  };

  const tmpl = templates[action];
  const html = await tmpl.render();
  await resend.emails.send({
    from: env.RESEND_FROM_EMAIL,
    to: email,
    subject: tmpl.subject,
    html,
  });
}

// ─── Branch Approval ────────────────────────────────────

/**
 * @param {{
 *   page?: number;
 *   limit?: number;
 *   status?: import('@prisma/client').BranchStatus;
 *   search?: string;
 * }} query
 */
export async function listBranches({ page = 1, limit = 20, status, search }) {
  /** @type {import('@prisma/client').Prisma.BranchWhereInput} */
  const where = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { address: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = /** @type {[Array<import('@prisma/client').Branch & {
    owner: { id: string; fullName: string; email: string; avatarUrl: string | null };
    _count: { courts: number };
  }>, number]} */ (await Promise.all([
    db.branch.findMany({
      where,
      include: {
        owner: { select: { id: true, fullName: true, email: true, avatarUrl: true } },
        _count: { select: { courts: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.branch.count({ where }),
  ]));

  const data = items.map((b) => ({
    id: b.id,
    name: b.name,
    address: b.address,
    city: b.city,
    district: b.district,
    status: b.status,
    courts_count: b._count.courts,
    owner_name: b.owner.fullName,
    owner_email: b.owner.email,
    created_at: b.createdAt.toISOString(),
  }));

  return {
    data,
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

export async function getBranch(id) {
  const b = await db.branch.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, fullName: true, email: true, phone: true, avatarUrl: true } },
      courts: {
        select: { id: true, name: true, courtType: true, surfaceType: true, hasLighting: true, status: true },
      },
    },
  });
  if (!b) {
    throw new AppError('Chi nhánh không tồn tại', 404, 'BRANCH_NOT_FOUND');
  }

  const formatTime = (dt) => (dt ? dt.toISOString().substring(11, 16) : null);

  return {
    id: b.id,
    name: b.name,
    brand_name: b.brandName,
    address: b.address,
    city: b.city,
    district: b.district,
    lat: b.lat ? Number(b.lat) : null,
    lng: b.lng ? Number(b.lng) : null,
    description: b.description,
    amenities: b.amenities,
    images: b.images,
    opening_hour: formatTime(b.openingHour),
    closing_hour: formatTime(b.closingHour),
    slot_duration: b.slotDuration,
    operating_days: b.operatingDays,
    default_price: b.defaultPrice,
    peak_price: b.peakPrice,
    off_peak_price: b.offPeakPrice,
    contact_name: b.contactName,
    contact_phone: b.contactPhone,
    contact_email: b.contactEmail,
    status: b.status,
    admin_note: b.adminNote,
    created_at: b.createdAt.toISOString(),
    reviewed_at: b.reviewedAt?.toISOString() ?? null,
    owner: {
      id: b.owner.id,
      full_name: b.owner.fullName,
      email: b.owner.email,
      phone: b.owner.phone,
      avatar_url: b.owner.avatarUrl,
    },
    courts: b.courts.map((c) => ({
      id: c.id,
      name: c.name,
      court_type: c.courtType,
      surface_type: c.surfaceType,
      has_lighting: c.hasLighting,
      status: c.status,
    })),
  };
}

export async function reviewBranch(branchId, adminId, { action, note }) {
  const STATUS_MAP = {
    APPROVE: 'ACTIVE',
    REJECT: 'REJECTED',
    REQUEST_REVISION: 'REVISION_REQUESTED',
  };

  const result = await db.$transaction(async (tx) => {
    const { count } = await tx.branch.updateMany({
      where: { id: branchId, status: 'PENDING' },
      data: {
        status: STATUS_MAP[action],
        adminNote: note ?? null,
        reviewedBy: adminId,
        reviewedAt: new Date(),
      },
    });

    if (count === 0) {
      const existing = await tx.branch.findUnique({ where: { id: branchId } });
      if (!existing) {
        throw new AppError('Chi nhánh không tồn tại', 404, 'BRANCH_NOT_FOUND');
      }
      throw new AppError('Chi nhánh này đã được xử lý', 409, 'ALREADY_REVIEWED');
    }

    return tx.branch.findUnique({
      where: { id: branchId },
      include: { owner: { select: { email: true, fullName: true } } },
    });
  });

  if (result.ownerId) {
    await notify({
      userId: result.ownerId,
      type: 'APPROVAL_RESULT',
      title: action === 'APPROVE'
        ? 'Cơ sở được duyệt'
        : 'Kết quả duyệt cơ sở',
      message: action === 'APPROVE'
        ? 'Cơ sở đã được phê duyệt và hiển thị cho khách hàng.'
        : `Cơ sở: ${action === 'REJECT' ? 'bị từ chối' : 'cần chỉnh sửa'}. ${note || ''}`,
      data: { action, branchId },
    });
  }

  return {
    id: result.id,
    status: result.status,
    reviewed_at: result.reviewedAt.toISOString(),
  };
}

// ─── Bank Account Verification ──────────────────────────

/**
 * @param {{
 *   page?: number;
 *   limit?: number;
 *   status?: import('@prisma/client').BankAccountStatus;
 *   search?: string;
 * }} query
 */
export async function listBankAccounts({ page = 1, limit = 20, status, search }) {
  /** @type {import('@prisma/client').Prisma.BankAccountWhereInput} */
  const where = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { accountHolder: { contains: search, mode: 'insensitive' } },
      { bankName: { contains: search, mode: 'insensitive' } },
      { accountNumber: { contains: search } },
    ];
  }

  const [items, total] = /** @type {[Array<import('@prisma/client').BankAccount & {
    owner: { id: string; fullName: string; email: string; avatarUrl: string | null };
  }>, number]} */ (await Promise.all([
    db.bankAccount.findMany({
      where,
      include: {
        owner: { select: { id: true, fullName: true, email: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.bankAccount.count({ where }),
  ]));

  const data = items.map((ba) => ({
    id: ba.id,
    bank_name: ba.bankName,
    account_number: ba.accountNumber,
    account_holder: ba.accountHolder,
    status: ba.status,
    owner_name: ba.owner.fullName,
    owner_email: ba.owner.email,
    created_at: ba.createdAt.toISOString(),
  }));

  return {
    data,
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

export async function getBankAccount(id) {
  const ba = /** @type {import('@prisma/client').BankAccount & {
    owner: { id: string; fullName: string; email: string; phone: string | null; avatarUrl: string | null };
  } | null} */ (await db.bankAccount.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, fullName: true, email: true, phone: true, avatarUrl: true } },
    },
  }));
  if (!ba) {
    throw new AppError('Tài khoản ngân hàng không tồn tại', 404, 'BANK_ACCOUNT_NOT_FOUND');
  }

  return {
    id: ba.id,
    bank_name: ba.bankName,
    account_number: ba.accountNumber,
    account_holder: ba.accountHolder,
    status: ba.status,
    admin_note: ba.adminNote,
    created_at: ba.createdAt.toISOString(),
    verified_at: ba.verifiedAt?.toISOString() ?? null,
    owner: {
      id: ba.owner.id,
      full_name: ba.owner.fullName,
      email: ba.owner.email,
      phone: ba.owner.phone,
      avatar_url: ba.owner.avatarUrl,
    },
  };
}

export async function reviewBankAccount(bankAccountId, adminId, { action, note }) {
  const STATUS_MAP = {
    APPROVE: 'VERIFIED',
    REJECT: 'REJECTED',
  };

  if (!STATUS_MAP[action]) {
    throw new AppError('Hành động không hợp lệ cho tài khoản ngân hàng', 400, 'INVALID_ACTION');
  }

  const result = await db.$transaction(async (tx) => {
    const { count } = await tx.bankAccount.updateMany({
      where: { id: bankAccountId, status: 'PENDING' },
      data: {
        status: STATUS_MAP[action],
        adminNote: note ?? null,
        reviewedBy: adminId,
        verifiedAt: action === 'APPROVE' ? new Date() : null,
      },
    });

    if (count === 0) {
      const existing = await tx.bankAccount.findUnique({ where: { id: bankAccountId } });
      if (!existing) {
        throw new AppError('Tài khoản ngân hàng không tồn tại', 404, 'BANK_ACCOUNT_NOT_FOUND');
      }
      throw new AppError('Tài khoản này đã được xử lý', 409, 'ALREADY_REVIEWED');
    }

    return tx.bankAccount.findUnique({ where: { id: bankAccountId } });
  });

  await notify({
    userId: result.ownerId,
    type: 'APPROVAL_RESULT',
    title: action === 'APPROVE'
      ? 'Tài khoản ngân hàng đã xác minh'
      : 'Kết quả xác minh TK ngân hàng',
    message: action === 'APPROVE'
      ? 'Tài khoản ngân hàng đã được xác minh thành công.'
      : `Tài khoản ngân hàng bị từ chối. ${note || ''}`,
    data: { action, bankAccountId },
  });

  return {
    id: result.id,
    status: result.status,
    verified_at: result.verifiedAt?.toISOString() ?? null,
  };
}

export async function listOwnerWithdrawals({
  page = 1,
  limit = 20,
  status,
  search,
}) {
  /** @type {import('@prisma/client').Prisma.OwnerWithdrawalWhereInput} */
  const where = {};
  if (status) where.status = status;
  if (search?.trim()) {
    where.OR = [
      { owner: { is: { fullName: { contains: search.trim(), mode: 'insensitive' } } } },
      { owner: { is: { email: { contains: search.trim(), mode: 'insensitive' } } } },
      { bankAccount: { is: { bankName: { contains: search.trim(), mode: 'insensitive' } } } },
      { bankAccount: { is: { accountNumber: { contains: search.trim() } } } },
    ];
  }

  const [items, total] = await Promise.all([
    db.ownerWithdrawal.findMany({
      where,
      include: {
        owner: { select: { id: true, fullName: true, email: true, phone: true } },
        bankAccount: true,
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.ownerWithdrawal.count({ where }),
  ]);

  return {
    data: items.map(formatAdminWithdrawal),
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

export async function getOwnerWithdrawal(id) {
  const withdrawal = await db.ownerWithdrawal.findUnique({
    where: { id },
    include: {
      owner: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          ownerTier: {
            select: {
              tier: true,
              subscriptionPlan: true,
              feePercent: true,
            },
          },
        },
      },
      reviewer: {
        select: { id: true, fullName: true, email: true },
      },
      bankAccount: true,
    },
  });

  if (!withdrawal) {
    throw new AppError('Yêu cầu rút tiền không tồn tại', 404, 'WITHDRAWAL_NOT_FOUND');
  }

  const formatted = formatAdminWithdrawal(withdrawal);
  return {
    ...formatted,
    reviewer: withdrawal.reviewer
      ? {
          id: withdrawal.reviewer.id,
          full_name: withdrawal.reviewer.fullName,
          email: withdrawal.reviewer.email,
        }
      : null,
    owner: {
      ...formatted.owner,
      tier: withdrawal.owner.ownerTier?.tier ?? 'STARTER',
      subscription_plan: withdrawal.owner.ownerTier?.subscriptionPlan ?? 'STARTER',
      fee_percent: Number(withdrawal.owner.ownerTier?.feePercent ?? 0),
    },
  };
}

export async function reviewOwnerWithdrawal(withdrawalId, adminId, { action, note }) {
  const STATUS_MAP = {
    APPROVE: 'APPROVED',
    REJECT: 'REJECTED',
  };

  const nextStatus = STATUS_MAP[action];
  if (!nextStatus) {
    throw new AppError('Hành động không hợp lệ cho yêu cầu rút tiền', 400, 'INVALID_ACTION');
  }

  const result = await db.$transaction(async (tx) => {
    const withdrawal = await tx.ownerWithdrawal.findUnique({
      where: { id: withdrawalId },
    });

    if (!withdrawal) {
      throw new AppError('Yêu cầu rút tiền không tồn tại', 404, 'WITHDRAWAL_NOT_FOUND');
    }

    if (withdrawal.status !== 'PENDING') {
      throw new AppError('Yêu cầu rút tiền này đã được xử lý', 409, 'ALREADY_REVIEWED');
    }

    const updated = await tx.ownerWithdrawal.update({
      where: { id: withdrawalId },
      data: {
        status: nextStatus,
        adminNote: note ?? null,
        reviewedBy: adminId,
        reviewedAt: new Date(),
      },
      include: {
        owner: { select: { id: true, fullName: true, email: true, phone: true } },
        bankAccount: true,
      },
    });

    if (action === 'REJECT') {
      await tx.ownerWalletTransaction.updateMany({
        where: {
          ownerId: updated.ownerId,
          withdrawalId: updated.id,
          type: 'WITHDRAWAL_REQUEST',
        },
        data: {
          type: 'WITHDRAWAL_REJECT',
          note: note ?? 'Yêu cầu rút tiền bị từ chối',
        },
      });
    }

    return updated;
  });

  await notify({
    userId: result.owner.id,
    type: 'APPROVAL_RESULT',
    title: action === 'APPROVE'
      ? 'Yêu cầu rút tiền đã được duyệt'
      : 'Yêu cầu rút tiền bị từ chối',
    message: action === 'APPROVE'
      ? `Yêu cầu rút ${result.amount.toLocaleString('vi-VN')}đ đã được duyệt.`
      : `Yêu cầu rút ${result.amount.toLocaleString('vi-VN')}đ đã bị từ chối. ${note || ''}`,
    data: {
      action,
      withdrawalId: result.id,
      amount: result.amount,
    },
  });

  return {
    id: result.id,
    status: result.status,
    reviewed_at: result.reviewedAt?.toISOString() ?? null,
  };
}

/**
 * @param {{
 *   role: import('@prisma/client').UserRole;
 *   page?: number;
 *   limit?: number;
 *   search?: string;
 *   status?: import('@prisma/client').UserStatus;
 * }} query
 */
export async function listUsers({ role, page = 1, limit = 20, search, status }) {
  /** @type {import('@prisma/client').Prisma.UserWhereInput} */
  const where = { role };
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
    ];
  }

  const include = /** @type {any} */ (role === 'OWNER'
    ? {
        ownerTier: {
          select: {
            tier: true,
            subscriptionPlan: true,
          },
        },
        branches: {
          where: { status: { not: 'DELETED' } },
          select: {
            id: true,
            totalCourts: true,
          },
        },
      }
    : {
        customerTier: {
          select: {
            tier: true,
            reputationScore: true,
            totalPoints: true,
          },
        },
      });

  const [items, total] = /** @type {[any[], number]} */ (await Promise.all([
    db.user.findMany({
      where,
      include,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.user.count({ where }),
  ]));

  const data = items.map((u) => {
    const base = {
      id: u.id,
      full_name: u.fullName,
      email: u.email,
      phone: u.phone,
      avatar_url: u.avatarUrl,
      status: u.status,
      created_at: u.createdAt.toISOString(),
    };

    if (role === 'OWNER') {
      return {
        ...base,
        tier: u.ownerTier?.tier ?? 'STARTER',
        subscription_plan: u.ownerTier?.subscriptionPlan ?? 'STARTER',
        branch_count: u.branches?.length ?? 0,
        court_count: (u.branches ?? []).reduce(
          (sum, branch) => sum + (branch.totalCourts ?? 0),
          0,
        ),
      };
    }

    return {
      ...base,
      tier: u.customerTier?.tier ?? 'BRONZE',
      reputation_score: u.customerTier?.reputationScore ?? 100,
      total_points: u.customerTier?.totalPoints ?? 0,
    };
  });

  return {
    data,
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

export async function getUser(id, expectedRole) {
  const user = /** @type {any} */ (await db.user.findUnique({
    where: { id },
    include: {
      ownerTier: expectedRole === 'OWNER'
        ? {
            select: {
              tier: true,
              monthlyBookings: true,
              avgRating: true,
              fillRate: true,
              cancellationRate: true,
              feePercent: true,
              subscriptionPlan: true,
            },
          }
        : false,
      customerTier: expectedRole === 'CUSTOMER'
        ? {
            select: {
              tier: true,
              totalPoints: true,
              activePoints: true,
              reputationScore: true,
              onTimeRate: true,
              cancellationRate: true,
              totalCompleted: true,
              totalReviews: true,
            },
          }
        : false,
    },
  }));
  if (!user || user.role !== expectedRole) {
    throw new AppError('Người dùng không tồn tại', 404, 'USER_NOT_FOUND');
  }

  /** @type {any} */
  const result = {
    id: user.id,
    full_name: user.fullName,
    email: user.email,
    phone: user.phone,
    avatar_url: user.avatarUrl,
    status: user.status,
    role: user.role,
    lock_reason: user.lockReason ?? null,
    created_at: user.createdAt.toISOString(),
  };

  if (expectedRole === 'OWNER') {
    const [verification, branches, reviews, withdrawals, bankAccount] = await Promise.all([
      db.ownerVerification.findUnique({
        where: { ownerId: id },
      }),
      db.branch.findMany({
        where: { ownerId: id, status: { not: 'DELETED' } },
        include: {
          courts: {
            orderBy: { name: 'asc' },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      db.review.findMany({
        where: { branch: { ownerId: id } },
        include: {
          branch: { select: { id: true, name: true } },
          customer: { select: { id: true, fullName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      db.ownerWithdrawal.findMany({
        where: { ownerId: id },
        include: {
          owner: { select: { id: true, fullName: true, email: true, phone: true } },
          bankAccount: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      db.bankAccount.findFirst({
        where: { ownerId: id },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    if (verification) {
      result.verification = {
        id: verification.id,
        status: verification.status,
        created_at: verification.createdAt.toISOString(),
        reviewed_at: verification.reviewedAt?.toISOString() ?? null,
      };
    }

    result.tier = user.ownerTier?.tier ?? 'STARTER';
    result.subscription_plan = user.ownerTier?.subscriptionPlan ?? 'STARTER';
    result.owner_stats = {
      monthly_bookings: user.ownerTier?.monthlyBookings ?? 0,
      avg_rating: Number(user.ownerTier?.avgRating ?? 0),
      fill_rate: Number(user.ownerTier?.fillRate ?? 0),
      cancellation_rate: Number(user.ownerTier?.cancellationRate ?? 0),
      fee_percent: Number(user.ownerTier?.feePercent ?? 0),
      branch_count: branches.length,
      court_count: branches.reduce((sum, branch) => sum + branch.courts.length, 0),
    };
    result.bank_account = bankAccount
      ? {
          id: bankAccount.id,
          bank_name: bankAccount.bankName,
          account_number: bankAccount.accountNumber,
          account_holder: bankAccount.accountHolder,
          status: bankAccount.status,
        }
      : null;
    result.branches = branches.map((branch) => ({
      id: branch.id,
      name: branch.name,
      status: branch.status,
      address: branch.address ?? null,
      city: branch.city ?? null,
      district: branch.district ?? null,
      total_courts: branch.totalCourts,
      total_bookings: branch.totalBookings,
      avg_rating: Number(branch.avgRating),
      created_at: branch.createdAt.toISOString(),
      courts: branch.courts.map((court) => ({
        id: court.id,
        name: court.name,
        court_type: court.courtType,
        surface_type: court.surfaceType,
        status: court.status,
        lock_reason: court.lockReason ?? null,
      })),
    }));
    result.reviews = reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment ?? null,
      is_hidden: review.isHidden,
      created_at: review.createdAt.toISOString(),
      branch: {
        id: review.branch.id,
        name: review.branch.name,
      },
      customer: {
        id: review.customer.id,
        full_name: review.customer.fullName,
        email: review.customer.email,
      },
    }));
    result.withdrawals = withdrawals.map(formatAdminWithdrawal);
  }

  if (expectedRole === 'CUSTOMER') {
    result.tier = user.customerTier?.tier ?? 'BRONZE';
    result.customer_stats = {
      total_points: user.customerTier?.totalPoints ?? 0,
      active_points: user.customerTier?.activePoints ?? 0,
      reputation_score: user.customerTier?.reputationScore ?? 100,
      on_time_rate: Number(user.customerTier?.onTimeRate ?? 100),
      cancellation_rate: Number(user.customerTier?.cancellationRate ?? 0),
      total_completed: user.customerTier?.totalCompleted ?? 0,
      total_reviews: user.customerTier?.totalReviews ?? 0,
    };
  }

  return result;
}

export async function lockUser(id, expectedRole, { action, reason }) {
  const user = await db.user.findUnique({ where: { id } });
  if (!user || user.role !== expectedRole) {
    throw new AppError('Người dùng không tồn tại', 404, 'USER_NOT_FOUND');
  }

  const status = action === 'lock' ? 'LOCKED' : 'ACTIVE';
  /** @type {import('@prisma/client').Prisma.UserUpdateInput} */
  const updateData = { status };
  if (status === 'LOCKED') {
    updateData.lockReason = reason ?? null;
  } else {
    updateData.lockReason = null;
  }

  await db.user.update({ where: { id }, data: updateData });

  if (status === 'LOCKED') {
    const keys = [];
    for await (const key of redis.scanIterator({ MATCH: `refresh_token:${id}:*`, COUNT: 100 })) {
      keys.push(key);
    }
    if (keys.length > 0) {
      await redis.del(keys);
    }

    await notify({
      userId: id,
      type: 'ACCOUNT_LOCKED',
      title: 'Tài khoản bị khóa',
      message: `Tài khoản của bạn đã bị khóa. Lý do: ${reason}`,
      data: { reason },
    });
  }

  return { id, status };
}
