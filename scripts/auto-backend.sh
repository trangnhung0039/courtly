#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# Auto Backend Builder — Tự động code từng module backend
# Chạy: bash scripts/auto-backend.sh
# Resume sau khi gián đoạn: chạy lại, module đã xong sẽ skip
# Reset: rm .backend-progress
# ============================================================

PROJECT_DIR="/home/eddiesngu/Desktop/Dang/Nhung"
PROGRESS_FILE="$PROJECT_DIR/.backend-progress"
LOG_DIR="$PROJECT_DIR/.backend-logs"

mkdir -p "$LOG_DIR"
touch "$PROGRESS_FILE"

# Module order — dependency-based
# Phase 1: Core modules (đã có code, cần review + viết test)
# Phase 2: Feature modules (chỉ có stub, cần code mới)
MODULES=(
  # Phase 1 — Review & Test existing modules
  "user"
  # Phase 2 — Implement from spec
  "booking"
  "payment"
  "review"
  "loyalty"
  "notification"
)

total=${#MODULES[@]}
done_count=$(wc -l < "$PROGRESS_FILE" | tr -d ' ')

echo "============================================"
echo "  Courtly Backend Auto-Builder"
echo "  Modules: $total | Done: $done_count"
echo "============================================"
echo ""

for i in "${!MODULES[@]}"; do
  module="${MODULES[$i]}"
  step=$((i + 1))

  # Skip completed modules
  if grep -qx "$module" "$PROGRESS_FILE" 2>/dev/null; then
    echo "[$step/$total] SKIP $module (done)"
    continue
  fi

  echo ""
  echo "============================================"
  echo "[$step/$total] Starting: $module"
  echo "============================================"
  echo ""

  log_file="$LOG_DIR/${module}.log"

  # Build the prompt for this module
  prompt=$(cat <<PROMPT
Bạn là backend developer cho dự án Courtly — hệ thống đặt sân cầu lông.

## Nhiệm vụ

Implement module **${module}** cho backend Express.js tại \`apps/api/\`.

## Quy trình BẮT BUỘC (theo thứ tự)

### Bước 1: Đọc spec & hiểu yêu cầu
1. Đọc \`docs/modules/${module}/spec.md\` — đây là source of truth
2. Đọc \`docs/architecture/api-conventions.md\` — format response, error codes
3. Đọc \`docs/architecture/database-schema.md\` — schema entities liên quan
4. Đọc \`apps/api/CLAUDE.md\` — conventions, module pattern
5. Đọc Prisma schema \`apps/api/prisma/schema.prisma\` — models liên quan

### Bước 2: Kiểm tra code hiện tại
1. Đọc tất cả files trong \`apps/api/src/modules/${module}/\`
2. So sánh với spec — xác định gì đã có, gì còn thiếu
3. Nếu module đã implement đầy đủ theo spec → chỉ cần viết test (bước 4)

### Bước 3: Implement theo spec
1. Tạo/sửa các files theo pattern: routes.js, controller.js, service.js, validation.js
2. Import patterns — xem modules đã hoạt động (auth, branch) để follow cùng style
3. Đảm bảo:
   - Routes đúng prefix theo spec
   - Validation dùng Zod schemas
   - Service chứa business logic, controller chỉ parse request/format response
   - Error handling đúng format: \`const err = new Error(msg); err.status = X; err.code = 'CODE'; throw err;\`
   - Middleware pipeline: authenticate → authorize → validate → handler
4. Register routes trong \`apps/api/src/app.js\` nếu chưa có

### Bước 4: Manual test
1. Khởi động server: chạy \`cd $PROJECT_DIR/apps/api && node src/app.js &\` (background)
2. Đợi server ready
3. Test TỪNG endpoint trong spec bằng curl:
   - Test happy path (đúng data) → verify response format + status code
   - Test validation (sai data) → verify error response
   - Test auth (không có token, sai role) → verify 401/403
   - Test edge cases (duplicate, not found, etc.)
4. Nếu có lỗi → fix code → test lại
5. Dừng server sau khi test xong: \`kill %1 2>/dev/null || true\`

### Bước 5: Viết unit test
1. Tạo file test tại \`apps/api/tests/${module}.test.js\`
2. Xem pattern từ \`apps/api/tests/auth.test.js\` để follow cùng style
3. Test cases BẮT BUỘC:
   - Mỗi endpoint: happy path + validation error + auth error
   - Business logic edge cases từ spec
   - Error responses đúng format
4. Dùng supertest + vitest
5. Chạy test: \`cd $PROJECT_DIR && pnpm --filter @courtly/api test\`
6. Nếu test fail → fix → chạy lại cho đến khi PASS

### Bước 6: Lint
1. Chạy \`cd $PROJECT_DIR && pnpm --filter @courtly/api lint\`
2. Fix mọi warning/error

## Quy tắc
- JavaScript ESM (\`import/export\`, extension \`.js\`)
- KHÔNG dùng TypeScript
- Giá tiền lưu INT (VNĐ)
- Error messages tiếng Việt cho user-facing, English cho system
- Không tạo file mới ngoài module pattern (routes, controller, service, validation, test)
- Không sửa code module khác
- Nếu cần sửa Prisma schema → sửa rồi chạy \`cd $PROJECT_DIR/apps/api && npx prisma db push\`

## Output cuối cùng
Khi hoàn thành, in ra:
- Danh sách files đã tạo/sửa
- Kết quả test (pass/fail count)
- Bất kỳ issue nào cần chú ý
PROMPT
  )

  # Run claude with the prompt
  if claude -p "$prompt" \
    --model sonnet \
    2>&1 | tee "$log_file"; then
    echo "$module" >> "$PROGRESS_FILE"
    echo ""
    echo "[$step/$total] DONE: $module"
  else
    echo ""
    echo "[$step/$total] FAILED: $module"
    echo "Log: $log_file"
    echo "Fix issues and re-run the script to retry."
    exit 1
  fi

  echo ""
  echo "--- Cooling down 5s before next module ---"
  sleep 5
done

echo ""
echo "============================================"
echo "  All modules completed!"
echo "============================================"
echo ""
echo "Final verification:"
echo "  cd $PROJECT_DIR && pnpm --filter @courtly/api test"
echo "  cd $PROJECT_DIR && pnpm --filter @courtly/api lint"
