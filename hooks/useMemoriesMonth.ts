import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchMemoriesForMonth,
  fetchMemoriesInRange,
  type MemoryListItem,
  type MemoryReminderRef,
} from "../lib/api/memoriesList";

export interface MemoriesFilter {
  typeCode: string | null;
  onlyRemember: boolean;
}

export interface SelectedDay {
  year: number;
  month: number;
  day: number;
}

export function useMemoriesMonth() {
  const [period, setPeriod] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const [selectedDay, setSelectedDay] = useState<SelectedDay | null>(null);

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
        const rows = selectedDay
          ? await fetchMemoriesInRange({
              from: new Date(
                selectedDay.year,
                selectedDay.month,
                selectedDay.day,
                0,
                0,
                0,
                0,
              ),
              to: new Date(
                selectedDay.year,
                selectedDay.month,
                selectedDay.day + 1,
                0,
                0,
                0,
                0,
              ),
              typeCode: filter.typeCode,
              onlyRemember: filter.onlyRemember,
            })
          : await fetchMemoriesForMonth({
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
    [
      period.year,
      period.month,
      selectedDay,
      filter.typeCode,
      filter.onlyRemember,
    ],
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

  const silentRefresh = useCallback(() => load("silent"), [load]);

  const patchReminder = useCallback(
    (memoryId: number, reminderId: number, patch: Partial<MemoryReminderRef>) => {
      setData((prev) =>
        prev.map((item) => {
          if (item.id !== memoryId) return item;
          return {
            ...item,
            reminders: item.reminders.map((r) =>
              r.id === reminderId ? { ...r, ...patch } : r,
            ),
          };
        }),
      );
    },
    [],
  );

  const setMonthYear = useCallback((year: number, month: number) => {
    setSelectedDay(null);
    setPeriod({ year, month });
  }, []);

  const selectDay = useCallback((day: SelectedDay) => {
    setSelectedDay(day);
    setPeriod({ year: day.year, month: day.month });
  }, []);

  const clearSelectedDay = useCallback(() => {
    setSelectedDay(null);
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
    selectedDay,
    filter,
    data,
    loading,
    refreshing,
    error,
    refresh,
    silentRefresh,
    patchReminder,
    setMonthYear,
    selectDay,
    clearSelectedDay,
    selectType,
    selectRemember,
    clearFilter,
  };
}
