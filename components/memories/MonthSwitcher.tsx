import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../../constants/theme";

const MONTHS_UPPER = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

const MAX_MONTHS_BACK = 24;

interface MonthSwitcherProps {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
}

function shiftMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function MonthSwitcher({ year, month, onChange }: MonthSwitcherProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const currentAbs = currentYear * 12 + currentMonth;
  const selectedAbs = year * 12 + month;

  const canGoPrev = currentAbs - selectedAbs < MAX_MONTHS_BACK;
  const canGoNext = selectedAbs < currentAbs;

  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);

  const handleStep = (delta: number) => {
    if (delta < 0 && !canGoPrev) return;
    if (delta > 0 && !canGoNext) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const target = shiftMonth(year, month, delta);
    onChange(target.year, target.month);
  };

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => handleStep(-1)}
        disabled={!canGoPrev}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Previous month"
        style={[styles.sideGroup, !canGoPrev && styles.disabled]}
      >
        <Text style={styles.neighborText}>{MONTHS_UPPER[prev.month]}</Text>
        <Ionicons name="chevron-back" size={16} color={colors.textDim} />
      </Pressable>

      <View style={styles.centerGroup}>
        <Text style={styles.currentText}>{MONTHS_UPPER[month]}</Text>
        {year !== currentYear ? (
          <Text style={styles.yearText}>{year}</Text>
        ) : null}
      </View>

      <Pressable
        onPress={() => handleStep(1)}
        disabled={!canGoNext}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Next month"
        style={[
          styles.sideGroup,
          styles.sideRight,
          !canGoNext && styles.hiddenNext,
        ]}
      >
        <Ionicons name="chevron-forward" size={16} color={colors.textDim} />
        <Text style={styles.neighborText}>{MONTHS_UPPER[next.month]}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  sideGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minWidth: 74,
  },
  sideRight: {
    justifyContent: "flex-end",
  },
  disabled: {
    opacity: 0.25,
  },
  hiddenNext: {
    opacity: 0,
  },
  neighborText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    letterSpacing: 0.8,
    color: colors.textDim,
  },
  centerGroup: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  currentText: {
    fontFamily: fonts.bold,
    fontSize: 22,
    letterSpacing: 1.2,
    color: colors.text,
  },
  yearText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textDim,
  },
});
