import { SePayPgClient } from 'sepay-pg-node';
import { env } from '../config/env.js';

/**
 * SDK chỉ hỗ trợ BANK_TRANSFER | NAPAS_BANK_TRANSFER.
 * Các phương thức ví map sang NAPAS (gần kênh QR/ví hơn).
 * @param {string} method
 * @returns {'BANK_TRANSFER' | 'NAPAS_BANK_TRANSFER'}
 */
export function mapCourtlyMethodToSepayPg(method) {
  if (method === 'BANK_TRANSFER') return 'BANK_TRANSFER';
  return 'NAPAS_BANK_TRANSFER';
}

/**
 * @returns {SePayPgClient}
 */
export function createSepayClient() {
  if (!env.SEPAY_MERCHANT_ID || !env.SEPAY_SECRET_KEY) {
    throw new Error('SePay credentials are not configured');
  }

  return new SePayPgClient({
    env: env.SEPAY_ENV === 'production' ? 'production' : 'sandbox',
    merchant_id: env.SEPAY_MERCHANT_ID,
    secret_key: env.SEPAY_SECRET_KEY,
  });
}
