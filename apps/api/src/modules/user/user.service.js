import bcrypt from 'bcrypt';
import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { cloudinary } from '../../lib/cloudinary.js';
import { savePasswordHistory, checkPasswordHistory } from '../../lib/password-history.js';
import { AppError } from '../../lib/error.js';

function formatProfile(user) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.fullName,
    phone: user.phone,
    avatar_url: user.avatarUrl,
    role: user.role,
    status: user.status,
    date_of_birth: user.dateOfBirth?.toISOString().split('T')[0] ?? null,
    created_at: user.createdAt.toISOString(),
  };
}

export async function getProfile(userId) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError('Không tìm thấy tài khoản', 404, 'NOT_FOUND');
  }
  return formatProfile(user);
}

export async function updateProfile(userId, { full_name, phone, date_of_birth }) {
  const data = {};
  if (full_name !== undefined) data.fullName = full_name;
  if (phone !== undefined) data.phone = phone;
  if (date_of_birth !== undefined) data.dateOfBirth = new Date(date_of_birth);

  const user = await db.user.update({ where: { id: userId }, data });

  return {
    id: user.id,
    full_name: user.fullName,
    phone: user.phone,
    date_of_birth: user.dateOfBirth?.toISOString().split('T')[0] ?? null,
    updated_at: user.updatedAt.toISOString(),
  };
}

export async function changePassword(userId, { current_password, new_password }) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError('Không tìm thấy tài khoản', 404, 'NOT_FOUND');
  }

  if (!user.passwordHash) {
    throw new AppError('Tài khoản đăng ký bằng Google không có mật khẩu để đổi', 400, 'OAUTH_ONLY_ACCOUNT');
  }

  const valid = await bcrypt.compare(current_password, user.passwordHash);
  if (!valid) {
    throw new AppError('Mật khẩu hiện tại không đúng', 400, 'WRONG_PASSWORD');
  }

  await checkPasswordHistory(userId, new_password);

  const passwordHash = await bcrypt.hash(new_password, 12);
  await db.user.update({ where: { id: userId }, data: { passwordHash } });
  await savePasswordHistory(userId, passwordHash);

  const keys = [];
  for await (const key of redis.scanIterator({ MATCH: `refresh_token:${userId}:*`, COUNT: 100 })) {
    keys.push(key);
  }
  if (keys.length > 0) {
    await redis.del(keys);
  }

  return { message: 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại' };
}

export async function uploadAvatar(userId, fileBuffer, mimetype) {
  const ext = mimetype === 'image/png' ? 'png' : 'jpg';
  const publicId = `courtly/avatars/${userId}`;

  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        public_id: publicId,
        format: ext,
        overwrite: true,
        transformation: [{ width: 200, height: 200, crop: 'fill', gravity: 'face' }],
      },
      (error, res) => (error ? reject(error) : resolve(res)),
    );
    stream.end(fileBuffer);
  });

  await db.user.update({
    where: { id: userId },
    data: { avatarUrl: result.secure_url },
  });

  return { avatar_url: result.secure_url };
}

export async function getMyVouchers(userId) {
  const customerTier = await db.customerTierRecord.findUnique({
    where: { userId },
  });
  const now = new Date();

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Lấy tất cả voucher đang ACTIVE và trong thời hạn
  const vouchers = await db.voucher.findMany({
    where: {
      status: 'ACTIVE',
      startDate: { lte: now },
      endDate: { gte: today },
    },
    include: {
      branch: {
        select: {
          id: true,
          name: true,
        },
      },
      creator: {
        select: {
          role: true,
          fullName: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Lấy tên của các chi nhánh trong applicableBranchIds
  const branchIds = [...new Set(vouchers.flatMap(v => v.applicableBranchIds || []))];
  const branchNamesMap = new Map();
  if (branchIds.length > 0) {
    const branches = await db.branch.findMany({
      where: { id: { in: branchIds } },
      select: { id: true, name: true }
    });
    branches.forEach(b => branchNamesMap.set(b.id, b.name));
  }

  const results = [];
  for (const voucher of vouchers) {
    // 1. Check giới hạn tổng số lượng
    if (voucher.maxUses && voucher.currentUses >= voucher.maxUses) continue;

    // 2. Check hạng khách hàng
    if (
      voucher.targetTiers.length > 0 &&
      customerTier &&
      !voucher.targetTiers.includes(customerTier.tier)
    ) {
      continue;
    }

    // 3. Check số lần user này đã dùng
    const userUsageCount = await db.voucherUsage.count({
      where: {
        voucherId: voucher.id,
        userId,
      },
    });

    if (userUsageCount >= voucher.usesPerUser) continue;

    const applicableBranches = (voucher.applicableBranchIds || []).map(id => ({
      id,
      name: branchNamesMap.get(id) || 'Cơ sở không xác định'
    }));

    results.push({
      id: voucher.id,
      code: voucher.code,
      name: voucher.name,
      description: voucher.description,
      type: voucher.type,
      value: voucher.value,
      min_order_amount: voucher.minOrderAmount,
      max_discount: voucher.maxDiscount,
      start_date: voucher.startDate.toISOString(),
      end_date: voucher.endDate.toISOString(),
      branch: voucher.branch,
      applicable_branches: applicableBranches,
      creator_role: voucher.creator.role,
      creator_name: voucher.creator.fullName,
      uses_left: voucher.usesPerUser - userUsageCount,
    });
  }

  return results;
}
