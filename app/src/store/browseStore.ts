// How the user looks at the dictionary: order and filters of each section (domain/wordBrowse.ts).
// The order is remembered; the filters last until the app is closed, or some words would seem lost.

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { NO_FILTERS, ORDERS, type BrowseSection, type WordFilters, type WordOrder } from '@/domain/wordBrowse';

import { persistStorage } from './persistStorage';

type BrowseState = {
  orders: Record<BrowseSection, WordOrder>;
  filters: Record<BrowseSection, WordFilters>;
  setOrder: (section: BrowseSection, order: WordOrder) => void;
  setFilters: (section: BrowseSection, filters: Partial<WordFilters>) => void;
  clearFilters: (section: BrowseSection) => void;
};

export const useBrowseStore = create<BrowseState>()(
  persist(
    (set) => ({
      orders: { all: ORDERS.all[0], mistakes: ORDERS.mistakes[0] },
      filters: { all: NO_FILTERS, mistakes: NO_FILTERS },
      setOrder: (section, order) => set((state) => ({ orders: { ...state.orders, [section]: order } })),
      setFilters: (section, filters) =>
        set((state) => ({ filters: { ...state.filters, [section]: { ...state.filters[section], ...filters } } })),
      clearFilters: (section) => set((state) => ({ filters: { ...state.filters, [section]: NO_FILTERS } })),
    }),
    { name: 'dictionary-view', version: 1, storage: persistStorage, partialize: ({ orders }) => ({ orders }) }
  )
);
