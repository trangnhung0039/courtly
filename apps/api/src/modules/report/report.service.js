import { db } from '../../lib/db.js';
import { AppError } from '../../lib/error.js';
import { notify } from '../notification/notification.service.js';

const MAX_REPORTS_PER_DAY = 3;

export async function createReport(customerId, body) {
  const branch = await db.branch.findUnique({
    where: { id: body.branch_id },
  });

  if (!branch || branch.status !== 'ACTIVE') {
    throw new AppError(
      'Chi nhanh khong ton tai hoac khong hoat dong',
      404,
      'BRANCH_NOT_FOUND',
    );
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const todayCount = await db.report.count({
    where: {
      customerId,
      createdAt: { gte: startOfDay, lte: endOfDay },
    },
  });

  if (todayCount >= MAX_REPORTS_PER_DAY) {
    throw new AppError(
      'Ban da bao cao qua 3 lan trong ngay. Vui long thu lai ngay mai.',
      429,
      'REPORT_LIMIT',
    );
  }

  const report = await db.report.create({
    data: {
      branchId: body.branch_id,
      customerId,
      reason: body.reason,
      description: body.description,
      status: 'PENDING',
    },
  });

  const admins = await db.user.findMany({
    where: { role: 'ADMIN', status: 'ACTIVE' },
    select: { id: true },
  });

  for (const admin of admins) {
    notify({
      userId: admin.id,
      type: 'REPORT_NEW',
      title: 'Bao cao moi',
      message: `Khach hang da bao cao chi nhanh "${branch.name}" — ${body.reason}`,
      data: { report_id: report.id, branch_id: body.branch_id },
    });
  }

  return { id: report.id, status: report.status };
}
