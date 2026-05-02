import { db } from '../../lib/db.js';
import { getIO } from '../../lib/socket.js';
import { AppError } from '../../lib/error.js';

/**
 * @typedef NotifyInput
 * @property {string} userId
 * @property {string} type
 * @property {string} title
 * @property {string} message
 * @property {unknown} [data]
 */

/**
 * @typedef NotificationListOptions
 * @property {number} [page]
 * @property {number} [limit]
 * @property {boolean} [unreadOnly]
 */

/**
 * Create an in-app notification and emit via Socket.io.
 * Other modules call this instead of handling notifications directly.
 * @param {NotifyInput} input
 */
export async function notify({ userId, type, title, message, data }) {
  const notification = await db.notification.create({
    data: {
      userId,
      type,
      title,
      message,
      data: data === undefined
        ? undefined
        : /** @type {import('@prisma/client').Prisma.InputJsonValue} */ (data),
    },
  });

  try {
    const io = getIO();
    io.to(`user:${userId}`).emit('notification:new', {
      id: notification.id,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      data: notification.data,
      is_read: false,
      created_at: notification.createdAt.toISOString(),
    });
  } catch {
    // Socket.io may not be initialized in tests
  }

  return notification;
}

/**
 * @param {string} userId
 * @param {NotificationListOptions} options
 */
export async function listNotifications(userId, { page = 1, limit = 20, unreadOnly = false }) {
  /** @type {{ userId: string; isRead?: boolean }} */
  const where = { userId };
  if (unreadOnly) {
    where.isRead = false;
  }

  const [items, total, unreadCount] = await Promise.all([
    db.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.notification.count({ where }),
    db.notification.count({ where: { userId, isRead: false } }),
  ]);

  const data = {
    unread_count: unreadCount,
    items: items.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      message: n.message,
      data: n.data,
      is_read: n.isRead,
      created_at: n.createdAt.toISOString(),
    })),
  };

  return {
    data,
    meta: { page, limit, total, total_pages: Math.ceil(total / limit) },
  };
}

/** @param {string} notificationId @param {string} userId */
export async function markAsRead(notificationId, userId) {
  const notification = await db.notification.findUnique({
    where: { id: notificationId },
  });

  if (!notification) {
    throw new AppError('Thông báo không tồn tại', 404, 'NOTIFICATION_NOT_FOUND');
  }

  if (notification.userId !== userId) {
    throw new AppError('Không có quyền truy cập thông báo này', 403, 'FORBIDDEN');
  }

  if (notification.isRead) {
    return;
  }

  await db.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
}

/** @param {string} userId */
export async function markAllAsRead(userId) {
  await db.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
}

/** @param {string} userId */
export async function getUnreadCount(userId) {
  return db.notification.count({
    where: { userId, isRead: false },
  });
}
