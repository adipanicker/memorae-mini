import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radii } from "../../constants/theme";
import { CalendarGrid } from "../calendar/CalendarGrid";

interface DatePickerViewProps {
  value: Date;
  onChange: (date: Date) => void;
  onDone: () => void;
}

export function DatePickerView({
  value,
  onChange,
  onDone,
}: DatePickerViewProps) {
  const [viewYear, setViewYear] = useState(value.getFullYear());
  const [viewMonth, setViewMonth] = useState(value.getMonth());

  const { minDate, maxDate, today, tomorrow, nextWeek } = useMemo(() => {
    const now = new Date();
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const nw = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
    const max = new Date(now.getFullYear() + 5, now.getMonth(), now.getDate());
    return {
      minDate: t,
      maxDate: max,
      today: t,
      tomorrow: tm,
      nextWeek: nw,
    };
  }, []);

  const applyDate = (y: number, m: number, d: number) => {
    const next = new Date(
      y,
      m,
      d,
      value.getHours(),
      value.getMinutes(),
      0,
      0,
    );
    onChange(next);
  };

  const handleQuickPick = (target: Date) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
    applyDate(target.getFullYear(), target.getMonth(), target.getDate());
  };

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const quickChips = [
    { label: "Today", target: today },
    { label: "Tomorrow", target: tomorrow },
    { label: "Next week", target: nextWeek },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.quickRow}>
        {quickChips.map((chip) => {
          const active = isSameDay(value, chip.target);
          return (
            <Pressable
              key={chip.label}
              onPress={() => handleQuickPick(chip.target)}
              style={[styles.quickChip, active && styles.quickChipActive]}
            >
              <Text
                style={[
                  styles.quickChipText,
                  active && styles.quickChipTextActive,
                ]}
              >
                {chip.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.calendarPanel}>
        <CalendarGrid
          year={viewYear}
          month={viewMonth}
          onChangeMonth={(y, m) => {
            setViewYear(y);
            setViewMonth(m);
          }}
          selected={{
            y: value.getFullYear(),
            m: value.getMonth(),
            d: value.getDate(),
          }}
          onSelectDay={applyDate}
          minDate={minDate}
          maxDate={maxDate}
        />
      </View>

      <Pressable
        onPress={onDone}
        style={({ pressed }) => [
          styles.donePressable,
          pressed && styles.donePressed,
        ]}
      >
        <LinearGradient
          colors={[colors.primary, colors.pink]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.doneGradient}
        >
          <Text style={styles.doneText}>Done</Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  quickRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  quickChip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickChipActive: {
    backgroundColor: "rgba(139, 92, 246, 0.24)",
    borderColor: colors.primaryGlow,
  },
  quickChipText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textDim,
  },
  quickChipTextActive: {
    color: colors.text,
  },
  calendarPanel: {
    backgroundColor: "rgba(27, 24, 48, 0.55)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  donePressable: {
    borderRadius: radii.pill,
    overflow: "hidden",
    marginTop: 2,
  },
  donePressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  doneGradient: {
    height: 48,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  doneText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.text,
  },
});
