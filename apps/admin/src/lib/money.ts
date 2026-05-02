export function formatVnd(amount: number) {
  return `${amount.toLocaleString('vi-VN')}đ`;
}

export function toIsoDateInput(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
