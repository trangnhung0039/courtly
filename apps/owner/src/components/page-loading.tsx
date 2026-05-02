'use client';

export function PageLoading({
  title,
  subtitle,
}: {
  title?: string;
  subtitle?: string;
} = {}) {
  return (
    <div className="min-h-screen bg-grey-25 flex flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="h-10 w-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      {title ? <p className="text-sm font-semibold text-grey-900">{title}</p> : null}
      {subtitle ? <p className="text-xs text-grey-600 max-w-sm">{subtitle}</p> : null}
    </div>
  );
}
