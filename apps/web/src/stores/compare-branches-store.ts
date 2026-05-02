import { create } from 'zustand';

export const MAX_COMPARE_BRANCHES = 4;
export const MIN_COMPARE_BRANCHES = 2;

interface CompareBranchesState {
  compareMode: boolean;
  ids: string[];
  setCompareMode: (on: boolean) => void;
  toggleId: (id: string) => void;
  removeId: (id: string) => void;
  clearIds: () => void;
  isSelected: (id: string) => boolean;
}

export const useCompareBranchesStore = create<CompareBranchesState>((set, get) => ({
  compareMode: false,
  ids: [],

  setCompareMode: (on) => set({ compareMode: on }),

  toggleId: (id) =>
    set((s) => {
      if (s.ids.includes(id)) {
        return { ids: s.ids.filter((x) => x !== id) };
      }
      if (s.ids.length >= MAX_COMPARE_BRANCHES) {
        return s;
      }
      return { ids: [...s.ids, id] };
    }),

  removeId: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),

  clearIds: () => set({ ids: [] }),

  isSelected: (id) => get().ids.includes(id),
}));
