import { db } from '../../lib/db.js';

export const WEB_HOME_KEY = 'web_home';

export const DEFAULT_WEB_HOME = {
  hero_slides: [
    {
      image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=1200&h=500&fit=crop',
      overlay: 'from-primary-dark/80 via-primary-dark/50 to-transparent',
      badge: 'Hot',
      title: 'Đặt sân lần đầu giảm 20%',
      subtitle: 'Áp dụng cho tất cả sân trên Courtly',
      cta: 'Đặt ngay',
      href: '/branches',
    },
    {
      image: 'https://images.unsplash.com/photo-1599474924187-334a4ae5bd3c?w=1200&h=500&fit=crop',
      overlay: 'from-[#1a5276]/80 via-[#1a5276]/50 to-transparent',
      badge: 'Mới',
      title: 'Sân premium mới khai trương',
      subtitle: 'Trang bị hiện đại, sàn cao su chuyên nghiệp',
      cta: 'Khám phá',
      href: '/branches',
    },
    {
      image: 'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=1200&h=500&fit=crop',
      overlay: 'from-[#0b3d2e]/80 via-[#0b3d2e]/50 to-transparent',
      badge: 'Ưu đãi',
      title: 'Giờ vàng 6-8h sáng chỉ 50k/slot',
      subtitle: 'Đặt sớm, chơi rẻ, khỏe mỗi ngày',
      cta: 'Xem sân',
      href: '/branches',
    },
  ],
  categories: [
    { label: 'Đặt sân', icon_key: 'racquet', href: '/branches' },
    { label: 'Gần đây', icon_key: 'map_pin', href: '/branches?view=map' },
    { label: 'Khuyến mãi', icon_key: 'tag', href: '/branches?sort=price_asc' },
    { label: 'Sân hot', icon_key: 'fire', href: '/branches?sort=popular' },
    { label: 'Đánh giá cao', icon_key: 'star', href: '/branches?sort=rating' },
    { label: 'Mới mở', icon_key: 'storefront', href: '/branches?sort=newest' },
    { label: 'Giá rẻ', icon_key: 'currency', href: '/branches?sort=price_asc' },
    { label: 'Tất cả', icon_key: 'squares_four', href: '/branches' },
  ],
  banner_public_single: [
    {
      gradient: 'from-primary/10 to-primary-light/30',
      icon_key: 'confetti',
      title: 'Đăng ký ngay - giảm 20% lần đặt đầu tiên',
      subtitle: 'Ưu đãi chào mừng thành viên mới Courtly',
      href: '/register',
    },
  ],
  banner_public_double: [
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
  ],
  banner_auth_single: [
    {
      gradient: 'from-primary/10 to-primary-light/30',
      icon_key: 'lightning',
      title: 'Flash Sale - Giảm 30% khung giờ 6-8h',
      subtitle: 'Chỉ hôm nay, đặt ngay kẻo hết',
      href: '/branches',
    },
  ],
  banner_auth_double: [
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
  ],
  cta: {
    title: 'Sẵn sàng chơi cầu chưa?',
    subtitle: 'Tìm sân gần bạn, đặt lịch trong 30 giây, thanh toán dễ dàng',
    primary_label: 'Đặt sân ngay',
    primary_href: '/branches',
    secondary_label: 'Tạo tài khoản miễn phí',
    secondary_href: '/register',
  },
};

function normalizeWebHome(stored) {
  const out = structuredClone(DEFAULT_WEB_HOME);
  if (!stored || typeof stored !== 'object') return out;

  if (Array.isArray(stored.hero_slides) && stored.hero_slides.length > 0) {
    out.hero_slides = stored.hero_slides;
  }
  if (Array.isArray(stored.categories) && stored.categories.length > 0) {
    out.categories = stored.categories;
  }
  for (const k of [
    'banner_public_single',
    'banner_public_double',
    'banner_auth_single',
    'banner_auth_double',
  ]) {
    if (Array.isArray(stored[k])) out[k] = stored[k];
  }
  if (stored.cta && typeof stored.cta === 'object') {
    out.cta = { ...out.cta, ...stored.cta };
  }
  return out;
}

export async function getWebHomeConfig() {
  const row = await db.systemConfig.findUnique({
    where: { key: WEB_HOME_KEY },
  });
  return normalizeWebHome(row?.value);
}

export async function saveWebHomeConfig(adminId, value) {
  await db.systemConfig.upsert({
    where: { key: WEB_HOME_KEY },
    create: {
      key: WEB_HOME_KEY,
      value,
      updatedBy: adminId,
    },
    update: {
      value,
      updatedBy: adminId,
    },
  });
  return value;
}
