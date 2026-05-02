import bcrypt from 'bcrypt';
import { db } from './db.js';
import { AppError } from './error.js';

const PASSWORD_HISTORY_LIMIT = 3;

export async function savePasswordHistory(userId, passwordHash) {
  await db.passwordHistory.create({ data: { userId, passwordHash } });

  const records = await db.passwordHistory.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  if (records.length > PASSWORD_HISTORY_LIMIT) {
    const toDelete = records.slice(PASSWORD_HISTORY_LIMIT).map((r) => r.id);
    await db.passwordHistory.deleteMany({ where: { id: { in: toDelete } } });
  }
}

export async function checkPasswordHistory(userId, newPassword) {
  const records = await db.passwordHistory.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: PASSWORD_HISTORY_LIMIT,
  });

  for (const record of records) {
    const match = await bcrypt.compare(newPassword, record.passwordHash);
    if (match) {
      throw new AppError('Mật khẩu mới không được trùng 3 mật khẩu gần nhất', 400, 'PASSWORD_REUSED');
    }
  }
}
