import crypto from 'node:crypto';
import { redis } from './redis.js';
import { resend } from './resend.js';
import { AppError } from './error.js';
import { env } from '../config/env.js';
import { renderOtpEmail } from '@courtly/email';

const OTP_TTL = 300;
const OTP_MAX_ATTEMPTS = 3;
const OTP_COOLDOWN = 60;

export async function generateOtp(email) {
  const otp = String(crypto.randomInt(100000, 999999));
  await redis.set(`otp:${email}`, otp, { EX: OTP_TTL });
  await redis.del(`otp_attempts:${email}`);
  return otp;
}

export async function verifyOtp(email, otp) {
  const cooldown = await redis.get(`otp_cooldown:${email}`);
  if (cooldown) {
    throw new AppError('Đã nhập sai 3 lần. Vui lòng yêu cầu OTP mới sau 60 giây', 429, 'OTP_LOCKED');
  }

  const storedOtp = await redis.get(`otp:${email}`);
  if (!storedOtp) {
    throw new AppError('Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại', 400, 'OTP_EXPIRED');
  }

  const attempts = await redis.incr(`otp_attempts:${email}`);
  await redis.expire(`otp_attempts:${email}`, OTP_TTL);

  if (attempts >= OTP_MAX_ATTEMPTS) {
    await redis.set(`otp_cooldown:${email}`, '1', { EX: OTP_COOLDOWN });
    await redis.del(`otp:${email}`);
    await redis.del(`otp_attempts:${email}`);
    throw new AppError('Đã nhập sai 3 lần. Vui lòng yêu cầu OTP mới sau 60 giây', 429, 'OTP_LOCKED');
  }

  if (storedOtp !== otp) {
    const remaining = OTP_MAX_ATTEMPTS - attempts;
    throw new AppError(`Mã OTP không đúng. Bạn còn ${remaining} lần thử`, 400, 'OTP_INVALID');
  }

  await redis.del(`otp:${email}`);
  await redis.del(`otp_attempts:${email}`);
}

export async function sendOtpEmail(email, name, otp) {
  const html = await renderOtpEmail({ otp, name });
  await resend.emails.send({
    from: env.RESEND_FROM_EMAIL,
    to: email,
    subject: 'Mã xác thực Courtly',
    html,
  });
}
