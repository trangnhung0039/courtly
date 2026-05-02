import { create } from 'zustand';

export interface VerificationFormData {
  owner_name?: string;
  phone?: string;
  email?: string;
  agreed_terms: boolean;
  agreed_accuracy: boolean;
  id_type: 'CCCD' | 'BUSINESS_LICENSE';
  id_card_number?: string;
  id_card_issued_date?: string;
  id_card_issued_place?: string;
  id_card_front_url?: string;
  id_card_back_url?: string;
  court_photo_overview?: string;
  court_photo_signage?: string;
  court_photo_playing?: string;
  court_photo_exterior?: string;
  branch_name?: string;
  address?: string;
  district?: string;
  city?: string;
  google_maps_link?: string;
}

interface VerificationState {
  currentStep: number;
  formData: Partial<VerificationFormData>;
  setStep: (step: number) => void;
  updateFormData: (data: Partial<VerificationFormData>) => void;
  reset: () => void;
}

const DEFAULT_FORM_DATA: Partial<VerificationFormData> = {
  id_type: 'CCCD',
  agreed_terms: false,
  agreed_accuracy: false,
};

export const useVerificationStore = create<VerificationState>((set) => ({
  currentStep: 0,
  formData: { ...DEFAULT_FORM_DATA },

  setStep: (step) => set({ currentStep: step }),

  updateFormData: (data) =>
    set((state) => ({
      formData: { ...state.formData, ...data },
    })),

  reset: () =>
    set({
      currentStep: 0,
      formData: { ...DEFAULT_FORM_DATA },
    }),
}));
