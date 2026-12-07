import { create } from 'zustand';
import overtimeLimitApi from '../services/record_management/overtimeLimitApi';

// Daily OT hours limits of one year.
const useOvertimeLimitStore = create((set) => ({
  items:     [],
  isLoading: false,
  error:     null,

  fetchItems: async (year) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await overtimeLimitApi.getAll(year);
      set({ items: data.overtime_limits });
    } catch (error) {
      set({ error: error.response?.data?.message || 'Failed to load the OT hours limits.' });
    } finally {
      set({ isLoading: false });
    }
  },
}));

export default useOvertimeLimitStore;
