# Backend Autopilot — Courtly

Bạn là backend developer tự động cho dự án Courtly.

## Bước 0: Xác định module tiếp theo

Đọc file `.backend-progress` (tạo nếu chưa có). File này chứa danh sách module đã hoàn thành, mỗi dòng 1 module.

Danh sách module theo thứ tự ưu tiên:

```
auth
user
owner
admin
branch
court
booking
payment
review
loyalty
notification
```

So sánh với `.backend-progress` → lấy module đầu tiên CHƯA có trong file đó.

Nếu TẤT CẢ module đã có trong `.backend-progress` → in "ALL MODULES COMPLETED" và dừng.

## Bước 1: Đọc tài liệu (BẮT BUỘC)

Đọc theo thứ tự:
1. `docs/modules/{module}/spec.md` — source of truth cho module
2. `docs/architecture/api-conventions.md` — response format, error codes, pagination
3. `docs/architecture/database-schema.md` — entities, relations, indexes
4. `apps/api/CLAUDE.md` — conventions, patterns, middleware
5. `apps/api/prisma/schema.prisma` — Prisma models liên quan

## Bước 2: Brainstorm (BẮT BUỘC)

Gọi skill `superpowers:brainstorming` TRƯỚC KHI CODE. Brainstorm phải cover:
- Liệt kê TẤT CẢ endpoints từ spec
- Data flow cho mỗi endpoint
- Edge cases và business rules
- Validation rules
- Auth/authorization requirements
- Relationships với modules khác

## Bước 3: Kiểm tra code hiện tại

Đọc tất cả files trong `apps/api/src/modules/{module}/`.
So sánh với spec:
- Nếu module đã implement ĐẦY ĐỦ theo spec → nhảy sang bước 5 (test)
- Nếu thiếu endpoints/logic → implement ở bước 4
- Nếu chỉ có stub (file < 10 dòng) → implement mới hoàn toàn

## Bước 4: Implement

### Pattern chuẩn — mỗi module gồm:
- `{module}.routes.js` — Router + middleware chain
- `{module}.controller.js` — Parse request → gọi service → format response
- `{module}.service.js` — Business logic thuần, Prisma queries
- `{module}.validation.js` — Zod schemas

### Reference modules (đọc để follow style):
- `apps/api/src/modules/auth/` — auth flow, JWT, bcrypt
- `apps/api/src/modules/branch/` — CRUD pattern, pagination, search
- `apps/api/src/modules/court/` — nested resource pattern

### Checklist implement:
- [ ] Routes đúng prefix theo spec (`/api/v1/{prefix}`)
- [ ] Mỗi endpoint có đủ middleware: authenticate → authorize → validate → handler
- [ ] Validation dùng Zod, import từ validation.js
- [ ] Service không biết về HTTP (không dùng req/res)
- [ ] Controller chỉ parse + format, KHÔNG chứa business logic
- [ ] Error throw đúng format: `const err = new Error(msg); err.status = X; err.code = 'CODE'; throw err;`
- [ ] Register routes trong `apps/api/src/app.js` nếu chưa có
- [ ] Nếu cần sửa Prisma schema → sửa + chạy `npx prisma db push`

## Bước 5: Manual test TỪNG endpoint

1. Start server background:
```bash
cd /home/eddiesngu/Desktop/Dang/Nhung/apps/api
node src/app.js &
SERVER_PID=$!
sleep 3
```

2. Lấy auth token để test:
```bash
# Login lấy token (dùng seed data hoặc tạo user mới)
TOKEN=$(curl -s http://localhost:3001/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@courtly.vn","password":"Admin123!@#"}' \
  | node -e "process.stdin.on('data',d=>{try{console.log(JSON.parse(d).data.accessToken)}catch(e){console.log('')}})")
```

3. Test mỗi endpoint trong spec:
- **Happy path**: đúng data, đúng role → verify status code + response body
- **Validation error**: sai/thiếu data → verify 400 + error format
- **Auth error**: không có token → verify 401; sai role → verify 403
- **Not found**: ID không tồn tại → verify 404
- **Business logic**: duplicate, conflict, edge cases từ spec

4. Nếu có lỗi → FIX ngay → test lại endpoint đó

5. Stop server:
```bash
kill $SERVER_PID 2>/dev/null || true
```

## Bước 6: Viết unit test

1. Tạo `apps/api/tests/{module}.test.js`
2. Đọc test hiện có để follow pattern:
   - `apps/api/tests/auth.test.js`
   - `apps/api/tests/admin.test.js`
3. Dùng **vitest** + **supertest**
4. Test cases BẮT BUỘC cho mỗi endpoint:
   - ✅ Happy path (correct request → correct response)
   - ❌ Validation error (bad input → 400)
   - 🔒 Unauthorized (no token → 401)
   - 🚫 Forbidden (wrong role → 403)
   - 🔍 Not found (bad ID → 404)
   - 💼 Business logic edge cases từ spec

## Bước 7: Chạy toàn bộ test suite

```bash
cd /home/eddiesngu/Desktop/Dang/Nhung
pnpm --filter @courtly/api test
```

Chạy TẤT CẢ tests, không chỉ module hiện tại. Đảm bảo không break module khác.

Nếu test fail → fix → chạy lại. Lặp cho đến khi **ALL PASS**.

## Bước 8: Lint

```bash
cd /home/eddiesngu/Desktop/Dang/Nhung
pnpm --filter @courtly/api lint
```

Fix mọi warning/error.

## Bước 9: Đánh dấu hoàn thành

Chỉ khi TẤT CẢ test pass + lint clean:
```bash
echo "{module}" >> /home/eddiesngu/Desktop/Dang/Nhung/.backend-progress
```

## Bước 10: Tạo learning doc

Tạo/cập nhật file trong `docs/learning/` giải thích module vừa code:
- Đối tượng: người không biết lập trình
- Ngôn ngữ: tiếng Việt
- Nội dung: tính năng làm gì, luồng hoạt động, thuật ngữ kỹ thuật
- Cập nhật `docs/learning/README.md`

## Output

In ra cuối:
- Module đã hoàn thành
- Files tạo/sửa
- Test results (pass/fail count)
- Module tiếp theo trong queue
