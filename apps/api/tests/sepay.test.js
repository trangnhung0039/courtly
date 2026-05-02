import { describe, it, expect } from 'vitest';
import { mapCourtlyMethodToSepayPg } from '../src/lib/sepay.js';

describe('sepay (sepay-pg-node wrapper)', () => {
  it('mapCourtlyMethodToSepayPg maps BANK_TRANSFER', () => {
    expect(mapCourtlyMethodToSepayPg('BANK_TRANSFER')).toBe('BANK_TRANSFER');
  });

  it('mapCourtlyMethodToSepayPg maps ví to NAPAS_BANK_TRANSFER', () => {
    expect(mapCourtlyMethodToSepayPg('MOMO')).toBe('NAPAS_BANK_TRANSFER');
    expect(mapCourtlyMethodToSepayPg('ZALOPAY')).toBe('NAPAS_BANK_TRANSFER');
  });
});
