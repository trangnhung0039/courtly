'use client';

import Link from 'next/link';
import { CaretLeft } from '@phosphor-icons/react'

type AccountBackLinkProps = {
  href?: string;
  'aria-label'?: string;
};

export function AccountBackLink({
  href = '/account',
  'aria-label': ariaLabel = 'Quay lại hồ sơ',
}: AccountBackLinkProps) {
  return (
    <Link
      href={href}
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white transition-all duration-150 ease-out hover:bg-white/25 active:scale-95"
      aria-label={ariaLabel}
    >
      <CaretLeft size={20} />
    </Link>
  );
}
