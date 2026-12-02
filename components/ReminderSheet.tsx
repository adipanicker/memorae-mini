import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { colors, fonts, radii } from "../constants/theme";
import { setReminder, type RepeatType } from "../lib/api/reminders";
import {
  cancelReminder,
  ensurePermission,
  scheduleReminder,
} from "../lib/notifications";
import { DatePickerView } from "./pickers/DatePickerView";
import { TimePickerView } from "./pickers/TimePickerView";

export interface ReminderTarget {
  memoryId: number;
  content: string;
  initialRemindAt?: string | null;
  initialRepeatType?: RepeatType;
}

interface ReminderSheetProps {
  target: ReminderTarget | null;
  onClose: () => void;
  onReminderSaved: (permissionGranted: boolean) => void;
}

type SheetView = "main" | "date" | "time";

type OffsetOption = {
  id: string;
  label: string;
  offsetMs: number;
};

const OFFSET_OPTIONS: OffsetOption[] = [
  { id: "at_event", label: "At event time", offsetMs: 0 },
  { id: "1h", label: "1 hour before", offsetMs: 60 * 60 * 1000 },
  { id: "1d", label: "1 day before", offsetMs: 24 * 60 * 60 * 1000 },
  { id: "1w", label: "1 week before", offsetMs: 7 * 24 * 60 * 60 * 1000 },
];

const DESCENDING_OFFSET_IDS = ["1w", "1d", "1h", "at_event"] as const;

const REPEAT_OPTIONS: { id: RepeatType; label: string }[] = [
  { id: "none", label: "Never" },
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_FULL = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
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

function formatOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function formatRepeatSummary(date: Date, repeatType: RepeatType): string {
  const time = formatTimeLabel(date);
  switch (repeatType) {
    case "daily":
      return `Every day at ${time}`;
    case "weekly":
      return `Every ${WEEKDAYS_FULL[date.getDay()]} at ${time}`;
    case "monthly":
      return `Every month on the ${formatOrdinal(date.getDate())} at ${time}`;
    case "yearly":
      return `Every ${MONTHS_FULL[date.getMonth()]} ${formatOrdinal(date.getDate())} at ${time}`;
    case "none":
    default:
      return "One-time reminder";
  }
}

function getDefaultEventDate(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0, 0);
}

function isOffsetValid(eventAt: Date, offsetMs: number, nowMs: number): boolean {
  return eventAt.getTime() - offsetMs >= nowMs + 30_000;
}

function resolveValidOffsetId(
  eventAt: Date,
  preferredId: string,
  nowMs: number,
): string {
  const preferredOpt = OFFSET_OPTIONS.find((o) => o.id === preferredId);
  if (preferredOpt && isOffsetValid(eventAt, preferredOpt.offsetMs, nowMs)) {
    return preferredId;
  }

  const startIdx = DESCENDING_OFFSET_IDS.indexOf(
    preferredId as (typeof DESCENDING_OFFSET_IDS)[number],
  );
  const searchList =
    startIdx >= 0
      ? DESCENDING_OFFSET_IDS.slice(startIdx + 1)
      : DESCENDING_OFFSET_IDS;

  for (const id of searchList) {
    const opt = OFFSET_OPTIONS.find((o) => o.id === id);
    if (opt && isOffsetValid(eventAt, opt.offsetMs, nowMs)) {
      return id;
    }
  }

  return preferredId;
}

