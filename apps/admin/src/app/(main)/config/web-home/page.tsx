'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { AdminWebHomeImageUpload } from '@/components/admin-web-home-image-upload';
import { AdminSelect } from '@/components/admin-select';

interface HeroSlide {
  image: string;
  overlay: string;
  badge: string;
  title: string;
  subtitle: string;
  cta: string;
  href: string;
}

interface BannerRow {
  gradient: string;
  icon_key: string;
  title: string;
  subtitle: string;
  href: string;
}

interface CategoryRow {
  label: string;
  icon_key: string;
  href: string;
}

interface WebHomePayload {
  hero_slides: HeroSlide[];
  categories: CategoryRow[];
  banner_public_single: BannerRow[];
  banner_public_double: BannerRow[];
  banner_auth_single: BannerRow[];
  banner_auth_double: BannerRow[];
  cta: {
    title: string;
    subtitle: string;
    primary_label: string;
    primary_href: string;
    secondary_label: string;
    secondary_href: string;
  };
}

type TabId = 'hero' | 'categories' | 'banners_public' | 'banners_auth' | 'cta';

const TABS: { id: TabId; label: string; hint: string }[] = [
  { id: 'hero', label: 'Hero carousel', hint: 'Slide ảnh đầu trang' },
  { id: 'categories', label: 'Danh mục', hint: '8 ô lưới' },
  { id: 'banners_public', label: 'Banner (chưa đăng nhập)', hint: 'Khách vãng lai' },
  { id: 'banners_auth', label: 'Banner (đã đăng nhập)', hint: 'Trang chủ sau login' },
  { id: 'cta', label: 'CTA cuối trang', hint: 'Khối kêu gọi' },
];

const BANNER_ICONS = [
  { value: 'percent', label: 'Phần trăm' },
  { value: 'star', label: 'Sao' },
  { value: 'gift', label: 'Quà' },
  { value: 'lightning', label: 'Tia chớp' },
  { value: 'trophy', label: 'Cúp' },
  { value: 'confetti', label: 'Confetti' },
];

const CAT_ICONS = [
  { value: 'racquet', label: 'Vợt' },
  { value: 'map_pin', label: 'Bản đồ' },
  { value: 'tag', label: 'Tag' },
  { value: 'fire', label: 'Lửa' },
  { value: 'star', label: 'Sao' },
  { value: 'storefront', label: 'Cửa hàng' },
  { value: 'currency', label: 'Tiền' },
  { value: 'squares_four', label: 'Lưới' },
];

const inputClass =
  'w-full mt-1 px-3 py-2 rounded-xl text-sm text-[#0F2854] bg-[#F4F9FD] border border-[#D6E6F2] outline-none \
   focus:border-[#4988C4] focus:ring-2 focus:ring-[#4988C4]/25';

function TabPanel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className="rounded-2xl border border-[#D6E6F2] bg-white shadow-md shadow-[#4988C4]/[0.06] overflow-hidden"
    >
      <div className="border-b border-[#EAF3FA] bg-[#F4F9FD]/60 px-5 py-4 lg:px-8 lg:py-5">
        <h2 className="text-lg font-bold text-[#0F2854]">{title}</h2>
        <p className="mt-1 text-sm text-[#7393B0]">{description}</p>
      </div>
      <div className="p-5 lg:p-8">{children}</div>
    </section>
  );
}

function newSlide(): HeroSlide {
  return {
    image: '',
    overlay: 'from-primary-dark/80 via-primary-dark/50 to-transparent',
    badge: '',
    title: '',
    subtitle: '',
    cta: 'Xem thêm',
    href: '/branches',
  };
}

function newBanner(): BannerRow {
  return {
    gradient: 'from-primary/10 to-primary-light/30',
    icon_key: 'percent',
    title: '',
    subtitle: '',
    href: '/branches',
  };
}

