import { db } from '../../lib/db.js';
import { AppError } from '../../lib/error.js';
import { buildOwnerSubscriptionSepayResponse } from '../payment/payment.service.js';

const FEE_PLANS = {
  STARTER: {
    key: 'STARTER',
    name: 'Starter',
    monthlyFee: 0,
    basePlatformFeePercent: 10,
    paymentFeePercent: 1.5,
    benefits: [
      'Đăng tối đa 2 chi nhánh',
      'Hiển thị cơ bản trên nền tảng',
      'Hỗ trợ qua email',
    ],
  },
  PARTNER: {
    key: 'PARTNER',
    name: 'Partner',
    monthlyFee: 499_000,
    basePlatformFeePercent: 7,
    paymentFeePercent: 1.5,
    benefits: [
      'Đăng tối đa 5 chi nhánh',
      'Ưu tiên hiển thị trong kết quả tìm kiếm',
      'Hỗ trợ qua chat',
      'Báo cáo doanh thu cơ bản',
    ],
  },
  PREMIUM: {
    key: 'PREMIUM',
    name: 'Premium',
    monthlyFee: 999_000,
    basePlatformFeePercent: 4,
    paymentFeePercent: 1.5,
    benefits: [
      'Đăng tối đa 15 chi nhánh',
      'Ưu tiên hiển thị cao trong kết quả tìm kiếm',
      'Hỗ trợ ưu tiên qua điện thoại',
      'Báo cáo doanh thu chi tiết',
      'Tạo voucher khuyến mãi',
    ],
  },
  ELITE: {
    key: 'ELITE',
    name: 'Elite',
    monthlyFee: 1_999_000,
    basePlatformFeePercent: 1.5,
    paymentFeePercent: 1.5,
    benefits: [
      'Đăng không giới hạn chi nhánh',
      'Vị trí quảng cáo nổi bật',
      'Hỗ trợ chuyên viên riêng 24/7',
      'Báo cáo doanh thu nâng cao + xuất file',
      'Tạo voucher khuyến mãi không giới hạn',
      'Tùy chỉnh branding chi nhánh',
    ],
  },
};

const SUBSCRIPTION_TIER_ORDER = ['STARTER', 'PARTNER', 'PREMIUM', 'ELITE'];

function getOwnerAvailableBalanceFromAggs(earningsAgg, withdrawalAgg, purchaseAgg) {
  return (
    (earningsAgg._sum.amount ?? 0)
    - (withdrawalAgg._sum.amount ?? 0)
    - (purchaseAgg._sum.amount ?? 0)
  );
}

async function activateOwnerPlan(tx, userId, plan) {
  const cfg = FEE_PLANS[plan];
  if (!cfg) {
    throw new AppError('Gói không hợp lệ', 400, 'INVALID_PLAN');
  }

  await tx.ownerTierRecord.upsert({
    where: { userId },
    create: {
      userId,
      tier: plan,
      subscriptionPlan: plan,
      subscriptionFee: cfg.monthlyFee,
      feePercent: cfg.basePlatformFeePercent,
    },
    update: {
      tier: plan,
      subscriptionPlan: plan,
      subscriptionFee: cfg.monthlyFee,
      feePercent: cfg.basePlatformFeePercent,
    },
  });
}

async function getWalletBalanceAggs(userId) {
  const [earningsAgg, withdrawalAgg, purchaseAgg] = await Promise.all([
    db.ownerWalletTransaction.aggregate({
      where: { ownerId: userId, type: 'BOOKING_EARNING' },
      _sum: { amount: true },
    }),
    db.ownerWalletTransaction.aggregate({
      where: { ownerId: userId, type: 'WITHDRAWAL_REQUEST' },
      _sum: { amount: true },
    }),
    db.ownerWalletTransaction.aggregate({
      where: { ownerId: userId, type: 'SUBSCRIPTION_PURCHASE' },
      _sum: { amount: true },
    }),
  ]);

  return { earningsAgg, withdrawalAgg, purchaseAgg };
}

