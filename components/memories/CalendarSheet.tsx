import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radii } from "../../constants/theme";
import { getTypeColor } from "../../constants/typeColors";
import type { SelectedDay } from "../../hooks/useMemoriesMonth";
import {
  fetchMonthDaySummary,
  type DaySummary,
} from "../../lib/api/memoriesList";

const WEEK_STARTS_ON_MONDAY = true;
const MAX_MONTHS_BACK = 24;

const MONTHS_UPPER = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

const MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAY_HEADERS = WEEK_STARTS_ON_MONDAY
  ? ["M", "T", "W", "T", "F", "S", "S"]
  : ["S", "M", "T", "W", "T", "F", "S"];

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
  const { width: screenWidth } = useWindowDimensions();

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
  const dotsOpacity = useSharedValue(0);

  useEffect(() => {
    dotsOpacity.value = withTiming(dotsLoaded ? 1 : 0, {
      duration: dotsLoaded ? 240 : 0,
      easing: Easing.out(Easing.quad),
    });
  }, [dotsLoaded, dotsOpacity]);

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

  const dotsAnimatedStyle = useAnimatedStyle(() => ({
    opacity: dotsOpacity.value,
  }));

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();
  const todayDate = now.getDate();

  const currentAbs = todayYear * 12 + todayMonth;
  const viewAbs = viewYear * 12 + viewMonth;
  const canGoPrev = currentAbs - viewAbs < MAX_MONTHS_BACK;
  const canGoNext = viewAbs < currentAbs;
  const isCurrentMonth = viewYear === todayYear && viewMonth === todayMonth;

  const shiftMonth = (delta: number) => {
    if (delta < 0 && !canGoPrev) return;
    if (delta > 0 && !canGoNext) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const next = new Date(viewYear, viewMonth + delta, 1);
    setDotsLoaded(false);
    setSummaryError(false);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const jumpToToday = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDotsLoaded(false);
    setSummaryError(false);
    setViewYear(todayYear);
    setViewMonth(todayMonth);
  };

  const cells = useMemo(() => {
    const firstDayJs = new Date(viewYear, viewMonth, 1).getDay();
    const leadingBlanks = WEEK_STARTS_ON_MONDAY
      ? (firstDayJs + 6) % 7
      : firstDayJs;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const list: (number | null)[] = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      list.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      list.push(d);
    }
    while (list.length % 7 !== 0) {
      list.push(null);
    }
    return list;
  }, [viewYear, viewMonth]);

  const cellWidth = Math.floor((screenWidth - 40) / 7);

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

        {/* Month header */}
        <View style={styles.monthHeader}>
          <Pressable
            onPress={() => shiftMonth(-1)}
            disabled={!canGoPrev}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            style={[styles.arrowBtn, !canGoPrev && styles.arrowDisabled]}
          >
            <Ionicons name="chevron-back" size={18} color={colors.text} />
          </Pressable>

          <Text style={styles.monthTitle}>
            {MONTHS_UPPER[viewMonth]} {viewYear}
          </Text>

          <Pressable
            onPress={() => shiftMonth(1)}
            disabled={!canGoNext}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Next month"
            style={[styles.arrowBtn, !canGoNext && styles.arrowHidden]}
          >
            <Ionicons name="chevron-forward" size={18} color={colors.text} />
          </Pressable>
        </View>

        {/* Weekday headers */}
        <View style={styles.weekdaysRow}>
          {WEEKDAY_HEADERS.map((label, idx) => (
            <View key={idx} style={[styles.weekdayCell, { width: cellWidth }]}>
              <Text style={styles.weekdayText}>{label}</Text>
            </View>
          ))}
        </View>

        {/* 7-column day grid */}
        <View style={styles.grid}>
          {cells.map((day, idx) => {
            if (day === null) {
              return (
                <View
                  key={`blank-${idx}`}
                  style={[styles.dayCell, { width: cellWidth }]}
                />
              );
            }

            const isFuture =
              viewYear > todayYear ||
              (viewYear === todayYear && viewMonth > todayMonth) ||
              (viewYear === todayYear &&
                viewMonth === todayMonth &&
                day > todayDate);

            const isToday =
              viewYear === todayYear &&
              viewMonth === todayMonth &&
              day === todayDate;

            const isSelected =
              selectedDay !== null &&
              selectedDay.year === viewYear &&
              selectedDay.month === viewMonth &&
              selectedDay.day === day;

            const dayInfo = summary[day];
            const count = dayInfo?.count ?? 0;
            const hasMemories = count > 0;
            const dotTypes = (dayInfo?.types ?? []).slice(0, 3);
            const countWord = count === 1 ? "memory" : "memories";

            return (
              <Pressable
                key={`day-${day}`}
                disabled={isFuture}
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onSelectDay({ year: viewYear, month: viewMonth, day });
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel={`${day} ${MONTHS_FULL[viewMonth]}, ${count} ${countWord}`}
                style={[styles.dayCell, { width: cellWidth }]}
              >
                <View
                  style={[
                    styles.dayCircle,
                    isToday && !isSelected && styles.todayRing,
                    isSelected && styles.selectedCircle,
                    isFuture && styles.futureCell,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      hasMemories ? styles.dayBright : styles.dayDim,
                      isSelected && styles.daySelectedText,
                    ]}
                  >
                    {day}
                  </Text>
                </View>

                <Animated.View style={[styles.dotsRow, dotsAnimatedStyle]}>
                  {dotTypes.map((typeCode) => (
                    <View
                      key={typeCode}
                      style={[
                        styles.dot,
                        { backgroundColor: getTypeColor(typeCode) },
                      ]}
                    />
                  ))}
                </Animated.View>
              </Pressable>
            );
          })}
        </View>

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
  monthHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  arrowBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowDisabled: {
    opacity: 0.25,
  },
  arrowHidden: {
    opacity: 0,
  },
  monthTitle: {
    fontFamily: fonts.bold,
    fontSize: 16,
    letterSpacing: 1,
    color: colors.text,
  },
  weekdaysRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  weekdayCell: {
    alignItems: "center",
    paddingVertical: 4,
  },
  weekdayText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.textDim,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  dayCell: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  dayCircle: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  todayRing: {
    borderWidth: 1,
    borderColor: colors.primaryGlow,
  },
  selectedCircle: {
    backgroundColor: colors.primary,
  },
  futureCell: {
    opacity: 0.25,
  },
  dayNumber: {
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  dayBright: {
    color: colors.text,
  },
  dayDim: {
    color: colors.textDim,
  },
  daySelectedText: {
    fontFamily: fonts.bold,
    color: colors.text,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    height: 5,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: radii.pill,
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
