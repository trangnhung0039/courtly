import Link from 'next/link';
import {
  Racquet,
  MapPin,
  Tag,
  Fire,
  Star,
  Storefront,
  CurrencyCircleDollar,
  SquaresFour,
  type Icon,
} from '@phosphor-icons/react';
import type { WebHomeCategory } from '@/lib/web-home';

const CAT_ICON_MAP: Record<string, Icon> = {
  racquet: Racquet,
  map_pin: MapPin,
  tag: Tag,
  fire: Fire,
  star: Star,
  storefront: Storefront,
  currency: CurrencyCircleDollar,
  squares_four: SquaresFour,
};

const DEFAULT_CATEGORIES: WebHomeCategory[] = [
  { label: 'Đặt sân', icon_key: 'racquet', href: '/branches' },
  { label: 'Gần đây', icon_key: 'map_pin', href: '/branches?view=map' },
  { label: 'Khuyến mãi', icon_key: 'tag', href: '/branches?sort=price_asc' },
  { label: 'Sân hot', icon_key: 'fire', href: '/branches?sort=popular' },
  { label: 'Đánh giá cao', icon_key: 'star', href: '/branches?sort=rating' },
  { label: 'Mới mở', icon_key: 'storefront', href: '/branches?sort=newest' },
  { label: 'Giá rẻ', icon_key: 'currency', href: '/branches?sort=price_asc' },
  { label: 'Tất cả', icon_key: 'squares_four', href: '/branches' },
];

interface CategoryGridProps {
  categories?: WebHomeCategory[];
}

export function CategoryGrid({ categories }: CategoryGridProps) {
  const list = categories?.length ? categories : DEFAULT_CATEGORIES;

  return (
    <div className="grid grid-cols-4 md:grid-cols-8 gap-2 stagger-grid-cards">
      {list.map((cat) => {
        const IconComp = CAT_ICON_MAP[cat.icon_key] ?? Racquet;
        return (
          <Link
            key={`${cat.href}-${cat.label}`}
            href={cat.href}
            className="flex flex-col items-center gap-1.5 py-3 rounded-2xl hover:bg-grey-50 active:scale-[0.97] transition-all"
          >
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
              <IconComp size={24} className="text-primary" />
            </div>
            <span className="text-xs font-medium text-grey-900 text-center">
              {cat.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