function formatDateLabel(date: Date): string {
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

function formatTimeLabel(date: Date): string {
  const hours24 = date.getHours();
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours12}:${minutes} ${period}`;
}

function formatPreview(date: Date): string {
  return `${formatDateLabel(date)}, ${formatTimeLabel(date)}`;
}

export function ReminderSheet({
  target,
  onClose,
  onReminderSaved,
}: ReminderSheetProps) {
  return (
    <Modal
      visible={target !== null}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {target ? (
        <ReminderSheetContent
          target={target}
          onClose={onClose}
          onReminderSaved={onReminderSaved}
        />
      ) : null}
    </Modal>
  );
}

function ReminderSheetContent({
  target,
  onClose,
  onReminderSaved,
}: {
  target: ReminderTarget;
  onClose: () => void;
  onReminderSaved: (permissionGranted: boolean) => void;
}) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const savingRef = useRef(false);

  const initialDate = useMemo(() => {
    if (target.initialRemindAt) {
      const parsed = new Date(target.initialRemindAt);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return getDefaultEventDate();
  }, [target.initialRemindAt]);

  const [view, setView] = useState<SheetView>("main");
  const [eventAt, setEventAt] = useState<Date>(initialDate);
  const [repeatType, setRepeatType] = useState<RepeatType>(
    target.initialRepeatType ?? "none",
  );
  const [now, setNow] = useState(() => Date.now());
  const [selectedOffsetId, setSelectedOffsetId] = useState<string>(() =>
    resolveValidOffsetId(
      initialDate,
      target.initialRemindAt ? "at_event" : "1d",
      Date.now(),
    ),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const viewOpacity = useSharedValue(1);
  const viewTranslateX = useSharedValue(0);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  const switchView = (nextView: SheetView) => {
    const goingForward = nextView !== "main";
    viewOpacity.value = 0;
    viewTranslateX.value = goingForward ? 14 : -14;
    setView(nextView);
    viewOpacity.value = withTiming(1, {
      duration: 200,
      easing: Easing.out(Easing.cubic),
    });
    viewTranslateX.value = withTiming(0, {
      duration: 200,
      easing: Easing.out(Easing.cubic),
    });
  };

  const viewAnimatedStyle = useAnimatedStyle(() => ({
    opacity: viewOpacity.value,
    transform: [{ translateX: viewTranslateX.value }],
  }));

  const handleEventAtChange = (nextDate: Date) => {
    const currentNow = Date.now();
    setNow(currentNow);
    setEventAt(nextDate);
    setSelectedOffsetId((prevId) =>
      resolveValidOffsetId(nextDate, prevId, currentNow),
    );
    setError(null);
  };

  const anyChipValid = useMemo(
    () => OFFSET_OPTIONS.some((o) => isOffsetValid(eventAt, o.offsetMs, now)),
    [eventAt, now],
  );

  const selectedOption = useMemo(
    () =>
      OFFSET_OPTIONS.find((o) => o.id === selectedOffsetId) ?? OFFSET_OPTIONS[2],
    [selectedOffsetId],
  );

  const remindAt = useMemo(
    () =>
      repeatType === "none"
        ? new Date(eventAt.getTime() - selectedOption.offsetMs)
        : eventAt,
    [eventAt, repeatType, selectedOption.offsetMs],
  );

  const isFutureValid =
    repeatType !== "none" ||
    (anyChipValid && isOffsetValid(eventAt, selectedOption.offsetMs, now));

  const handleSetReminder = async () => {
    if (!isFutureValid || saving || savingRef.current) return;

    savingRef.current = true;
    setSaving(true);
    setError(null);

    let scheduledId: string | null = null;

    try {
      const granted = await ensurePermission();

      if (granted) {
        scheduledId = await scheduleReminder({
          title: "Memorae reminder",
          body: target.content.slice(0, 120),
          date: remindAt,
          repeatType,
        });
      }

      try {
        await setReminder({
          memoryId: target.memoryId,
          eventAt,
          remindAt,
          notificationId: scheduledId,
          repeatType,
        });
      } catch (rpcErr) {
        if (scheduledId) {
          await cancelReminder(scheduledId).catch(() => { });
        }
        throw rpcErr;
      }

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
      onReminderSaved(granted);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not set reminder. Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const headerTitle =
    view === "date"
      ? "Select date"
      : view === "time"
        ? "Select time"
        : "When should I remind you?";

  const maxSheetHeight = screenHeight - insets.top - 24;

  return (
    <View style={styles.modalRoot}>
      <BlurView intensity={36} tint="dark" style={StyleSheet.absoluteFill}>
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            if (!saving) onClose();
          }}
        />
      </BlurView>

      <View
        style={[
          styles.sheet,
          {
            maxHeight: maxSheetHeight,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
          },
        ]}
      >
        <View style={styles.handle} />

        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            {view !== "main" ? (
              <Pressable
                onPress={() => switchView("main")}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Back"
                style={styles.iconButton}
              >
                <Ionicons name="chevron-back" size={18} color={colors.text} />
              </Pressable>
            ) : null}
            <Text style={styles.title}>{headerTitle}</Text>
          </View>

          <Pressable
            onPress={() => {
              if (!saving) onClose();
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close reminder"
            style={styles.iconButton}
          >
            <Ionicons name="close" size={18} color={colors.textDim} />
          </Pressable>
        </View>

        <Animated.View style={[styles.viewBody, viewAnimatedStyle]}>
          {view === "date" ? (
            <DatePickerView
              value={eventAt}
              onChange={handleEventAtChange}
              onDone={() => switchView("main")}
            />
          ) : view === "time" ? (
            <TimePickerView
              value={eventAt}
              onChange={handleEventAtChange}
              onDone={() => switchView("main")}
            />
          ) : (
            <View style={styles.mainContent}>
              {/* Event date & time fields */}
              <View style={styles.fieldsRow}>
                <Pressable
                  onPress={() => switchView("date")}
                  disabled={saving}
                  style={({ pressed }) => [
                    styles.fieldCard,
                    pressed && styles.fieldPressed,
                  ]}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={16}
                    color={colors.primaryGlow}
                  />
                  <View style={styles.fieldTextWrap}>
                    <Text style={styles.fieldLabel}>Event date</Text>
                    <Text style={styles.fieldValue}>
                      {formatDateLabel(eventAt)}
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  onPress={() => switchView("time")}
                  disabled={saving}
                  style={({ pressed }) => [
                    styles.fieldCard,
                    pressed && styles.fieldPressed,
                  ]}
                >
                  <Ionicons
                    name="time-outline"
                    size={16}
                    color={colors.primaryGlow}
                  />
                  <View style={styles.fieldTextWrap}>
                    <Text style={styles.fieldLabel}>Event time</Text>
                    <Text style={styles.fieldValue}>
                      {formatTimeLabel(eventAt)}
                    </Text>
                  </View>
                </Pressable>
              </View>

              {/* Repeat selector */}
              <View style={styles.repeatSection}>
                <View style={styles.repeatHeaderRow}>
                  <Text style={styles.repeatLabel}>Repeat</Text>
                  <Text style={styles.repeatSummary}>
                    {formatRepeatSummary(eventAt, repeatType)}
                  </Text>
                </View>

                <View style={styles.repeatChipsRow}>
                  {REPEAT_OPTIONS.map((option) => {
                    const active = repeatType === option.id;
                    return (
                      <Pressable
                        key={option.id}
                        disabled={saving}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active, disabled: saving }}
                        onPress={() => {
                          void Haptics.impactAsync(
                            Haptics.ImpactFeedbackStyle.Light,
                          );
                          setRepeatType(option.id);
                          setError(null);
                        }}
                        style={[
                          styles.repeatChip,
                          active && styles.repeatChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.repeatChipText,
                            active && styles.repeatChipTextActive,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {repeatType === "monthly" ? (
                  <Text style={styles.repeatHint}>
                    Months without that date target the last day of the month
                    (native OS monthly triggers skip shorter months).
                  </Text>
                ) : null}
              </View>

              {repeatType === "none" ? (
                <>
                  {/* 2x2 offset chips grid */}
                  <View style={styles.chipsGrid}>
                    {OFFSET_OPTIONS.map((option) => {
                      const valid = isOffsetValid(
                        eventAt,
                        option.offsetMs,
                        now,
                      );
                      const active = valid && selectedOffsetId === option.id;
                      return (
                        <Pressable
                          key={option.id}
                          disabled={!valid || saving}
                          accessibilityRole="button"
                          accessibilityState={{
                            disabled: !valid || saving,
                            selected: active,
                          }}
                          onPress={() => {
                            if (!valid) return;
                            void Haptics.impactAsync(
                              Haptics.ImpactFeedbackStyle.Light,
                            );
                            setSelectedOffsetId(option.id);
                            setError(null);
                          }}
                          style={[
                            styles.chip,
                            active && styles.chipActive,
                            !valid && styles.chipDisabled,
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              active && styles.chipTextActive,
                            ]}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {/* Preview or calm hint */}
                  <Text style={styles.previewText}>
                    {!anyChipValid
                      ? "That time has already passed. Pick a later date or time."
                      : `Reminder fires · ${formatPreview(remindAt)}`}
                  </Text>
                </>
              ) : (
                <Text style={styles.previewText}>
                  Offsets apply to one-time reminders only. Recurring
                  reminders fire at {formatTimeLabel(eventAt)}.
                </Text>
              )}

              {error ? (
                <Text style={styles.errorText} accessibilityRole="alert">
                  {error}
                </Text>
              ) : null}

              {/* Actions */}
              <View style={styles.actionsWrap}>
                <Pressable
                  onPress={handleSetReminder}
                  disabled={!isFutureValid || saving}
                  style={({ pressed }) => [
                    styles.primaryPressable,
                    (!isFutureValid || saving) && styles.primaryDisabled,
                    pressed && isFutureValid && !saving && styles.primaryPressed,
                  ]}
                >
                  <LinearGradient
                    colors={[colors.primary, colors.pink]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.primaryGradient}
                  >
                    {saving ? (
                      <ActivityIndicator color={colors.text} />
                    ) : (
                      <Text style={styles.primaryText}>Set reminder</Text>
                    )}
                  </LinearGradient>
                </Pressable>

                <Pressable
                  onPress={onClose}
                  disabled={saving}
                  hitSlop={10}
                  style={styles.skipPressable}
                >
                  <Text style={styles.skipText}>Skip</Text>
                </Pressable>
              </View>
            </View>
          )}
        </Animated.View>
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
  },
  handle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 32,
    marginBottom: 18,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconButton: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 17,
    letterSpacing: -0.2,
    color: colors.text,
  },
  viewBody: {},
  mainContent: {},
  fieldsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  repeatSection: {
    gap: 8,
    marginBottom: 14,
  },
  repeatHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  repeatLabel: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textDim,
  },
  repeatSummary: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.primaryGlow,
    flexShrink: 1,
    textAlign: "right",
  },
  repeatChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  repeatChip: {
    paddingHorizontal: 11,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  repeatChipActive: {
    backgroundColor: "rgba(139, 92, 246, 0.24)",
    borderColor: colors.primaryGlow,
  },
  repeatChipText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textDim,
  },
  repeatChipTextActive: {
    color: colors.text,
  },
  repeatHint: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 15,
    color: colors.textDim,
  },
  fieldCard: {
    flex: 1,
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(27, 24, 48, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: radii.card,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  fieldPressed: {
    opacity: 0.85,
  },
  fieldTextWrap: {
    gap: 2,
  },
  fieldLabel: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.textDim,
  },
  fieldValue: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.text,
  },
  chipsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },
  chip: {
    width: "48%",
    flexGrow: 1,
    height: 48,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: {
    backgroundColor: "rgba(139, 92, 246, 0.24)",
    borderColor: colors.primaryGlow,
  },
  chipDisabled: {
    opacity: 0.32,
  },
  chipText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textDim,
  },
  chipTextActive: {
    color: colors.text,
  },
  previewText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textDim,
    paddingHorizontal: 2,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.pink,
    paddingHorizontal: 2,
    marginTop: 8,
  },
  actionsWrap: {
    marginTop: 22,
    gap: 8,
  },
  primaryPressable: {
    borderRadius: radii.pill,
    overflow: "hidden",
  },
  primaryDisabled: {
    opacity: 0.45,
  },
  primaryPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  primaryGradient: {
    height: 54,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.text,
  },
  skipPressable: {
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  skipText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textDim,
  },
});
