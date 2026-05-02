export const PEAK_START = 17;
export const PEAK_END = 21;
export const OFF_PEAK_START = 6;
export const OFF_PEAK_END = 16;

export const LONG_TERM_DISCOUNTS: Record<number, number> = {
  1: 0,
  3: 0.1,
  6: 0.15,
  12: 0.2,
};

export const WEEKDAY_LABELS: Record<number, string> = {
  1: 'CN',
  2: 'T2',
  3: 'T3',
  4: 'T4',
  5: 'T5',
  6: 'T6',
  7: 'T7',
};

export const DURATION_OPTIONS = [
  { value: 1, label: '1 tháng' },
  { value: 3, label: '3 tháng (giảm 10%)' },
  { value: 6, label: '6 tháng (giảm 15%)' },
  { value: 12, label: '12 tháng (giảm 20%)' },
];

export function parseTime(time: string): number {
  const [h, m = 0] = time.split(':').map(Number);
  return h + m / 60;
}

export function getHours(start: string, end: string): number {
  return Math.round((parseTime(end) - parseTime(start)) * 100) / 100;
}

export function getPricePerHour(
  startTime: string,
  defaultPrice: number,
  peakPrice?: number | null,
  offPeakPrice?: number | null,
): number {
  if (peakPrice == null && offPeakPrice == null) return defaultPrice;
  const hour = parseTime(startTime);
  if (peakPrice && hour >= PEAK_START && hour < PEAK_END) return peakPrice;
  if (offPeakPrice && hour >= OFF_PEAK_START && hour <= OFF_PEAK_END) return offPeakPrice;
  return defaultPrice;
}

export function getSessionsPerMonth(weekdays: number[]): number {
  return weekdays.length * 4;
}

interface CalcPriceParams {
  bookingType: 'HOURLY' | 'EVENT' | 'LONG_TERM';
  startTime: string;
  endTime: string;
  defaultPrice: number;
  peakPrice?: number | null;
  offPeakPrice?: number | null;
  numCourts?: number;
  weekdays?: number[];
  durationMonths?: number;
}

export interface PriceBreakdown {
  pricePerHour: number;
  hours: number;
  subtotal: number;
  discount: number;
  discountPercent: number;
  total: number;
  sessionsPerMonth?: number;
  totalSessions?: number;
}

export function calculatePrice(params: CalcPriceParams): PriceBreakdown {
  const {
    bookingType, startTime, endTime,
    defaultPrice, peakPrice, offPeakPrice,
    numCourts = 1, weekdays = [], durationMonths = 1,
  } = params;

  const pricePerHour = getPricePerHour(startTime, defaultPrice, peakPrice, offPeakPrice);
  const hours = getHours(startTime, endTime);

  if (bookingType === 'HOURLY') {
    const total = pricePerHour * hours;
    return { pricePerHour, hours, subtotal: total, discount: 0, discountPercent: 0, total };
  }

  if (bookingType === 'EVENT') {
    const total = pricePerHour * hours * numCourts;
    return { pricePerHour, hours, subtotal: total, discount: 0, discountPercent: 0, total };
  }

  // LONG_TERM
  const sessionsPerMonth = getSessionsPerMonth(weekdays);
  const totalSessions = sessionsPerMonth * durationMonths;
  const subtotal = pricePerHour * hours * totalSessions;
  const discountPercent = LONG_TERM_DISCOUNTS[durationMonths] ?? 0;
  const discount = Math.floor(subtotal * discountPercent);
  const total = subtotal - discount;

  return {
    pricePerHour, hours, subtotal, discount, discountPercent, total,
    sessionsPerMonth, totalSessions,
  };
}

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export function formatTimeRange(start: string, end: string): string {
  return `${start} – ${end}`;
}