/**
 * Build revenue report for an owner within a date range.
 *
 * Gộp booking đã thanh toán xong: payment COMPLETED, booking CONFIRMED hoặc COMPLETED.
 * (Sau IPN/SePay, booking thường là CONFIRMED và completedAt có thể null — không dùng
 * chỉ COMPLETED + completedAt vì sẽ luôn rỗng với luồng thật.)
 * Nhóm theo ngày nhận tiền: payment.paidAt (fallback createdAt).
 */
export async function getFinanceReport(userId, query) {
  const fromDate = new Date(query.from);
  const toDate = new Date(query.to);
  const rangeEnd = new Date(toDate.getTime() + 86_400_000 - 1);

  const branchWhere = { ownerId: userId };
  if (query.branch_id) {
    branchWhere.id = query.branch_id;
  }

  const branches = await db.branch.findMany({
    where: branchWhere,
    select: { id: true, name: true },
  });

  if (query.branch_id && branches.length === 0) {
    throw new AppError(
      'Chi nhánh không tồn tại hoặc không thuộc về bạn',
      404,
      'BRANCH_NOT_FOUND',
    );
  }

  const branchIds = branches.map((b) => b.id);
  if (branchIds.length === 0) {
    return buildEmptyReport();
  }

  const tierRecord = await db.ownerTierRecord.findUnique({
    where: { userId },
    select: { feePercent: true, subscriptionPlan: true },
  });

  const platformFeePercent = tierRecord
    ? Number(tierRecord.feePercent)
    : FEE_PLANS.STARTER.basePlatformFeePercent;

  const bookings = await db.booking.findMany({
    where: {
      branchId: { in: branchIds },
      OR: [
        {
          status: { in: ['CONFIRMED', 'COMPLETED'] },
          payment: { is: { status: 'COMPLETED' } },
        },
        {
          status: 'COMPLETED',
          payment: { is: null },
        },
      ],
    },
    select: {
      id: true,
      status: true,
      branchId: true,
      finalAmount: true,
      serviceFee: true,
      completedAt: true,
      payment: {
        select: { status: true, paidAt: true, createdAt: true },
      },
    },
  });

  const branchMap = new Map(branches.map((b) => [b.id, b.name]));
  const byBranch = {};
  const dailyMap = {};
  let totalRevenue = 0;
  let totalBookings = 0;

  for (const b of bookings) {
    let recognition = null;
    if (b.payment?.status === 'COMPLETED') {
      recognition = b.payment.paidAt ?? b.payment.createdAt;
    } else if (b.status === 'COMPLETED' && b.payment == null) {
      recognition = b.completedAt;
    }
    if (
      !recognition
      || recognition < fromDate
      || recognition > rangeEnd
    ) {
      continue;
    }

    totalRevenue += b.finalAmount;
    totalBookings += 1;

    const branchId = b.branchId;
    if (!byBranch[branchId]) {
      byBranch[branchId] = {
        branch_id: branchId,
        branch_name: branchMap.get(branchId),
        total_revenue: 0,
        total_bookings: 0,
      };
    }
    byBranch[branchId].total_revenue += b.finalAmount;
    byBranch[branchId].total_bookings += 1;

    const day = recognition.toISOString().split('T')[0];
    if (!dailyMap[day]) {
      dailyMap[day] = { date: day, revenue: 0, bookings: 0 };
    }
    dailyMap[day].revenue += b.finalAmount;
    dailyMap[day].bookings += 1;
  }

  const platformFee = Math.round(
    totalRevenue * platformFeePercent / 100,
  );
  const paymentFee = Math.round(
    totalRevenue * 1.5 / 100,
  );
  const netRevenue = totalRevenue - platformFee - paymentFee;

  const daily = Object.values(dailyMap).sort(
    (a, b) => a.date.localeCompare(b.date),
  );

  return {
    summary: {
      total_revenue: totalRevenue,
      total_bookings: totalBookings,
      platform_fee: platformFee,
      platform_fee_percent: platformFeePercent,
      payment_fee: paymentFee,
      payment_fee_percent: 1.5,
      net_revenue: netRevenue,
    },
    by_branch: Object.values(byBranch),
    daily,
  };
}

