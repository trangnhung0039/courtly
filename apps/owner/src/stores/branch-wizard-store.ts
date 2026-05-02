import { create } from 'zustand';

interface BranchWizardState {
  step: number;
  branchId: string | null;
  isLoading: boolean;
  error: string | null;
  setStep: (step: number) => void;
  setBranchId: (id: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const useBranchWizardStore = create<BranchWizardState>((set) => ({
  step: 0,
  branchId: null,
  isLoading: false,
  error: null,

  setStep: (step) => set({ step }),
  setBranchId: (id) => set({ branchId: id }),
  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),
  reset: () => set({ step: 0, branchId: null, isLoading: false, error: null }),
}));
