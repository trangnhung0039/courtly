'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SpinnerGap } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { useVerificationStore } from '@/stores/verification-store';
import { OwnerSelect } from '@/components/owner-select';
import { StepIndicator } from '@/components/step-indicator';
import { PhotoUploader } from '@/components/photo-uploader';
import { toast } from '@/hooks/use-toast';

const STEP_LABELS = ['Thông tin cá nhân', 'Giấy tờ', 'Ảnh cơ sở', 'Xác nhận'];

const VN_CITIES = [
  'Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Hải Phòng', 'Cần Thơ',
  'Biên Hòa', 'Huế', 'Nha Trang', 'Đà Lạt', 'Vũng Tàu',
  'Bắc Ninh', 'Thái Nguyên', 'Nam Định', 'Vinh', 'Quy Nhơn',
  'Buôn Ma Thuột', 'Thanh Hóa', 'Hạ Long', 'Long Xuyên', 'Mỹ Tho',
];

const INPUT_CLASS =
  'w-full h-12 rounded-xl px-3 border border-grey-100 bg-white text-grey-900 ' +
  'placeholder:text-grey-400 focus:outline-none focus:ring-2 focus:ring-primary/30 ' +
  'focus:border-primary transition-colors';

const BTN_PRIMARY =
  'bg-primary text-white hover:bg-primary-pressed h-12 rounded-xl font-bold px-6 ' +
  'transition-colors disabled:opacity-50 flex items-center gap-2';

const BTN_SECONDARY =
  'border border-grey-100 text-grey-500 hover:bg-grey-50 h-12 rounded-xl font-bold ' +
  'px-6 transition-colors flex items-center gap-2';

type FieldError = Record<string, string>;

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="text-sm font-medium text-grey-500 mb-1.5 block">{children}</label>;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-red mt-1">{message}</p>;
}

function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col">
      <FieldLabel>{label}</FieldLabel>
      {children}
      <FieldError message={error} />
    </div>
  );
}

