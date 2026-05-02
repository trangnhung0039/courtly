import { db } from '../../lib/db.js';
import { AppError } from '../../lib/error.js';
import { env } from '../../config/env.js';
import { generateOtp, sendOtpEmail } from '../../lib/otp.js';

function formatVerification(v) {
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
  };
}

export async function submitVerification(userId, body) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError('Không tìm thấy tài khoản', 404, 'NOT_FOUND');
  }
  if (!user.emailVerified && env.NODE_ENV === 'production') {
    throw new AppError('Vui lòng xác minh email trước', 403, 'EMAIL_NOT_VERIFIED');
  }
  if (user.status !== 'PENDING_VERIFICATION') {
    throw new AppError(
      'Tài khoản không ở trạng thái cần xác minh',
      403,
      'NOT_PENDING_VERIFICATION',
    );
  }

  const existing = await db.ownerVerification.findUnique({
    where: { ownerId: userId },
  });
  if (existing) {
    throw new AppError('Bạn đã nộp hồ sơ xác minh rồi', 409, 'ALREADY_SUBMITTED');
  }

  const verification = await db.ownerVerification.create({
    data: {
      ownerId: userId,
      ownerName: body.owner_name,
      phone: body.phone,
      email: body.email,
      idType: body.id_type,
      idCardNumber: body.id_card_number,
      idCardIssuedDate: new Date(body.id_card_issued_date),
      idCardIssuedPlace: body.id_card_issued_place,
      idCardFrontUrl: body.id_card_front_url,
      idCardBackUrl: body.id_card_back_url,
      courtPhotoOverview: body.court_photo_overview,
      courtPhotoSignage: body.court_photo_signage,
      courtPhotoPlaying: body.court_photo_playing,
      courtPhotoExterior: body.court_photo_exterior,
      branchName: body.branch_name,
      address: body.address,
      district: body.district,
      city: body.city,
      googleMapsLink: body.google_maps_link,
      agreedTerms: body.agreed_terms,
      agreedAccuracy: body.agreed_accuracy,
    },
  });

  return { id: verification.id, status: verification.status, created_at: verification.createdAt.toISOString() };
}

export async function getVerification(userId) {
  const verification = await db.ownerVerification.findUnique({
    where: { ownerId: userId },
  });
  if (!verification) {
    throw new AppError('Chưa có hồ sơ xác minh', 404, 'VERIFICATION_NOT_FOUND');
  }
  return formatVerification(verification);
}

export async function updateVerification(userId, body) {
  const verification = await db.ownerVerification.findUnique({
    where: { ownerId: userId },
  });
  if (!verification) {
    throw new AppError('Chưa có hồ sơ xác minh', 404, 'VERIFICATION_NOT_FOUND');
  }
  if (verification.status !== 'REVISION_REQUESTED') {
    throw new AppError(
      'Chỉ có thể chỉnh sửa hồ sơ khi được yêu cầu bổ sung',
      403,
      'REVISION_ONLY',
    );
  }

  const updated = await db.ownerVerification.update({
    where: { ownerId: userId },
    data: {
      ownerName: body.owner_name,
      phone: body.phone,
      email: body.email,
      idType: body.id_type,
      idCardNumber: body.id_card_number,
      idCardIssuedDate: new Date(body.id_card_issued_date),
      idCardIssuedPlace: body.id_card_issued_place,
      idCardFrontUrl: body.id_card_front_url,
      idCardBackUrl: body.id_card_back_url,
      courtPhotoOverview: body.court_photo_overview,
      courtPhotoSignage: body.court_photo_signage,
      courtPhotoPlaying: body.court_photo_playing,
      courtPhotoExterior: body.court_photo_exterior,
      branchName: body.branch_name,
      address: body.address,
      district: body.district,
      city: body.city,
      googleMapsLink: body.google_maps_link,
      agreedTerms: body.agreed_terms,
      agreedAccuracy: body.agreed_accuracy,
      status: 'PENDING',
      adminNote: null,
    },
  });

  return { id: updated.id, status: updated.status, created_at: updated.createdAt.toISOString() };
}

function formatBankAccount(b) {
  return {
    id: b.id,
    bank_name: b.bankName,
    account_number: b.accountNumber,
    account_holder: b.accountHolder,
    status: b.status,
    admin_note: b.adminNote,
    created_at: b.createdAt.toISOString(),
    verified_at: b.verifiedAt?.toISOString() ?? null,
  };
}

export async function getBankAccount(userId) {
  const account = await db.bankAccount.findFirst({
    where: { ownerId: userId },
    orderBy: { createdAt: 'desc' },
  });
  if (!account) {
    throw new AppError(
      'Chưa có tài khoản ngân hàng',
      404,
      'BANK_ACCOUNT_NOT_FOUND',
    );
  }
  return formatBankAccount(account);
}

export async function getVerificationStatus(userId) {
  const v = await db.ownerVerification.findUnique({
    where: { ownerId: userId },
    select: {
      status: true,
      adminNote: true,
      createdAt: true,
      reviewedAt: true,
    },
  });
  if (!v) return { status: null };
  return {
    status: v.status,
    admin_note: v.adminNote,
    created_at: v.createdAt.toISOString(),
    reviewed_at: v.reviewedAt?.toISOString() ?? null,
  };
}

export async function verifyPhone(userId, { phone }) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError('Không tìm thấy tài khoản', 404, 'NOT_FOUND');
  }
  const otp = await generateOtp(`phone:${phone}`);
  await sendOtpEmail(user.email, user.fullName, otp);
  return { message: 'Mã OTP đã được gửi đến email' };
}

export async function upsertBankAccount(userId, body) {
  const existing = await db.bankAccount.findFirst({
    where: {
      ownerId: userId,
      status: { in: ['PENDING', 'VERIFIED'] },
    },
  });

  if (existing) {
    throw new AppError(
      'Bạn đã có tài khoản ngân hàng đang chờ duyệt hoặc đã xác minh',
      409,
      'BANK_ACCOUNT_EXISTS',
    );
  }

  const account = await db.bankAccount.create({
    data: {
      ownerId: userId,
      bankName: body.bank_name,
      accountNumber: body.account_number,
      accountHolder: body.account_holder,
    },
  });

  return formatBankAccount(account);
}
