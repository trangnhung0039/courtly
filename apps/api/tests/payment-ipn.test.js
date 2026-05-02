import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  paymentFindFirst: vi.fn(),
}));

vi.mock('../src/lib/db.js', () => ({
  db: {
    payment: {
      findFirst: mocks.paymentFindFirst,
    },
  },
}));

import { handleWebhook } from '../src/modules/payment/payment.service.js';
import { env } from '../src/config/env.js';

describe('payment IPN (SePay)', () => {
  const prevSecret = env.SEPAY_SECRET_KEY;
  const prevIpn = env.SEPAY_IPN_SECRET_KEY;
  const prevAllowMissing = env.SEPAY_IPN_ALLOW_MISSING_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    env.SEPAY_SECRET_KEY = 'test-secret';
    env.SEPAY_IPN_SECRET_KEY = undefined;
    env.SEPAY_IPN_ALLOW_MISSING_SECRET = false;
  });

  afterEach(() => {
    env.SEPAY_SECRET_KEY = prevSecret;
    env.SEPAY_IPN_SECRET_KEY = prevIpn;
    env.SEPAY_IPN_ALLOW_MISSING_SECRET = prevAllowMissing;
  });

  it('rejects when X-Secret-Key does not match', async () => {
    await expect(
      handleWebhook({}, 'wrong'),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('accepts Authorization: Apikey', async () => {
    mocks.paymentFindFirst.mockResolvedValue(null);
    const body = {
      notification_type: 'ORDER_PAID',
      order: {
        order_invoice_number: 'COURTLY-apikey',
        order_status: 'CAPTURED',
        order_amount: '1',
      },
      transaction: { transaction_amount: '1', transaction_id: 'tx' },
    };
    const out = await handleWebhook(body, {
      authorization: 'Apikey test-secret',
    });
    expect(out).toEqual({ success: true });
  });

  it('accepts IPN without header khi SEPAY_IPN_ALLOW_MISSING_SECRET', async () => {
    env.SEPAY_IPN_ALLOW_MISSING_SECRET = true;
    mocks.paymentFindFirst.mockResolvedValue(null);
    const body = {
      notification_type: 'ORDER_PAID',
      order: {
        order_invoice_number: 'COURTLY-nohdr',
        order_status: 'CAPTURED',
        order_amount: '1',
      },
      transaction: { transaction_amount: '1', transaction_id: 'tx' },
    };
    const out = await handleWebhook(body, {});
    expect(out).toEqual({ success: true });
  });

  it('accepts X-Secret-Key with surrounding whitespace', async () => {
    mocks.paymentFindFirst.mockResolvedValue(null);
    const body = {
      notification_type: 'ORDER_PAID',
      order: {
        order_invoice_number: 'COURTLY-x',
        order_status: 'CAPTURED',
        order_amount: '1',
      },
      transaction: { transaction_amount: '1', transaction_id: 'tx' },
    };
    const out = await handleWebhook(body, '  test-secret  ');
    expect(out).toEqual({ success: true });
  });

  it('chấp nhận SEPAY_IPN_SECRET_KEY khi chỉ cấu hình key IPN', async () => {
    env.SEPAY_SECRET_KEY = undefined;
    env.SEPAY_IPN_SECRET_KEY = 'ipn-only';
    mocks.paymentFindFirst.mockResolvedValue(null);
    const body = {
      notification_type: 'ORDER_PAID',
      order: {
        order_invoice_number: 'COURTLY-y',
        order_status: 'CAPTURED',
        order_amount: '1',
      },
      transaction: { transaction_amount: '1', transaction_id: 'tx' },
    };
    await expect(handleWebhook(body, 'test-secret')).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    const out = await handleWebhook(body, 'ipn-only');
    expect(out).toEqual({ success: true });
  });

  it('returns success when invoice unknown', async () => {
    mocks.paymentFindFirst.mockResolvedValue(null);
    const body = {
      notification_type: 'ORDER_PAID',
      order: {
        order_invoice_number: 'COURTLY-unknown',
        order_status: 'CAPTURED',
        order_amount: '100000',
      },
      transaction: {
        transaction_amount: '100000',
        transaction_id: 'tx1',
      },
    };
    const out = await handleWebhook(body, 'test-secret');
    expect(out).toEqual({ success: true });
    expect(mocks.paymentFindFirst).toHaveBeenCalled();
  });
});
