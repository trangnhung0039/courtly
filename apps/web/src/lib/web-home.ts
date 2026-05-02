export interface WebHomeHeroSlide {
  image: string;
  overlay: string;
  badge: string;
  title: string;
  subtitle: string;
  cta: string;
  href: string;
}

export interface WebHomeBanner {
  gradient: string;
  icon_key: string;
  title: string;
  subtitle: string;
  href: string;
}

export interface WebHomeCategory {
  label: string;
  icon_key: string;
  href: string;
}

export interface WebHomeCta {
  title: string;
  subtitle: string;
  primary_label: string;
  primary_href: string;
  secondary_label: string;
  secondary_href: string;
}

export interface WebHomePayload {
  hero_slides: WebHomeHeroSlide[];
  categories: WebHomeCategory[];
  banner_public_single: WebHomeBanner[];
  banner_public_double: WebHomeBanner[];
  banner_auth_single: WebHomeBanner[];
  banner_auth_double: WebHomeBanner[];
  cta: WebHomeCta;
}

export const FALLBACK_CTA: WebHomeCta = {
  title: 'Sẵn sàng chơi cầu chưa?',
  subtitle: 'Tìm sân gần bạn, đặt lịch trong 30 giây, thanh toán dễ dàng',
  primary_label: 'Đặt sân ngay',
  primary_href: '/branches',
  secondary_label: 'Tạo tài khoản miễn phí',
  secondary_href: '/register',
};
