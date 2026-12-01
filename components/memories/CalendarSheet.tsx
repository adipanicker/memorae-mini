import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radii } from "../../constants/theme";
import type { SelectedDay } from "../../hooks/useMemoriesMonth";
import {
  fetchMonthDaySummary,
  type DaySummary,
} from "../../lib/api/memoriesList";
import { CalendarGrid } from "../calendar/CalendarGrid";

const MAX_MONTHS_BACK = 24;

interface CalendarSheetProps {
  visible: boolean;
  initialYear: number;
  initialMonth: number;
  selectedDay: SelectedDay | null;
  onClose: () => void;
  onSelectDay: (day: SelectedDay) => void;
}

export function CalendarSheet({
  visible,
  initialYear,
  initialMonth,
  selectedDay,
  onClose,
  onSelectDay,
}: CalendarSheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {visible ? (
        <CalendarSheetContent
          initialYear={initialYear}
          initialMonth={initialMonth}
          selectedDay={selectedDay}
          onClose={onClose}
          onSelectDay={onSelectDay}
        />
      ) : null}
    </Modal>
  );
}

function CalendarSheetContent({
  initialYear,
  initialMonth,
  selectedDay,
  onClose,
  onSelectDay,
}: Omit<CalendarSheetProps, "visible">) {
  const insets = useSafeAreaInsets();

  const [viewYear, setViewYear] = useState(
    selectedDay ? selectedDay.year : initialYear,
  );
  const [viewMonth, setViewMonth] = useState(
    selectedDay ? selectedDay.month : initialMonth,
  );
  const [summary, setSummary] = useState<Record<number, DaySummary>>({});
  const [summaryError, setSummaryError] = useState(false);
  const [dotsLoaded, setDotsLoaded] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const requestIdRef = useRef(0);

  useEffect(() => {
    const reqId = ++requestIdRef.current;

    fetchMonthDaySummary({ year: viewYear, month: viewMonth })
      .then((map) => {
        if (reqId !== requestIdRef.current) return;
        setSummary(map);
        setSummaryError(false);
        setDotsLoaded(true);
      })
      .catch(() => {
        if (reqId !== requestIdRef.current) return;
        setSummary({});
        setSummaryError(true);
        setDotsLoaded(false);
      });
  }, [viewYear, viewMonth, retryCount]);

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();
  const todayDate = now.getDate();

  const minDate = useMemo(
    () => new Date(todayYear, todayMonth - MAX_MONTHS_BACK, 1),
    [todayYear, todayMonth],
  );
  const maxDate = useMemo(
    () => new Date(todayYear, todayMonth, todayDate),
    [todayYear, todayMonth, todayDate],
  );

  const isCurrentMonth = viewYear === todayYear && viewMonth === todayMonth;

  const { dotsByDay, countsByDay } = useMemo(() => {
    const dots: Record<number, string[]> = {};
    const counts: Record<number, number> = {};
    for (const [dayStr, info] of Object.entries(summary)) {
      const dayNum = Number(dayStr);
      dots[dayNum] = info.types;
      counts[dayNum] = info.count;
    }
    return { dotsByDay: dots, countsByDay: counts };
  }, [summary]);

  const handleChangeMonth = (y: number, m: number) => {
    setDotsLoaded(false);
    setSummaryError(false);
    setViewYear(y);
    setViewMonth(m);
  };

  const jumpToToday = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    handleChangeMonth(todayYear, todayMonth);
  };

  return (
    <View style={styles.modalRoot}>
      <BlurView intensity={36} tint="dark" style={StyleSheet.absoluteFill}>
        <Pressable style={styles.backdrop} onPress={onClose} />
      </BlurView>

      <View
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom, 16) + 8 },
        ]}
      >
        <View style={styles.handle} />

        {/* Top controls */}
        <View style={styles.topActions}>
          {!isCurrentMonth ? (
            <Pressable onPress={jumpToToday} hitSlop={8}>
              <Text style={styles.todayText}>Today</Text>
            </Pressable>
          ) : (
            <View />
          )}
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityLabel="Close calendar"
            style={styles.closeButton}
          >
            <Ionicons name="close" size={18} color={colors.textDim} />
          </Pressable>
        </View>

        <CalendarGrid
          year={viewYear}
          month={viewMonth}
          onChangeMonth={handleChangeMonth}
          selected={
            selectedDay
              ? { y: selectedDay.year, m: selectedDay.month, d: selectedDay.day }
              : null
          }
          onSelectDay={(y, m, d) => {
            onSelectDay({ year: y, month: m, day: d });
            onClose();
          }}
          minDate={minDate}
          maxDate={maxDate}
          dotsByDay={dotsByDay}
          countsByDay={countsByDay}
          dotsReady={dotsLoaded}
          dimEmptyDays
          hideDisabledNextArrow
        />

        {summaryError ? (
          <View style={styles.errorRow}>
            <Text style={styles.errorText}>Couldn&apos;t load dots</Text>
            <Pressable
              onPress={() => {
                setSummaryError(false);
                setRetryCount((c) => c + 1);
              }}
              hitSlop={8}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(7, 6, 13, 0.55)",
  },
  sheet: {
    backgroundColor: "rgba(18, 16, 34, 0.96)",
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 10,
  },
  handle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    marginBottom: 2,
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 30,
  },
  todayText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.primaryGlow,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingTop: 2,
  },
  errorText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textDim,
  },
  retryText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.primaryGlow,
  },
});