function buildEmptyReport() {
  return {
    summary: {
      total_revenue: 0,
      total_bookings: 0,
      platform_fee: 0,
      platform_fee_percent: 0,
      payment_fee: 0,
      payment_fee_percent: 1.5,
      net_revenue: 0,
    },
    by_branch: [],
    daily: [],
  };
}

function formatWithdrawal(withdrawal) {
  return {
    id: withdrawal.id,
    amount: withdrawal.amount,
    status: withdrawal.status,
    note: withdrawal.note,
    admin_note: withdrawal.adminNote,
    created_at: withdrawal.createdAt.toISOString(),
    reviewed_at: withdrawal.reviewedAt?.toISOString() ?? null,
    bank_account: {
      id: withdrawal.bankAccount.id,
      bank_name: withdrawal.bankAccount.bankName,
      account_number: withdrawal.bankAccount.accountNumber,
      account_holder: withdrawal.bankAccount.accountHolder,
    },
  };
}

export async function getWallet(userId) {
  const { earningsAgg, withdrawalAgg, purchaseAgg } = await getWalletBalanceAggs(userId);

  const availableBalance = getOwnerAvailableBalanceFromAggs(
    earningsAgg,
    withdrawalAgg,
    purchaseAgg,
  );

  const pendingWithdrawal = await db.ownerWithdrawal.aggregate({
    where: { ownerId: userId, status: 'PENDING' },
    _sum: { amount: true },
  });

  const recentTransactions = await db.ownerWalletTransaction.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: 'desc' },
    take: 10,
    include: {
      booking: {
        include: {
          branch: { select: { name: true } },
          court: { select: { name: true } },
        },
      },
      withdrawal: {
        select: {
          id: true,
          status: true,
        },
      },
    },
  });

  return {
    available_balance: availableBalance,
    pending_withdrawal: pendingWithdrawal._sum.amount ?? 0,
    total_earned: earningsAgg._sum.amount ?? 0,
    total_withdrawn_or_locked:
      (withdrawalAgg._sum.amount ?? 0) + (purchaseAgg._sum.amount ?? 0),
    transactions: recentTransactions.map((tx) => ({
      id: tx.id,
      type: tx.type,
      amount: tx.amount,
      note: tx.note,
      created_at: tx.createdAt.toISOString(),
      booking: tx.booking
        ? {
            id: tx.booking.id,
            branch_name: tx.booking.branch.name,
            court_name: tx.booking.court.name,
          }
        : null,
      withdrawal: tx.withdrawal
        ? {
            id: tx.withdrawal.id,
            status: tx.withdrawal.status,
          }
        : null,
    })),
  };
}