export default function VerificationPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { currentStep, formData, setStep, updateFormData, reset } = useVerificationStore();
  const [submitting, setSubmitting] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [errors, setErrors] = useState<FieldError>({});

  useEffect(() => {
    if (user?.status === 'ACTIVE') {
      router.replace('/dashboard');
      return;
    }
    if (user?.status === 'PENDING') {
      router.replace('/verification/status');
      return;
    }
    async function checkExisting() {
      const res = await api('/api/v1/owner/verification');
      if (res.ok) {
        const json = await res.json();
        const v = json.data;
        if (v?.status === 'PENDING') {
          router.replace('/verification/status');
          return;
        }
        if (v?.status === 'APPROVED') {
          router.replace('/dashboard');
          return;
        }
        if (v?.status === 'REVISION_REQUESTED') {
          setIsEditMode(true);
          updateFormData({
            owner_name: v.owner_name ?? '',
            phone: v.phone ?? '',
            email: v.email ?? user?.email ?? '',
            agreed_terms: true,
            agreed_accuracy: true,
            id_type: v.id_type ?? 'CCCD',
            id_card_number: v.id_card_number ?? '',
            id_card_issued_date: v.id_card_issued_date?.slice(0, 10) ?? '',
            id_card_issued_place: v.id_card_issued_place ?? '',
            id_card_front_url: v.id_card_front_url ?? '',
            id_card_back_url: v.id_card_back_url ?? '',
            court_photo_overview: v.court_photo_overview ?? '',
            court_photo_signage: v.court_photo_signage ?? '',
            court_photo_playing: v.court_photo_playing ?? '',
            court_photo_exterior: v.court_photo_exterior ?? '',
            branch_name: v.branch_name ?? '',
            address: v.address ?? '',
            district: v.district ?? '',
            city: v.city ?? '',
            google_maps_link: v.google_maps_link ?? '',
          });
        }
      }
    }
    if (!formData.email && user?.email) {
      updateFormData({ email: user.email });
    }
    checkExisting();
  // only run once on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function validateStep(step: number): FieldError {
    const errs: FieldError = {};
    const d = formData;

    if (step === 0) {
      if (!d.owner_name?.trim()) errs.owner_name = 'Vui lòng nhập tên chủ sân';
      if (!d.phone?.trim()) errs.phone = 'Vui lòng nhập số điện thoại';
      if (!d.email?.trim()) errs.email = 'Vui lòng nhập email';
      if (!d.agreed_terms) errs.agreed_terms = 'Vui lòng đồng ý điều khoản';
      if (!d.agreed_accuracy) errs.agreed_accuracy = 'Vui lòng xác nhận thông tin';
    } else if (step === 1) {
      if (!d.id_card_number?.trim()) errs.id_card_number = 'Vui lòng nhập số giấy tờ';
      if (!d.id_card_issued_date) errs.id_card_issued_date = 'Vui lòng nhập ngày cấp';
      if (!d.id_card_issued_place?.trim()) errs.id_card_issued_place = 'Vui lòng nhập nơi cấp';
      if (!d.id_card_front_url) errs.id_card_front_url = 'Vui lòng tải ảnh mặt trước';
      if (!d.id_card_back_url) errs.id_card_back_url = 'Vui lòng tải ảnh mặt sau';
    } else if (step === 2) {
      if (!d.court_photo_overview) errs.court_photo_overview = 'Vui lòng tải ảnh tổng quan';
      if (!d.court_photo_signage) errs.court_photo_signage = 'Vui lòng tải ảnh biển hiệu';
      if (!d.court_photo_playing) errs.court_photo_playing = 'Vui lòng tải ảnh sân chơi';
      if (!d.court_photo_exterior) errs.court_photo_exterior = 'Vui lòng tải ảnh mặt ngoài';
    } else if (step === 3) {
      if (!d.branch_name?.trim()) errs.branch_name = 'Vui lòng nhập tên cơ sở';
      if (!d.address?.trim()) errs.address = 'Vui lòng nhập địa chỉ';
      if (!d.district?.trim()) errs.district = 'Vui lòng nhập quận/huyện';
      if (!d.city) errs.city = 'Vui lòng chọn tỉnh/thành phố';
    }

    return errs;
  }

  function handleNext() {
    const errs = validateStep(currentStep);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setStep(currentStep + 1);
  }

  function handleBack() {
    setErrors({});
    setStep(currentStep - 1);
  }

  async function handleSubmit() {
    const errs = validateStep(3);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setSubmitting(true);

    try {
      const method = isEditMode ? 'PUT' : 'POST';
      const res = await api('/api/v1/owner/verification', {
        method,
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        reset();
        router.push('/verification/status');
      } else {
        const json = await res.json();
        toast.error(json.error?.message || 'Nộp hồ sơ thất bại, thử lại sau');
      }
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-grey-900">Xác minh cơ sở</h1>
        <p className="text-sm text-grey-400 mt-1">
          Hoàn thành thông tin để bắt đầu nhận đặt sân
        </p>
      </div>

      <StepIndicator steps={STEP_LABELS} currentStep={currentStep} />

      <div className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-6">
        {currentStep === 0 && (
          <Step0 formData={formData} errors={errors} onChange={updateFormData} />
        )}
        {currentStep === 1 && (
          <Step1 formData={formData} errors={errors} onChange={updateFormData} />
        )}
        {currentStep === 2 && (
          <Step2 formData={formData} errors={errors} onChange={updateFormData} />
        )}
        {currentStep === 3 && (
          <Step3
            formData={formData}
            errors={errors}
            onChange={updateFormData}
            submitting={submitting}
            onSubmit={handleSubmit}
          />
        )}
      </div>

      {currentStep < 3 && (
        <div className="flex justify-between gap-3">
          {currentStep > 0 ? (
            <button type="button" onClick={handleBack} className={BTN_SECONDARY}>
              Quay lại
            </button>
          ) : (
            <div />
          )}
          <button type="button" onClick={handleNext} className={BTN_PRIMARY}>
            Tiếp tục
          </button>
        </div>
      )}

      {currentStep === 3 && (
        <div className="flex justify-between gap-3">
          <button type="button" onClick={handleBack} className={BTN_SECONDARY}>
            Quay lại
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className={BTN_PRIMARY}
          >
            {submitting && <SpinnerGap size={18} className="animate-spin" />}
            {submitting ? 'Đang nộp...' : 'Nộp hồ sơ'}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Step 0: Owner Info ───────────────────────────────────────────────────────

function Step0({
  formData,
  errors,
  onChange,
}: {
  formData: Partial<ReturnType<typeof useVerificationStore.getState>['formData']>;
  errors: FieldError;
  onChange: (d: Partial<ReturnType<typeof useVerificationStore.getState>['formData']>) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-bold text-grey-900">Thông tin chủ sân</h2>

      <FormField label="Tên chủ sân" error={errors.owner_name}>
        <input
          type="text"
          value={formData.owner_name ?? ''}
          onChange={(e) => onChange({ owner_name: e.target.value })}
          placeholder="Nguyễn Văn A"
          className={INPUT_CLASS}
        />
      </FormField>

      <FormField label="Số điện thoại" error={errors.phone}>
        <input
          type="tel"
          value={formData.phone ?? ''}
          onChange={(e) => onChange({ phone: e.target.value })}
          placeholder="0901234567"
          className={INPUT_CLASS}
        />
      </FormField>

      <FormField label="Email liên hệ" error={errors.email}>
        <input
          type="email"
          value={formData.email ?? ''}
          onChange={(e) => onChange({ email: e.target.value })}
          placeholder="email@example.com"
          className={INPUT_CLASS}
        />
      </FormField>

      <div className="flex flex-col gap-3 pt-1">
        <CheckboxField
          id="agreed_terms"
          label="Tôi đồng ý điều khoản sử dụng"
          checked={formData.agreed_terms ?? false}
          onChange={(v) => onChange({ agreed_terms: v })}
          error={errors.agreed_terms}
        />
        <CheckboxField
          id="agreed_accuracy"
          label="Tôi xác nhận thông tin chính xác"
          checked={formData.agreed_accuracy ?? false}
          onChange={(v) => onChange({ agreed_accuracy: v })}
          error={errors.agreed_accuracy}
        />
      </div>
    </div>
  );
}

// ─── Step 1: ID Documents ─────────────────────────────────────────────────────

function Step1({
  formData,
  errors,
  onChange,
}: {
  formData: Partial<ReturnType<typeof useVerificationStore.getState>['formData']>;
  errors: FieldError;
  onChange: (d: Partial<ReturnType<typeof useVerificationStore.getState>['formData']>) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-bold text-grey-900">Giấy tờ tùy thân</h2>

      <div className="flex flex-col gap-2">
        <FieldLabel>Loại giấy tờ</FieldLabel>
        <div className="flex gap-4">
          {(['CCCD', 'BUSINESS_LICENSE'] as const).map((type) => (
            <label
              key={type}
              className="flex items-center gap-2 cursor-pointer"
            >
              <input
                type="radio"
                name="id_type"
                value={type}
                checked={formData.id_type === type}
                onChange={() => onChange({ id_type: type })}
                className="w-4 h-4 accent-primary"
              />
              <span className="text-sm font-medium text-grey-900">
                {type === 'CCCD' ? 'CCCD' : 'Giấy phép kinh doanh'}
              </span>
            </label>
          ))}
        </div>
      </div>

      <FormField label="Số giấy tờ" error={errors.id_card_number}>
        <input
          type="text"
          value={formData.id_card_number ?? ''}
          onChange={(e) => onChange({ id_card_number: e.target.value })}
          placeholder="0123456789"
          className={INPUT_CLASS}
        />
      </FormField>

      <FormField label="Ngày cấp" error={errors.id_card_issued_date}>
        <input
          type="date"
          value={formData.id_card_issued_date ?? ''}
          onChange={(e) => onChange({ id_card_issued_date: e.target.value })}
          className={INPUT_CLASS}
        />
      </FormField>

      <FormField label="Nơi cấp" error={errors.id_card_issued_place}>
        <input
          type="text"
          value={formData.id_card_issued_place ?? ''}
          onChange={(e) => onChange({ id_card_issued_place: e.target.value })}
          placeholder="Cục Cảnh sát QLHC về TTXH"
          className={INPUT_CLASS}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <PhotoUploader
            label="Ảnh mặt trước"
            description="Chụp rõ thông tin trên giấy tờ"
            value={formData.id_card_front_url ?? ''}
            onChange={(url) => onChange({ id_card_front_url: url })}
            onRemove={() => onChange({ id_card_front_url: '' })}
          />
          <FieldError message={errors.id_card_front_url} />
        </div>
        <div>
          <PhotoUploader
            label="Ảnh mặt sau"
            description="Chụp rõ thông tin trên giấy tờ"
            value={formData.id_card_back_url ?? ''}
            onChange={(url) => onChange({ id_card_back_url: url })}
            onRemove={() => onChange({ id_card_back_url: '' })}
          />
          <FieldError message={errors.id_card_back_url} />
        </div>
      </div>
    </div>
  );
}

// ─── Step 2: Court Photos ─────────────────────────────────────────────────────

function Step2({
  formData,
  errors,
  onChange,
}: {
  formData: Partial<ReturnType<typeof useVerificationStore.getState>['formData']>;
  errors: FieldError;
  onChange: (d: Partial<ReturnType<typeof useVerificationStore.getState>['formData']>) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-bold text-grey-900">Ảnh cơ sở</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <PhotoUploader
            label="Ảnh tổng quan"
            description="Chụp toàn cảnh cơ sở từ xa"
            value={formData.court_photo_overview ?? ''}
            onChange={(url) => onChange({ court_photo_overview: url })}
            onRemove={() => onChange({ court_photo_overview: '' })}
          />
          <FieldError message={errors.court_photo_overview} />
        </div>
        <div>
          <PhotoUploader
            label="Ảnh biển hiệu"
            description="Chụp biển hiệu/tên cơ sở"
            value={formData.court_photo_signage ?? ''}
            onChange={(url) => onChange({ court_photo_signage: url })}
            onRemove={() => onChange({ court_photo_signage: '' })}
          />
          <FieldError message={errors.court_photo_signage} />
        </div>
        <div>
          <PhotoUploader
            label="Ảnh sân chơi"
            description="Chụp bên trong sân cầu lông"
            value={formData.court_photo_playing ?? ''}
            onChange={(url) => onChange({ court_photo_playing: url })}
            onRemove={() => onChange({ court_photo_playing: '' })}
          />
          <FieldError message={errors.court_photo_playing} />
        </div>
        <div>
          <PhotoUploader
            label="Ảnh mặt ngoài"
            description="Chụp mặt tiền cơ sở"
            value={formData.court_photo_exterior ?? ''}
            onChange={(url) => onChange({ court_photo_exterior: url })}
            onRemove={() => onChange({ court_photo_exterior: '' })}
          />
          <FieldError message={errors.court_photo_exterior} />
        </div>
      </div>
    </div>
  );
}

// ─── Step 3: Branch Info + Review ────────────────────────────────────────────

function Step3({
  formData,
  errors,
  onChange,
  submitting,
  onSubmit,
}: {
  formData: Partial<ReturnType<typeof useVerificationStore.getState>['formData']>;
  errors: FieldError;
  onChange: (d: Partial<ReturnType<typeof useVerificationStore.getState>['formData']>) => void;
  submitting: boolean;
  onSubmit: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-bold text-grey-900">Thông tin cơ sở & Xác nhận</h2>

      <FormField label="Tên cơ sở" error={errors.branch_name}>
        <input
          type="text"
          value={formData.branch_name ?? ''}
          onChange={(e) => onChange({ branch_name: e.target.value })}
          placeholder="Sân Cầu Lông ABC"
          className={INPUT_CLASS}
        />
      </FormField>

      <FormField label="Địa chỉ" error={errors.address}>
        <input
          type="text"
          value={formData.address ?? ''}
          onChange={(e) => onChange({ address: e.target.value })}
          placeholder="123 Đường Lê Lợi"
          className={INPUT_CLASS}
        />
      </FormField>

      <div className="grid grid-cols-2 gap-4">
        <FormField label="Quận/Huyện" error={errors.district}>
          <input
            type="text"
            value={formData.district ?? ''}
            onChange={(e) => onChange({ district: e.target.value })}
            placeholder="Quận 1"
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField label="Tỉnh/Thành phố" error={errors.city}>
          <OwnerSelect
            value={formData.city ?? ''}
            onChange={(v) => onChange({ city: v })}
            options={VN_CITIES.map((city) => ({ value: city, label: city }))}
            placeholder="Chọn thành phố"
            triggerClassName={`${INPUT_CLASS} flex items-center justify-between gap-2`}
            aria-invalid={!!errors.city}
          />
        </FormField>
      </div>

      <FormField label="Liên kết Google Maps (tùy chọn)" error={errors.google_maps_link}>
        <input
          type="url"
          value={formData.google_maps_link ?? ''}
          onChange={(e) => onChange({ google_maps_link: e.target.value })}
          placeholder="https://maps.google.com/..."
          className={INPUT_CLASS}
        />
      </FormField>

      {/* Review Summary */}
      <div className="border-t border-grey-100 pt-5 flex flex-col gap-4">
        <h3 className="text-base font-bold text-grey-900">Xem lại thông tin</h3>

        <ReviewSection title="Thông tin chủ sân">
          <ReviewRow label="Tên chủ sân" value={formData.owner_name} />
          <ReviewRow label="Số điện thoại" value={formData.phone} />
          <ReviewRow label="Email" value={formData.email} />
        </ReviewSection>

        <ReviewSection title="Giấy tờ tùy thân">
          <ReviewRow
            label="Loại giấy tờ"
            value={formData.id_type === 'CCCD' ? 'CCCD' : 'Giấy phép kinh doanh'}
          />
          <ReviewRow label="Số giấy tờ" value={formData.id_card_number} />
          <ReviewRow label="Ngày cấp" value={formData.id_card_issued_date} />
          <ReviewRow label="Nơi cấp" value={formData.id_card_issued_place} />
          <ReviewRow
            label="Ảnh mặt trước"
            value={formData.id_card_front_url ? 'Đã tải lên' : undefined}
          />
          <ReviewRow
            label="Ảnh mặt sau"
            value={formData.id_card_back_url ? 'Đã tải lên' : undefined}
          />
        </ReviewSection>

        <ReviewSection title="Ảnh cơ sở">
          <ReviewRow
            label="Ảnh tổng quan"
            value={formData.court_photo_overview ? 'Đã tải lên' : undefined}
          />
          <ReviewRow
            label="Ảnh biển hiệu"
            value={formData.court_photo_signage ? 'Đã tải lên' : undefined}
          />
          <ReviewRow
            label="Ảnh sân chơi"
            value={formData.court_photo_playing ? 'Đã tải lên' : undefined}
          />
          <ReviewRow
            label="Ảnh mặt ngoài"
            value={formData.court_photo_exterior ? 'Đã tải lên' : undefined}
          />
        </ReviewSection>

        <ReviewSection title="Thông tin cơ sở">
          <ReviewRow label="Tên cơ sở" value={formData.branch_name} />
          <ReviewRow label="Địa chỉ" value={formData.address} />
          <ReviewRow label="Quận/Huyện" value={formData.district} />
          <ReviewRow label="Thành phố" value={formData.city} />
          {formData.google_maps_link && (
            <ReviewRow label="Google Maps" value={formData.google_maps_link} />
          )}
        </ReviewSection>
      </div>
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function CheckboxField({
  id,
  label,
  checked,
  onChange,
  error,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  error?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex items-start gap-2.5 cursor-pointer">
        <div
          className={`w-5 h-5 rounded-[5px] border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
            checked
              ? 'bg-grey-900 border-grey-900'
              : 'bg-white border-grey-100'
          }`}
          onClick={() => onChange(!checked)}
        >
          {checked && (
            <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
              <path
                d="M1 4L3.5 6.5L9 1"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>
        <span
          className="text-sm text-grey-900 select-none"
          onClick={() => onChange(!checked)}
        >
          {label}
        </span>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only"
        />
      </label>
      {error && <p className="text-xs text-red mt-1 ml-7">{error}</p>}
    </div>
  );
}

function ReviewSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-grey-25 rounded-xl p-4 flex flex-col gap-2">
      <p className="text-xs font-bold text-grey-400 uppercase tracking-wide">{title}</p>
      {children}
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex justify-between gap-2 text-sm">
      <span className="text-grey-400">{label}</span>
      <span className="text-grey-900 font-medium text-right">{value || '—'}</span>
    </div>
  );
}
