import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { avatarUpload } from '../../middleware/upload.js';
import { updateProfileSchema, changePasswordSchema } from './user.validation.js';
import * as ctrl from './user.controller.js';

export const userRoutes = Router();

userRoutes.use(authenticate);

userRoutes.get('/me', ctrl.getProfile);
userRoutes.get('/me/vouchers', ctrl.getMyVouchers);
userRoutes.patch('/me', validate({ body: updateProfileSchema }), ctrl.updateProfile);
userRoutes.patch('/me/password', validate({ body: changePasswordSchema }), ctrl.changePassword);
userRoutes.post('/me/avatar', avatarUpload, ctrl.uploadAvatar);