export async function listWithdrawals(userId) {
  const withdrawals = await db.ownerWithdrawal.findMany({
    where: { ownerId: userId },
    include: {
      bankAccount: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  return {
    withdrawals: withdrawals.map(formatWithdrawal),
  };
}

export async function createWithdrawalRequest(userId, body) {
  const bankAccount = await db.bankAccount.findFirst({
    where: { ownerId: userId },
    orderBy: { createdAt: 'desc' },
  });

  if (!bankAccount) {
    throw new AppError(
      'Vui lòng cấu hình tài khoản ngân hàng trước khi rút tiền',
      400,
      'BANK_ACCOUNT_REQUIRED',
    );
  }

  const { earningsAgg, withdrawalAgg, purchaseAgg } = await getWalletBalanceAggs(userId);

  const availableBalance = getOwnerAvailableBalanceFromAggs(
    earningsAgg,
    withdrawalAgg,
    purchaseAgg,
  );

  if (body.amount > availableBalance) {
    throw new AppError(
      'Số dư khả dụng không đủ để tạo yêu cầu rút tiền',
      400,
      'INSUFFICIENT_BALANCE',
    );
  }

  const withdrawal = await db.$transaction(async (tx) => {
    const created = await tx.ownerWithdrawal.create({
      data: {
        ownerId: userId,
        bankAccountId: bankAccount.id,
        amount: body.amount,
        note: body.note ?? null,
      },
      include: {
        bankAccount: true,
      },
    });

    await tx.ownerWalletTransaction.create({
      data: {
        ownerId: userId,
        type: 'WITHDRAWAL_REQUEST',
        amount: body.amount,
        withdrawalId: created.id,
        note: body.note ?? 'Yêu cầu rút tiền',
      },
    });

    await tx.notification.create({
      data: {
        userId,
        type: 'withdrawal_requested',
        title: 'Đã gửi yêu cầu rút tiền',
        message: `Yêu cầu rút ${body.amount.toLocaleString('vi-VN')}đ đang chờ Admin duyệt.`,
        data: { withdrawal_id: created.id, amount: body.amount },
      },
    });

    return created;
  });

  return formatWithdrawal(withdrawal);
}

/**
 * Return all fee plans and the owner's current plan.
 */
export async function getFeePlans(userId) {
  const tierRecord = await db.ownerTierRecord.findUnique({
    where: { userId },
    select: { subscriptionPlan: true, feePercent: true },
  });

  const currentPlan = tierRecord?.subscriptionPlan ?? 'STARTER';

  const { earningsAgg, withdrawalAgg, purchaseAgg } = await getWalletBalanceAggs(userId);

  return {
    current_plan: currentPlan,
    current_tier: tierRecord?.subscriptionPlan ?? 'STARTER',
    current_fee_percent: tierRecord
      ? Number(tierRecord.feePercent)
      : FEE_PLANS.STARTER.basePlatformFeePercent,
    wallet: {
      available_balance: getOwnerAvailableBalanceFromAggs(
        earningsAgg,
        withdrawalAgg,
        purchaseAgg,
      ),
    },
    plans: Object.values(FEE_PLANS),
  };
}

/**
 * Nâng cấp gói: tạo/cập nhật payment chờ SePay, trả form checkout (POST) như luồng khách đặt sân.
 */
export async function upgradePlan(userId, { plan, method }) {
  const tierRecord = await db.ownerTierRecord.findUnique({
    where: { userId },
    select: { subscriptionPlan: true },
  });

  const currentPlan = tierRecord?.subscriptionPlan ?? 'STARTER';
  if (plan === currentPlan) {
    throw new AppError(
      'Bạn đã đang sử dụng gói này',
      400,
      'SAME_PLAN',
    );
  }

  const targetPlan = FEE_PLANS[plan];
  if (!targetPlan) {
    throw new AppError('Gói không hợp lệ', 400, 'INVALID_PLAN');
  }

  const curIdx = SUBSCRIPTION_TIER_ORDER.indexOf(currentPlan);
  const tgtIdx = SUBSCRIPTION_TIER_ORDER.indexOf(plan);
  if (tgtIdx === -1 || curIdx === -1 || tgtIdx <= curIdx) {
    throw new AppError(
      'Chỉ có thể nâng cấp lên gói cao hơn gói hiện tại',
      400,
      'INVALID_UPGRADE',
    );
  }

  if (targetPlan.monthlyFee < 1) {
    throw new AppError('Gói này không cần thanh toán', 400, 'INVALID_PLAN');
  }

  const paymentRow = await db.$transaction(async (tx) => {
    let row = await tx.payment.findFirst({
      where: {
        ownerSubscriptionUserId: userId,
        status: 'PENDING',
        bookingId: null,
      },
    });

    if (row) {
      row = await tx.payment.update({
        where: { id: row.id },
        data: {
          ownerSubscriptionPlan: plan,
          amount: targetPlan.monthlyFee,
          method,
        },
      });
    } else {
      row = await tx.payment.create({
        data: {
          ownerSubscriptionUserId: userId,
          ownerSubscriptionPlan: plan,
          method,
          amount: targetPlan.monthlyFee,
          status: 'PENDING',
        },
      });
    }

    if (!row.checkoutInvoiceNumber) {
      const inv = `COURTLY-${row.id}`;
      row = await tx.payment.update({
        where: { id: row.id },
        data: { checkoutInvoiceNumber: inv },
      });
    }

    return row;
  });

  return buildOwnerSubscriptionSepayResponse(paymentRow, {
    ownerUserId: userId,
    planKey: plan,
    method: paymentRow.method,
  });
}

export async function upgradePlanWithWallet(userId, { plan }) {
  const tierRecord = await db.ownerTierRecord.findUnique({
    where: { userId },
    select: { subscriptionPlan: true },
  });

  const currentPlan = tierRecord?.subscriptionPlan ?? 'STARTER';
  if (plan === currentPlan) {
    throw new AppError(
      'Bạn đã đang sử dụng gói này',
      400,
      'SAME_PLAN',
    );
  }

  const targetPlan = FEE_PLANS[plan];
  if (!targetPlan) {
    throw new AppError('Gói không hợp lệ', 400, 'INVALID_PLAN');
  }

  const curIdx = SUBSCRIPTION_TIER_ORDER.indexOf(currentPlan);
  const tgtIdx = SUBSCRIPTION_TIER_ORDER.indexOf(plan);
  if (tgtIdx === -1 || curIdx === -1 || tgtIdx <= curIdx) {
    throw new AppError(
      'Chỉ có thể nâng cấp lên gói cao hơn gói hiện tại',
      400,
      'INVALID_UPGRADE',
    );
  }

  if (targetPlan.monthlyFee < 1) {
    throw new AppError('Gói này không cần thanh toán', 400, 'INVALID_PLAN');
  }

  const { earningsAgg, withdrawalAgg, purchaseAgg } = await getWalletBalanceAggs(userId);
  const availableBalance = getOwnerAvailableBalanceFromAggs(
    earningsAgg,
    withdrawalAgg,
    purchaseAgg,
  );

  if (targetPlan.monthlyFee > availableBalance) {
    throw new AppError(
      'Số dư khả dụng không đủ để nâng cấp gói',
      400,
      'INSUFFICIENT_BALANCE',
    );
  }

  await db.$transaction(async (tx) => {
    await tx.ownerWalletTransaction.create({
      data: {
        ownerId: userId,
        type: 'SUBSCRIPTION_PURCHASE',
        amount: targetPlan.monthlyFee,
        note: `Mua gói ${targetPlan.name} bằng số dư`,
      },
    });

    await activateOwnerPlan(tx, userId, plan);

    await tx.notification.create({
      data: {
        userId,
        type: 'subscription_activated',
        title: 'Nâng cấp gói thành công',
        message: `Gói ${targetPlan.name} đã được kích hoạt bằng số dư khả dụng.`,
        data: {
          plan,
          paid_with: 'wallet',
          amount: targetPlan.monthlyFee,
        },
      },
    });
  });

  return {
    plan,
    amount: targetPlan.monthlyFee,
    paid_with: 'wallet',
    message: `Đã nâng cấp lên gói ${targetPlan.name}`,
  };
}

/**
 * Return fee payment history for the owner.
 */
export async function getFeeHistory(userId, query) {
  void query;
  const history = await db.ownerWalletTransaction.findMany({
    where: {
      ownerId: userId,
      type: 'SUBSCRIPTION_PURCHASE',
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  return {
    history: history.map((item) => ({
      id: item.id,
      amount: item.amount,
      note: item.note,
      created_at: item.createdAt.toISOString(),
      paid_with: 'wallet',
    })),
    total: history.length,
  };
}

/**
 * Pure calculation — no DB access.
 * Computes fees and net for a given revenue estimate + plan.
 */
export function calculateFees(body) {
  const plan = FEE_PLANS[body.plan];
  if (!plan) {
    throw new AppError(
      'Gói không hợp lệ',
      400,
      'INVALID_PLAN',
    );
  }

  const { estimated_revenue } = body;
  const monthlyFee = plan.monthlyFee;
  const platformFee = Math.round(
    estimated_revenue * plan.basePlatformFeePercent / 100,
  );
  const paymentFee = Math.round(
    estimated_revenue * plan.paymentFeePercent / 100,
  );
  const net = estimated_revenue - monthlyFee - platformFee - paymentFee;
  const profitMargin = estimated_revenue > 0
    ? Math.round(net / estimated_revenue * 10000) / 100
    : 0;

  return {
    plan: body.plan,
    estimated_revenue,
    monthly_fee: monthlyFee,
    platform_fee: platformFee,
    platform_fee_percent: plan.basePlatformFeePercent,
    payment_fee: paymentFee,
    payment_fee_percent: plan.paymentFeePercent,
    net_revenue: net,
    profit_margin: profitMargin,
  };
}
