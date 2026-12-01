import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { colors, fonts, radii } from "../../constants/theme";
import { getTypeColor } from "../../constants/typeColors";

const WEEK_STARTS_ON_MONDAY = true;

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

function startOfDayTime(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export interface CalendarGridProps {
  year: number;
  month: number;
  onChangeMonth: (year: number, month: number) => void;
  selected?: { y: number; m: number; d: number } | null;
  onSelectDay: (y: number, m: number, d: number) => void;
  minDate?: Date;
  maxDate?: Date;
  dotsByDay?: Record<number, string[]>;
  countsByDay?: Record<number, number>;
  dotsReady?: boolean;
  dimEmptyDays?: boolean;
  hideDisabledNextArrow?: boolean;
}

export function CalendarGrid({
  year,
  month,
  onChangeMonth,
  selected,
  onSelectDay,
  minDate,
  maxDate,
  dotsByDay,
  countsByDay,
  dotsReady = true,
  dimEmptyDays = false,
  hideDisabledNextArrow = false,
}: CalendarGridProps) {
  const [containerWidth, setContainerWidth] = useState(0);
  const dotsOpacity = useSharedValue(dotsReady ? 1 : 0);

  useEffect(() => {
    dotsOpacity.value = withTiming(dotsReady ? 1 : 0, {
      duration: dotsReady ? 240 : 0,
      easing: Easing.out(Easing.quad),
    });
  }, [dotsReady, dotsOpacity]);

  const dotsAnimatedStyle = useAnimatedStyle(() => ({
    opacity: dotsOpacity.value,
  }));

  const minTime = minDate ? startOfDayTime(minDate) : null;
  const maxTime = maxDate ? startOfDayTime(maxDate) : null;

  const prevMonthLastDayTime = new Date(year, month, 0).getTime();
  const canGoPrev = minTime === null || prevMonthLastDayTime >= minTime;

  const nextMonthFirstDayTime = new Date(year, month + 1, 1).getTime();
  const canGoNext = maxTime === null || nextMonthFirstDayTime <= maxTime;

  const shiftMonth = (delta: number) => {
    if (delta < 0 && !canGoPrev) return;
    if (delta > 0 && !canGoNext) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const next = new Date(year, month + delta, 1);
    onChangeMonth(next.getFullYear(), next.getMonth());
  };

  const weeks = useMemo(() => {
    const firstDayJs = new Date(year, month, 1).getDay();
    const leadingBlanks = WEEK_STARTS_ON_MONDAY
      ? (firstDayJs + 6) % 7
      : firstDayJs;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const slots: (number | null)[] = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      slots.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      slots.push(d);
    }
    while (slots.length % 7 !== 0) {
      slots.push(null);
    }

    const rows: (number | null)[][] = [];
    for (let i = 0; i < slots.length; i += 7) {
      rows.push(slots.slice(i, i + 7));
    }
    return rows;
  }, [year, month]);

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();
  const todayDate = now.getDate();

  const cellW = containerWidth > 0 ? Math.floor(containerWidth / 7) : 0;
  const gridWidth = cellW * 7;

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        const w = Math.floor(e.nativeEvent.layout.width);
        if (w > 0 && w !== containerWidth) {
          setContainerWidth(w);
        }
      }}
    >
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
          <Ionicons name="chevron-back" size={16} color={colors.text} />
        </Pressable>

        <Text style={styles.monthTitle}>
          {MONTHS_UPPER[month]} {year}
        </Text>

        <Pressable
          onPress={() => shiftMonth(1)}
          disabled={!canGoNext}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          style={[
            styles.arrowBtn,
            !canGoNext &&
              (hideDisabledNextArrow ? styles.arrowHidden : styles.arrowDisabled),
          ]}
        >
          <Ionicons name="chevron-forward" size={16} color={colors.text} />
        </Pressable>
      </View>

      {cellW > 0 ? (
        <View style={[styles.gridBlock, { width: gridWidth }]}>
          {/* Weekday headers */}
          <View style={[styles.weekRow, { width: gridWidth }]}>
            {WEEKDAY_HEADERS.map((label, idx) => (
              <View key={idx} style={[styles.weekdayCell, { width: cellW }]}>
                <Text style={styles.weekdayText}>{label}</Text>
              </View>
            ))}
          </View>

          {/* Explicit 7-column week rows */}
          {weeks.map((week, rowIdx) => (
            <View
              key={`week-${rowIdx}`}
              style={[styles.weekRow, { width: gridWidth }]}
            >
              {week.map((day, colIdx) => {
                if (day === null) {
                  return (
                    <View
                      key={`blank-${rowIdx}-${colIdx}`}
                      style={[styles.dayCell, { width: cellW }]}
                    />
                  );
                }

                const cellTime = new Date(year, month, day).getTime();
                const isOutOfRange =
                  (minTime !== null && cellTime < minTime) ||
                  (maxTime !== null && cellTime > maxTime);

                const isToday =
                  year === todayYear &&
                  month === todayMonth &&
                  day === todayDate;

                const isSelected =
                  selected !== null &&
                  selected !== undefined &&
                  selected.y === year &&
                  selected.m === month &&
                  selected.d === day;

                const dotTypes = (dotsByDay?.[day] ?? []).slice(0, 3);
                const count = countsByDay?.[day];
                const hasMemories =
                  count !== undefined ? count > 0 : dotTypes.length > 0;
                const isBright = !dimEmptyDays || hasMemories;

                const accessibilityLabel =
                  count !== undefined
                    ? `${day} ${MONTHS_FULL[month]}, ${count} ${count === 1 ? "memory" : "memories"}`
                    : `${day} ${MONTHS_FULL[month]}`;

                return (
                  <Pressable
                    key={`day-${day}`}
                    disabled={isOutOfRange}
                    onPress={() => {
                      void Haptics.impactAsync(
                        Haptics.ImpactFeedbackStyle.Light,
                      );
                      onSelectDay(year, month, day);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={accessibilityLabel}
                    style={[styles.dayCell, { width: cellW }]}
                  >
                    <View
                      style={[
                        styles.dayCircle,
                        isToday && !isSelected && styles.todayRing,
                        isSelected && styles.selectedCircle,
                        isOutOfRange && styles.disabledCell,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayNumber,
                          isBright ? styles.dayBright : styles.dayDim,
                          isSelected && styles.daySelectedText,
                        ]}
                      >
                        {day}
                      </Text>
                    </View>

                    {dotsByDay ? (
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
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  monthHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  arrowBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: colors.border,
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
    fontSize: 15,
    letterSpacing: 0.9,
    color: colors.text,
  },
  gridBlock: {
    alignSelf: "center",
  },
  weekRow: {
    flexDirection: "row",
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
  dayCell: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  dayCircle: {
    width: 36,
    height: 36,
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
  disabledCell: {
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
    height: 4,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: radii.pill,
  },
});
