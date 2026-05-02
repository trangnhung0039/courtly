/** YYYY-MM-DD theo lịch local (tránh lệch ngày so với toISOString/UTC). */
export function formatDateLocalYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
