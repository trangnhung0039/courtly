'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowRight, CaretLeft, CaretRight } from '@phosphor-icons/react'

interface Slide {
  image: string;
  overlay: string;
  badge: string;
  title: string;
  subtitle: string;
  cta: string;
  href: string;
}

const DEFAULT_SLIDES: Slide[] = [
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
];

interface HeroBannerProps {
  slides?: Slide[];
  height?: string;
}

export function HeroBanner({
  slides = DEFAULT_SLIDES,
  height = 'h-[340px] md:h-[420px]',
}: HeroBannerProps) {
  const [current, setCurrent] = useState(0);
  const [loaded, setLoaded] = useState<Set<number>>(new Set([0]));

  const goto = useCallback(
    (index: number) => {
      const next = ((index % slides.length) + slides.length) % slides.length;
      setCurrent(next);
      setLoaded((prev) => new Set(prev).add(next));
    },
    [slides.length],
  );

  useEffect(() => {
    const timer = setInterval(() => goto(current + 1), 5000);
    return () => clearInterval(timer);
  }, [current, goto]);

  return (
    <div className={`relative ${height} rounded-2xl overflow-hidden group`}>
      {/* Slides */}
      {slides.map((slide, i) => (
        <div
          key={i}
          className={`absolute inset-0 transition-opacity duration-700 ${
            i === current ? 'opacity-100 z-[1]' : 'opacity-0 z-0'
          }`}
        >
          {/* Background image */}
          {(i === current || loaded.has(i)) && (
            <img
              src={slide.image}
              alt={slide.title}
              className="absolute inset-0 w-full h-full object-cover"
              onLoad={() =>
                setLoaded((prev) => new Set(prev).add(i))
              }
            />
          )}

          {/* Gradient overlay */}
          <div
            className={`absolute inset-0 bg-gradient-to-r ${slide.overlay}`}
          />

          {/* Content */}
          <div className="absolute inset-0 flex flex-col justify-center px-8 md:px-14">
            <div className="relative z-10 max-w-lg">
              <span className="inline-block px-3 py-1 rounded-lg bg-white/20 backdrop-blur-sm text-xs font-bold text-white uppercase tracking-wider">
                {slide.badge}
              </span>
              <h2 className="text-2xl md:text-[36px] font-bold text-white mt-3 leading-tight">
                {slide.title}
              </h2>
              <p className="text-sm md:text-lg text-white/70 mt-2">
                {slide.subtitle}
              </p>
              <Link
                href={slide.href}
                className="inline-flex items-center gap-2 mt-5 px-6 py-3 rounded-xl bg-white text-sm font-bold text-primary-dark hover:bg-white/90 transition-colors shadow-lg"
              >
                {slide.cta}
                <ArrowRight size={16} weight="bold" />
              </Link>
            </div>
          </div>
        </div>
      ))}

      {/* Arrow nav — visible on hover */}
      <button
        type="button"
        onClick={() => goto(current - 1)}
        className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white opacity-0 group-hover:opacity-100 hover:bg-white/40 transition-all"
      >
        <CaretLeft size={20} weight="bold" />
      </button>
      <button
        type="button"
        onClick={() => goto(current + 1)}
        className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white opacity-0 group-hover:opacity-100 hover:bg-white/40 transition-all"
      >
        <CaretRight size={20} weight="bold" />
      </button>

      {/* Dot indicators */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex gap-2">
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => goto(i)}
            className={`h-2 rounded-full transition-all duration-300 ${
              i === current
                ? 'w-8 bg-white'
                : 'w-2 bg-white/40 hover:bg-white/60'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
