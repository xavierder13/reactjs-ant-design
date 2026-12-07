import { useCallback, useEffect } from 'react';
import useOvertimeLimitStore from '../store/overtimeLimitStore';

// Fetches the given year's limits (refetches when the year changes).
const useOvertimeLimits = (year) => {
  const items      = useOvertimeLimitStore((state) => state.items);
  const isLoading  = useOvertimeLimitStore((state) => state.isLoading);
  const error      = useOvertimeLimitStore((state) => state.error);
  const fetchItems = useOvertimeLimitStore((state) => state.fetchItems);

  const refetch = useCallback(() => fetchItems(year), [fetchItems, year]);

  useEffect(() => { refetch(); }, [refetch]);

  return { items, isLoading, error, refetch };
};

export default useOvertimeLimits;
