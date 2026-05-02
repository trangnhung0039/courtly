import { Router } from 'express';
import { authLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/authenticate.js';
import {
  registerSchema, loginSchema, forgotPasswordSchema,
  verifyOtpSchema, resetPasswordSchema, resendOtpSchema, googleOAuthSchema,
} from '@courtly/shared/validation';
import * as ctrl from './auth.controller.js';

export const authRoutes = Router();

authRoutes.post('/register', authLimiter, validate({ body: registerSchema }), ctrl.register);
authRoutes.post('/verify-email', authLimiter, validate({ body: verifyOtpSchema }), ctrl.verifyEmail);
authRoutes.post('/resend-otp', authLimiter, validate({ body: resendOtpSchema }), ctrl.resendOtp);
authRoutes.post('/login', authLimiter, validate({ body: loginSchema }), ctrl.login);
authRoutes.post('/oauth/google', authLimiter, validate({ body: googleOAuthSchema }), ctrl.googleOAuth);
authRoutes.post('/forgot-password', authLimiter, validate({ body: forgotPasswordSchema }), ctrl.forgotPassword);
authRoutes.post('/reset-password', authLimiter, validate({ body: resetPasswordSchema }), ctrl.resetPassword);
authRoutes.post('/refresh', ctrl.refresh);
authRoutes.post('/logout', authenticate, ctrl.logout);
