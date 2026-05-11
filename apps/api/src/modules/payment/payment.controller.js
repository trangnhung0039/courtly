import * as paymentService from './payment.service.js';

/** SePay doc: X-Secret-Key; một số bản proxy/dashboard gửi tên khác */
function sepayIpnSecretValuesFromRequest(req) {
  const names = [
    'x-secret-key',
    'x-api-key',
    'x-webhook-secret',
    'x-sepay-secret',
    'secret-key',
  ];
  const values = [];
  for (const n of names) {
    const v = req.get(n);
    const t = v != null ? String(v).trim() : '';
    if (t) values.push(t);
  }
  return [...new Set(values)];
}

export async function createPayment(req, res, next) {
  try {
    const data = await paymentService.createPayment(
      req.user.sub,
      req.params.bookingId,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function confirmMockPayment(req, res, next) {
  try {
    const data = await paymentService.confirmMockPayment(
      req.user.sub,
      req.params.bookingId,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function handleWebhook(req, res, next) {
  try {
    const headerSecrets = sepayIpnSecretValuesFromRequest(req);
    await paymentService.handleWebhook(req.body, {
      secretKey: headerSecrets[0],
      extraSecrets: headerSecrets.slice(1),
      authorization: req.get('authorization'),
    });
    res.json({ success: true });
  } catch (err) {
    if (/** @type {any} */ (err)?.code === 'UNAUTHORIZED') {
      const keys = Object.keys(req.headers || {}).filter((k) =>
        /secret|api-key|authorization|webhook/i.test(k),
      );
      console.warn(
        keys.length
          ? `SePay IPN: các header liên quan nhận được: ${keys.join(', ')}`
          : 'SePay IPN: không thấy header secret/api-key/authorization — SePay có thể chưa bật Authentication SECRET_KEY cho IPN',
      );
    }
    next(err);
  }
}

export async function getPaymentStatus(req, res, next) {
  try {
    const data = await paymentService.getPaymentStatus(
      req.params.bookingId,
      req.user.sub,
      req.user.role,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listAvailableVouchers(req, res, next) {
  try {
    const data = await paymentService.listAvailableVouchers(
      req.user.sub,
      req.params.bookingId,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function validateVoucher(req, res, next) {
  try {
    const data = await paymentService.validateVoucher(
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
