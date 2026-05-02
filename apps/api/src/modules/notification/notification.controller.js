import * as notificationService from './notification.service.js';

export async function listNotifications(req, res, next) {
  try {
    const { page, limit, unread_only } = req.query;
    const result = await notificationService.listNotifications(req.user.sub, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      unreadOnly: unread_only === 'true',
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function markAsRead(req, res, next) {
  try {
    await notificationService.markAsRead(req.params.id, req.user.sub);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function markAllAsRead(req, res, next) {
  try {
    await notificationService.markAllAsRead(req.user.sub);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function getUnreadCount(req, res, next) {
  try {
    const count = await notificationService.getUnreadCount(req.user.sub);
    res.json({ data: { unread_count: count } });
  } catch (err) {
    next(err);
  }
}
