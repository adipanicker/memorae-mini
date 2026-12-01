import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchMemoriesForMonth,
  type MemoryListItem,
} from "../lib/api/memoriesList";

export interface MemoriesFilter {
  typeCode: string | null;
  onlyRemember: boolean;
}

export function useMemoriesMonth() {
  const [period, setPeriod] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const [filter, setFilter] = useState<MemoriesFilter>({
    typeCode: null,
    onlyRemember: false,
  });

  const [data, setData] = useState<MemoryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);

  const load = useCallback(
    async (mode: "initial" | "pull" | "silent" = "initial") => {
      const reqId = ++requestIdRef.current;

      if (mode === "pull") {
        setRefreshing(true);
      } else if (mode === "initial") {
        setLoading(true);
      }
      setError(null);

      try {
        const rows = await fetchMemoriesForMonth({
          year: period.year,
          month: period.month,
          typeCode: filter.typeCode,
          onlyRemember: filter.onlyRemember,
        });

        if (reqId !== requestIdRef.current) return;
        setData(rows);
        hasLoadedOnceRef.current = true;
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setError(
          err instanceof Error
            ? err.message
            : "Could not load memories. Please try again.",
        );
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [period.year, period.month, filter.typeCode, filter.onlyRemember],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (hasLoadedOnceRef.current) {
        void load("silent");
      }
    }, [load]),
  );

  const refresh = useCallback(
    (isPull = false) => load(isPull ? "pull" : "initial"),
    [load],
  );

  const setMonthYear = useCallback((year: number, month: number) => {
    setPeriod({ year, month });
  }, []);

  const selectType = useCallback((typeCode: string | null) => {
    setFilter({ typeCode, onlyRemember: false });
  }, []);

  const selectRemember = useCallback(() => {
    setFilter((prev) => ({
      typeCode: null,
      onlyRemember: !prev.onlyRemember,
    }));
  }, []);

  const clearFilter = useCallback(() => {
    setFilter({ typeCode: null, onlyRemember: false });
  }, []);

  return {
    year: period.year,
    month: period.month,
    filter,
    data,
    loading,
    refreshing,
    error,
    refresh,
    setMonthYear,
    selectType,
    selectRemember,
    clearFilter,
  };
}
