'use client';

import Link from 'next/link';

interface OnboardingStatus {
  verificationStatus: string | null;
  hasSubmittedBranch: boolean;
  bankStatus: string | null;
}

function stepTone(done: boolean) {
  return done
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
    : 'border-grey-100 bg-white text-grey-700';
}

export function isOnboardingRoute(pathname: string) {
  return (
    pathname.startsWith('/verification')
    || pathname.startsWith('/branches')
    || pathname.startsWith('/finance/bank')
    || pathname.startsWith('/account')
  );
}

export function getOnboardingStatusSummary(status: OnboardingStatus) {
  const verificationDone = status.verificationStatus === 'APPROVED';
  const branchDone = status.hasSubmittedBranch;
  const bankDone = status.bankStatus === 'PENDING' || status.bankStatus === 'VERIFIED';

  return {
    verificationDone,
    branchDone,
    bankDone,
    completed: verificationDone && branchDone && bankDone,
  };
}

export function OwnerOnboardingGate({
  status,
}: {
  status: OnboardingStatus;
}) {
  const summary = getOnboardingStatusSummary(status);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#F4F9FD_0%,#EAF3FA_45%,#FFFFFF_100%)] px-6 py-8 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.05)] md:px-8 md:py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Owner onboarding
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-grey-900">
          Hoàn tất 3 bước xác thực để mở toàn bộ chức năng
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-grey-500 md:text-base">
          Tài khoản chủ sân chỉ được dùng các chức năng quản lý mở rộng sau khi hoàn tất xác minh chủ sân, thêm cơ sở và thiết lập tài khoản ngân hàng.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <StepCard
          done={summary.verificationDone}
          title="1. Xác minh chủ sân"
          description={
            summary.verificationDone
              ? 'Hồ sơ đã được duyệt.'
              : status.verificationStatus === 'PENDING'
                ? 'Hồ sơ đang chờ admin xét duyệt.'
                : status.verificationStatus === 'REVISION_REQUESTED'
                  ? 'Admin yêu cầu bổ sung thông tin.'
                  : 'Bạn chưa hoàn tất xác minh chủ sân.'
          }
          href={status.verificationStatus ? '/verification/status' : '/verification'}
          actionLabel={
            status.verificationStatus === 'REVISION_REQUESTED'
              ? 'Bổ sung hồ sơ'
              : status.verificationStatus
                ? 'Xem trạng thái'
                : 'Bắt đầu xác minh'
          }
        />
        <StepCard
          done={summary.branchDone}
          title="2. Thêm cơ sở"
          description={
            summary.branchDone
              ? 'Đã có ít nhất một cơ sở được tạo và gửi lên hệ thống.'
              : 'Bạn cần tạo và gửi cơ sở đầu tiên để tiếp tục sử dụng các chức năng khác.'
          }
          href="/branches"
          actionLabel={summary.branchDone ? 'Quản lý cơ sở' : 'Thêm cơ sở'}
        />
        <StepCard
          done={summary.bankDone}
          title="3. Thiết lập ngân hàng"
          description={
            summary.bankDone
              ? 'Thông tin tài khoản ngân hàng đã được lưu.'
              : 'Thiết lập tài khoản ngân hàng để mở khóa tài chính và các công cụ owner.'
          }
          href="/finance/bank"
          actionLabel={summary.bankDone ? 'Xem tài khoản' : 'Thiết lập ngay'}
        />
      </div>
    </div>
  );
}

function StepCard({
  done,
  title,
  description,
  href,
  actionLabel,
}: {
  done: boolean;
  title: string;
  description: string;
  href: string;
  actionLabel: string;
}) {
  return (
    <div className={`rounded-[24px] border p-5 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.05)] ${stepTone(done)}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-base font-bold">{title}</p>
        <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold">
          {done ? 'Hoàn tất' : 'Chưa xong'}
        </span>
      </div>
      <p className="mt-3 text-sm leading-6 opacity-90">{description}</p>
      <Link
        href={href}
        className="mt-5 inline-flex h-10 items-center rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-primary-pressed"
      >
        {actionLabel}
      </Link>
    </div>
  );
}
