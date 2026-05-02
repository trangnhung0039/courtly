# @courtly/shared — Shared Package

## Overview

Constants, Zod schemas, và validation rules dùng chung giữa backend (`apps/api`) và 3 frontend apps. Không chứa runtime logic hay side effects.

## Exports

```javascript
import { USER_ROLES, BOOKING_STATUS } from '@courtly/shared/constants';
import { emailSchema, phoneSchema } from '@courtly/shared/schemas';
import { registerSchema, loginSchema } from '@courtly/shared/validation';

// hoặc import tất cả
import { USER_ROLES, emailSchema, registerSchema } from '@courtly/shared';
```

## Structure

```
src/
├── constants/          ← Enums & constants
│   ├── user-roles.js   ← USER_ROLES: CUSTOMER, OWNER, ADMIN
│   ├── booking-status.js ← BOOKING_STATUS, BOOKING_TYPE, PAYMENT_METHOD, PAYMENT_STATUS
│   ├── tiers.js        ← CUSTOMER_TIER, OWNER_TIER, BRANCH_STATUS, VERIFICATION_STATUS
│   └── index.js
├── schemas/            ← Zod base schemas (building blocks)
│   ├── user.js         ← emailSchema, passwordSchema, phoneSchema
│   ├── booking.js      ← bookingTypeSchema, timeSchema, dateSchema
│   ├── branch.js       ← branchNameSchema, addressSchema, amenitiesSchema
│   ├── payment.js      ← paymentMethodSchema, voucherCodeSchema
│   └── index.js
├── validation/         ← Composed Zod schemas cho endpoints
│   ├── auth.js         ← registerSchema, loginSchema, forgotPasswordSchema, verifyOtpSchema, resetPasswordSchema
│   ├── booking.js      ← createBookingSchema, createPaymentSchema
│   └── index.js
└── index.js            ← Re-exports tất cả
```

## Conventions

- JavaScript ESM (`import/export`)
- Dependency duy nhất: `zod`
- Không import từ backend hay frontend — package này phải hoàn toàn độc lập
- Constants dùng frozen objects (không enum vì JS không có native enum)
- Schema names: `{entity}Schema` (VD: `emailSchema`, `registerSchema`)
- Constant names: `UPPER_SNAKE_CASE` (VD: `USER_ROLES`, `BOOKING_STATUS`)
- Khi thêm field mới vào API: thêm schema ở đây trước, rồi dùng ở cả backend validation lẫn frontend form

## Khi nào thêm vào đây vs trong module

- **Thêm vào shared**: constants/enums dùng ở ≥2 nơi, validation schemas dùng ở cả frontend form lẫn backend endpoint
- **Để trong module**: validation logic chỉ dùng ở backend (VD: check database uniqueness), business rules cụ thể
