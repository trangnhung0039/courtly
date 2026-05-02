import * as userService from './user.service.js';
import { AppError } from '../../lib/error.js';

export async function getProfile(req, res, next) {
  try {
    const data = await userService.getProfile(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const data = await userService.updateProfile(req.user.sub, req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const data = await userService.changePassword(req.user.sub, req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function uploadAvatar(req, res, next) {
  try {
    if (!req.file) {
      throw new AppError('Vui lòng chọn file ảnh', 400, 'INVALID_FILE');
    }
    const data = await userService.uploadAvatar(req.user.sub, req.file.buffer, req.file.mimetype);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getMyVouchers(req, res, next) {
  try {
    const data = await userService.getMyVouchers(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
