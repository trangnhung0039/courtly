import Link from 'next/link';
import {
  ArrowRight,
  Gift,
  Star,
  Percent,
  Lightning,
  Trophy,
  Confetti,
  type Icon,
} from '@phosphor-icons/react';
import type { WebHomeBanner } from '@/lib/web-home';

const BANNER_ICON_MAP: Record<string, Icon> = {
  percent: Percent,
  star: Star,
  gift: Gift,
  lightning: Lightning,
  trophy: Trophy,
  confetti: Confetti,
};

const DEFAULT_BANNERS: WebHomeBanner[] = [
  {
    gradient: 'from-primary/10 to-primary-light/30',
    icon_key: 'percent',
    title: 'Đăng ký ngay - giảm 20%',
    subtitle: 'Ưu đãi cho thành viên mới',
    href: '/register',
  },
  {
    gradient: 'from-primary/5 to-primary/15',
    icon_key: 'star',
    title: 'Tích điểm đổi quà',
    subtitle: 'Đặt càng nhiều, ưu đãi càng lớn',
    href: '/account/points',
  },
];

interface BannerStripProps {
  banners?: WebHomeBanner[];
  columns?: 1 | 2;
}

export function BannerStrip({
  banners = DEFAULT_BANNERS,
  columns = 2,
}: BannerStripProps) {
  const items = banners.slice(0, columns);

  return (
    <div
      className={`grid gap-3 stagger-banner-cells ${
        columns === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
      }`}
    >
      {items.map((b, i) => {
        const IconComp = BANNER_ICON_MAP[b.icon_key] ?? Percent;
        return (
          <Link
            key={`${b.href}-${i}`}
            href={b.href}
            className={`group flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r ${b.gradient} border border-grey-100/50 hover:shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] transition-all`}
          >
            <div className="w-10 h-10 rounded-xl bg-white/60 flex items-center justify-center shrink-0">
              <IconComp size={22} weight="duotone" className="text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-grey-900">{b.title}</p>
              <p className="text-xs text-grey-500 mt-0.5">{b.subtitle}</p>
            </div>
            <ArrowRight
              size={16}
              className="text-grey-400 group-hover:text-grey-700 group-hover:translate-x-0.5 transition-all shrink-0"
            />
          </Link>
        );
      })}
    </div>
  );
}

export type { WebHomeBanner };
