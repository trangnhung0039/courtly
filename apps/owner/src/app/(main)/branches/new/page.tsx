'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { SpinnerGap } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { useBranchWizardStore } from '@/stores/branch-wizard-store';
import { StepIndicator } from '@/components/step-indicator';
import { StepBasic } from '@/components/branch-wizard/step-basic';
import { StepAddress } from '@/components/branch-wizard/step-address';
import { StepCourts } from '@/components/branch-wizard/step-courts';
import { StepConfirm } from '@/components/branch-wizard/step-confirm';

const STEP_LABELS = ['Thông tin', 'Địa chỉ', 'Sân & Giá', 'Xác nhận'];

export default function NewBranchPage() {
  const searchParams = useSearchParams();
  const draftId = searchParams.get('draft');
  const { step, branchId, isLoading, setStep, setBranchId, setLoading, reset } =
    useBranchWizardStore();

  useEffect(() => {
    reset();

    async function loadDraft(id: string) {
      setLoading(true);
      try {
        const res = await api(`/api/v1/branches/${id}/draft`);
        const json = await res.json();
        if (res.ok) {
          setBranchId(id);
          const wizardStep = json.data?.wizard_step;
          if (typeof wizardStep === 'number' && wizardStep > 0) {
            setStep(Math.min(wizardStep, 3));
          }
        }
      } finally {
        setLoading(false);
      }
    }

    if (draftId) {
      void loadDraft(draftId);
    }
  // run once on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <SpinnerGap size={28} className="text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-grey-900">Thêm cơ sở mới</h1>
        <p className="text-sm text-grey-400 mt-1">
          Hoàn thành thông tin để bắt đầu nhận đặt sân
        </p>
      </div>

      <StepIndicator steps={STEP_LABELS} currentStep={step} />

      <div className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-6">
        {step === 0 && (
          <StepBasic
            branchId={branchId}
            onComplete={(id) => {
              setBranchId(id);
              setStep(1);
            }}
          />
        )}
        {step === 1 && branchId && (
          <StepAddress
            branchId={branchId}
            onComplete={() => setStep(2)}
            onBack={() => setStep(0)}
          />
        )}
        {step === 2 && branchId && (
          <StepCourts
            branchId={branchId}
            onComplete={() => setStep(3)}
            onBack={() => setStep(1)}
          />
        )}
        {step === 3 && branchId && (
          <StepConfirm branchId={branchId} onBack={() => setStep(2)} />
        )}
      </div>
    </div>
  );
}
