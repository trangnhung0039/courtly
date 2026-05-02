/**
 * Payload từ POST /api/v1/payments/:bookingId/create — chuyển khách sang SePay checkout/init.
 */
export interface SePayCheckoutPayload {
  action: string;
  method?: string;
  fields: Record<string, string>;
}

/**
 * Tạo form ẩn POST (tương đương generateFormHtml của SDK PHP) và gửi browser tới SePay.
 */
export function submitSePayCheckout(checkout: SePayCheckoutPayload): void {
  const form = document.createElement('form');
  form.method = checkout.method ?? 'POST';
  form.action = checkout.action;
  form.setAttribute('accept-charset', 'UTF-8');
  form.style.cssText = 'position:absolute;left:-9999px;opacity:0;';
  for (const [name, value] of Object.entries(checkout.fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = String(value);
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}
