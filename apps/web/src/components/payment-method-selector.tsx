'use client';

import { QrCode } from '@phosphor-icons/react'

const METHODS = [
  {
    value: 'BANK_TRANSFER',
    label: 'Chuyển khoản ngân hàng',
    sub: 'Quét mã VietQR bằng app ngân hàng',
    logo: null,
    icon: <QrCode size={24} className="text-primary" />,
  },
  {
    value: 'MOMO',
    label: 'Ví MoMo',
    sub: 'Thanh toán qua ví MoMo',
    logo: 'https://developers.momo.vn/v3/assets/images/square-8c08a00f550e40a2efafea4a005b1232.png',
    icon: null,
  },
  {
    value: 'ZALOPAY',
    label: 'ZaloPay',
    sub: 'Thanh toán qua ví ZaloPay',
    logo: 'https://cdn.haitrieu.com/wp-content/uploads/2022/10/Logo-ZaloPay-Square.png',
    icon: null,
  },
  {
    value: 'VNPAY',
    label: 'VNPAY',
    sub: 'Thanh toán qua VNPAY',
    logo: 'https://cdn.haitrieu.com/wp-content/uploads/2022/10/Icon-VNPAY-QR.png',
    icon: null,
  },
  {
    value: 'SHOPEE_PAY',
    label: 'ShopeePay',
    sub: 'Thanh toán qua ví ShopeePay',
    logo: 'https://cdn.haitrieu.com/wp-content/uploads/2022/10/Logo-ShopeePay-V.png',
    icon: null,
  },
] as const;

export type PaymentMethod = (typeof METHODS)[number]['value'];

interface PaymentMethodSelectorProps {
  value: PaymentMethod | null;
  onChange: (method: PaymentMethod) => void;
}

export function PaymentMethodSelector({ value, onChange }: PaymentMethodSelectorProps) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">
        Phương thức thanh toán
      </label>
      <div className="flex flex-col gap-2">
        {METHODS.map((method) => {
          const selected = value === method.value;
          return (
            <button
              key={method.value}
              type="button"
              onClick={() => onChange(method.value)}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition-all active:scale-[0.98] ${
                selected
                  ? 'border-primary bg-primary/5 shadow-[0_0_0_1px_var(--color-primary)]'
                  : 'border-grey-100 bg-white hover:border-grey-300'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  selected ? 'border-primary' : 'border-grey-300'
                }`}
              >
                {selected && <div className="w-2.5 h-2.5 rounded-full bg-primary" />}
              </div>
              {method.logo ? (
                <img src={method.logo} alt={method.label} className="w-8 h-8 rounded-lg object-contain shrink-0" />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  {method.icon}
                </div>
              )}
              <div className="flex flex-col items-start min-w-0">
                <span className="text-sm font-medium text-grey-900">{method.label}</span>
                <span className="text-xs text-grey-400 truncate">{method.sub}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