export default function AdminWebHomePage() {
  const [tab, setTab] = useState<TabId>('hero');
  const [cfg, setCfg] = useState<WebHomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const fetchStartedRef = useRef(false);

  const load = useCallback(async () => {
    if (!fetchStartedRef.current) {
      setLoading(true);
      fetchStartedRef.current = true;
    }
    try {
      const res = await api('/api/v1/admin/config/web-home');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Không tải được cấu hình');
      setCfg(json.data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Lỗi tải');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    if (!cfg) return;
    setSaving(true);
    try {
      const res = await api('/api/v1/admin/config/web-home', {
        method: 'PUT',
        body: JSON.stringify(cfg),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Lưu thất bại');
      setCfg(json.data);
      toast.success('Đã lưu nội dung trang chủ web');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Lỗi lưu');
    } finally {
      setSaving(false);
    }
  }

  if (loading || !cfg) {
    return (
      <div className="flex items-center justify-center min-h-[40vh] text-sm text-[#7393B0]">
        Đang tải…
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 max-w-none -mx-4 lg:-mx-8 flex flex-col">
      <div className="px-4 lg:px-8 flex flex-col gap-4 flex-1 pb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#0F2854]">Trang chủ web (khách)</h1>
            <p className="mt-1 text-sm text-[#7393B0]">
              Cấu hình hiển thị tại{' '}
              <code className="text-xs bg-white px-1.5 py-0.5 rounded border border-[#D6E6F2]">
                localhost:3000
              </code>
              {' '}— chọn tab để chỉnh từng phần.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={save}
            className="shrink-0 px-6 py-2.5 rounded-xl bg-[#4988C4] text-white text-sm font-bold hover:bg-[#1C4D8D] disabled:opacity-50 transition-colors shadow-sm"
          >
            {saving ? 'Đang lưu…' : 'Lưu cấu hình'}
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Phần cấu hình"
          className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1"
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                id={`tab-${t.id}`}
                aria-controls={`panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className={[
                  'shrink-0 rounded-xl px-4 py-2.5 text-left text-sm font-semibold transition-all border',
                  active
                    ? 'bg-[#4988C4] text-white border-[#4988C4] shadow-md'
                    : 'bg-white text-[#4A6A8A] border-[#D6E6F2] hover:border-[#4988C4]/40 hover:bg-[#F4F9FD]',
                ].join(' ')}
              >
                <span className="block">{t.label}</span>
                <span
                  className={`block text-xs font-normal mt-0.5 ${active ? 'text-white/80' : 'text-[#7393B0]'}`}
                >
                  {t.hint}
                </span>
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`panel-${tab}`}
          aria-labelledby={`tab-${tab}`}
          className="flex-1 min-h-0"
        >
          {tab === 'hero' && (
            <TabPanel
              title="Hero (carousel)"
              description="Ảnh nền URL công khai, overlay (class Tailwind gradient), badge, tiêu đề, nút CTA."
            >
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {cfg.hero_slides.map((s, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-[#D6E6F2] p-4 space-y-2 bg-[#F4F9FD]/40"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-[#4988C4]">Slide {i + 1}</span>
                      {cfg.hero_slides.length > 1 && (
                        <button
                          type="button"
                          className="text-xs text-red-600 hover:underline"
                          onClick={() =>
                            setCfg({
                              ...cfg,
                              hero_slides: cfg.hero_slides.filter((_, j) => j !== i),
                            })
                          }
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                    <label className="block text-xs text-[#7393B0]">
                      URL ảnh
                      <input
                        className={inputClass}
                        value={s.image}
                        onChange={(e) => {
                          const next = [...cfg.hero_slides];
                          next[i] = { ...s, image: e.target.value };
                          setCfg({ ...cfg, hero_slides: next });
                        }}
                      />
                    </label>
                    <AdminWebHomeImageUpload
                      value={s.image}
                      onChange={(url) => {
                        const next = [...cfg.hero_slides];
                        next[i] = { ...s, image: url };
                        setCfg({ ...cfg, hero_slides: next });
                      }}
                    />
                    <label className="block text-xs text-[#7393B0]">
                      Overlay (Tailwind)
                      <input
                        className={inputClass}
                        value={s.overlay}
                        onChange={(e) => {
                          const next = [...cfg.hero_slides];
                          next[i] = { ...s, overlay: e.target.value };
                          setCfg({ ...cfg, hero_slides: next });
                        }}
                      />
                    </label>
                    <div className="grid grid-cols-1 gap-2">
                      <label className="block text-xs text-[#7393B0]">
                        Badge
                        <input
                          className={inputClass}
                          value={s.badge}
                          onChange={(e) => {
                            const next = [...cfg.hero_slides];
                            next[i] = { ...s, badge: e.target.value };
                            setCfg({ ...cfg, hero_slides: next });
                          }}
                        />
                      </label>
                      <label className="block text-xs text-[#7393B0]">
                        CTA (nút)
                        <input
                          className={inputClass}
                          value={s.cta}
                          onChange={(e) => {
                            const next = [...cfg.hero_slides];
                            next[i] = { ...s, cta: e.target.value };
                            setCfg({ ...cfg, hero_slides: next });
                          }}
                        />
                      </label>
                    </div>
                    <label className="block text-xs text-[#7393B0]">
                      Tiêu đề
                      <input
                        className={inputClass}
                        value={s.title}
                        onChange={(e) => {
                          const next = [...cfg.hero_slides];
                          next[i] = { ...s, title: e.target.value };
                          setCfg({ ...cfg, hero_slides: next });
                        }}
                      />
                    </label>
                    <label className="block text-xs text-[#7393B0]">
                      Phụ đề
                      <input
                        className={inputClass}
                        value={s.subtitle}
                        onChange={(e) => {
                          const next = [...cfg.hero_slides];
                          next[i] = { ...s, subtitle: e.target.value };
                          setCfg({ ...cfg, hero_slides: next });
                        }}
                      />
                    </label>
                    <label className="block text-xs text-[#7393B0]">
                      Link (href)
                      <input
                        className={inputClass}
                        value={s.href}
                        onChange={(e) => {
                          const next = [...cfg.hero_slides];
                          next[i] = { ...s, href: e.target.value };
                          setCfg({ ...cfg, hero_slides: next });
                        }}
                      />
                    </label>
                  </div>
                ))}
              </div>
              {cfg.hero_slides.length < 12 && (
                <button
                  type="button"
                  className="mt-4 text-sm font-semibold text-[#4988C4] hover:underline"
                  onClick={() =>
                    setCfg({ ...cfg, hero_slides: [...cfg.hero_slides, newSlide()] })
                  }
                >
                  + Thêm slide
                </button>
              )}
            </TabPanel>
          )}

          {tab === 'categories' && (
            <TabPanel
              title="Lưới danh mục (8 ô)"
              description="Nhãn, icon, đường dẫn nội bộ cho từng ô trên trang chủ."
            >
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3 lg:gap-4">
                {cfg.categories.map((c, i) => (
                  <div key={i} className="rounded-xl border border-[#D6E6F2] p-3 space-y-2 min-w-0">
                    <span className="text-xs font-bold text-[#4988C4]">Ô {i + 1}</span>
                    <label className="block text-xs text-[#7393B0]">
                      Nhãn
                      <input
                        className={inputClass}
                        value={c.label}
                        onChange={(e) => {
                          const next = [...cfg.categories];
                          next[i] = { ...c, label: e.target.value };
                          setCfg({ ...cfg, categories: next });
                        }}
                      />
                    </label>
                    <label className="block text-xs text-[#7393B0]">
                      Icon
                      <AdminSelect
                        className="w-full"
                        buttonClassName={inputClass}
                        value={c.icon_key}
                        options={CAT_ICONS}
                        onChange={(v) => {
                          const next = [...cfg.categories];
                          next[i] = { ...c, icon_key: v };
                          setCfg({ ...cfg, categories: next });
                        }}
                      />
                    </label>
                    <label className="block text-xs text-[#7393B0]">
                      href
                      <input
                        className={inputClass}
                        value={c.href}
                        onChange={(e) => {
                          const next = [...cfg.categories];
                          next[i] = { ...c, href: e.target.value };
                          setCfg({ ...cfg, categories: next });
                        }}
                      />
                    </label>
                  </div>
                ))}
              </div>
            </TabPanel>
          )}

          {tab === 'banners_public' && (
            <TabPanel
              title="Banner — khách chưa đăng nhập"
              description="Một hàng (full width) và hai cột. Để trống = ẩn block trên web."
            >
              <div className="grid gap-8 xl:grid-cols-2">
                <div>
                  <p className="text-xs font-bold text-[#0F2854] mb-3">Một cột</p>
                  <BannerEditor
                    rows={cfg.banner_public_single}
                    max={1}
                    onChange={(rows) => setCfg({ ...cfg, banner_public_single: rows })}
                  />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#0F2854] mb-3">Hai cột (tối đa 2)</p>
                  <BannerEditor
                    rows={cfg.banner_public_double}
                    max={2}
                    onChange={(rows) => setCfg({ ...cfg, banner_public_double: rows })}
                  />
                </div>
              </div>
            </TabPanel>
          )}

          {tab === 'banners_auth' && (
            <TabPanel
              title="Banner — khách đã đăng nhập"
              description="Áp dụng cho trang chủ sau khi đăng nhập."
            >
              <div className="grid gap-8 xl:grid-cols-2">
                <div>
                  <p className="text-xs font-bold text-[#0F2854] mb-3">Một cột</p>
                  <BannerEditor
                    rows={cfg.banner_auth_single}
                    max={1}
                    onChange={(rows) => setCfg({ ...cfg, banner_auth_single: rows })}
                  />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#0F2854] mb-3">Hai cột</p>
                  <BannerEditor
                    rows={cfg.banner_auth_double}
                    max={2}
                    onChange={(rows) => setCfg({ ...cfg, banner_auth_double: rows })}
                  />
                </div>
              </div>
            </TabPanel>
          )}

          {tab === 'cta' && (
            <TabPanel
              title="Khối CTA cuối (khách chưa đăng nhập)"
              description="Nền gradient tối cố định trên web; chỉnh chữ và hai nút."
            >
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {(
                  [
                    ['title', 'Tiêu đề'],
                    ['subtitle', 'Mô tả'],
                    ['primary_label', 'Nút chính (nhãn)'],
                    ['primary_href', 'Nút chính (href)'],
                    ['secondary_label', 'Nút phụ (nhãn)'],
                    ['secondary_href', 'Nút phụ (href)'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="block text-xs text-[#7393B0] sm:col-span-1">
                    {label}
                    <input
                      className={inputClass}
                      value={cfg.cta[key]}
                      onChange={(e) =>
                        setCfg({
                          ...cfg,
                          cta: { ...cfg.cta, [key]: e.target.value },
                        })
                      }
                    />
                  </label>
                ))}
              </div>
            </TabPanel>
          )}
        </div>
      </div>

      <div className="px-4 lg:px-8 pb-6">
        <div
          className={[
            'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4',
            'rounded-2xl border border-[#D6E6F2] bg-white px-4 py-3.5 lg:px-5',
            'shadow-[0_1px_2px_rgba(13,13,18,0.06)]',
          ].join(' ')}
        >
          <p className="min-w-0 flex-1 text-xs leading-relaxed text-[#7393B0] break-words">
            Thay đổi áp dụng sau khi bấm Lưu — có thể chỉnh nhiều tab rồi lưu một lần.
          </p>
          <button
            type="button"
            disabled={saving}
            onClick={save}
            className="shrink-0 w-full sm:w-auto px-8 py-2.5 rounded-xl bg-[#4988C4] text-white text-sm font-bold hover:bg-[#1C4D8D] disabled:opacity-50 transition-colors text-center"
          >
            {saving ? 'Đang lưu…' : 'Lưu cấu hình'}
          </button>
        </div>
      </div>
    </div>
  );
}

function BannerEditor({
  rows,
  max,
  onChange,
}: {
  rows: BannerRow[];
  max: number;
  onChange: (rows: BannerRow[]) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {rows.map((b, i) => (
        <div key={i} className="rounded-xl border border-[#D6E6F2] p-3 space-y-2 bg-[#F4F9FD]/40">
          <div className="flex justify-between">
            <span className="text-xs text-[#7393B0]">Banner {i + 1}</span>
            <button
              type="button"
              className="text-xs text-red-600 hover:underline"
              onClick={() => onChange(rows.filter((_, j) => j !== i))}
            >
              Xóa
            </button>
          </div>
          <label className="block text-xs text-[#7393B0]">
            Gradient (Tailwind)
            <input
              className={inputClass}
              value={b.gradient}
              onChange={(e) => {
                const next = [...rows];
                next[i] = { ...b, gradient: e.target.value };
                onChange(next);
              }}
            />
          </label>
          <label className="block text-xs text-[#7393B0]">
            Icon
            <AdminSelect
              className="w-full"
              buttonClassName={inputClass}
              value={b.icon_key}
              options={BANNER_ICONS}
              onChange={(v) => {
                const next = [...rows];
                next[i] = { ...b, icon_key: v };
                onChange(next);
              }}
            />
          </label>
          <label className="block text-xs text-[#7393B0]">
            Tiêu đề
            <input
              className={inputClass}
              value={b.title}
              onChange={(e) => {
                const next = [...rows];
                next[i] = { ...b, title: e.target.value };
                onChange(next);
              }}
            />
          </label>
          <label className="block text-xs text-[#7393B0]">
            Phụ đề
            <input
              className={inputClass}
              value={b.subtitle}
              onChange={(e) => {
                const next = [...rows];
                next[i] = { ...b, subtitle: e.target.value };
                onChange(next);
              }}
            />
          </label>
          <label className="block text-xs text-[#7393B0]">
            href
            <input
              className={inputClass}
              value={b.href}
              onChange={(e) => {
                const next = [...rows];
                next[i] = { ...b, href: e.target.value };
                onChange(next);
              }}
            />
          </label>
        </div>
      ))}
      {rows.length < max && (
        <button
          type="button"
          className="text-sm font-semibold text-[#4988C4] hover:underline"
          onClick={() => onChange([...rows, newBanner()])}
        >
          + Thêm banner
        </button>
      )}
    </div>
  );
}
