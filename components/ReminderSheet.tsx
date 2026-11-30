import { Ionicons } from "@expo/vector-icons";
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radii } from "../constants/theme";
import { setReminder } from "../lib/api/reminders";
import {
  cancelReminder,
  ensurePermission,
  scheduleReminder,
} from "../lib/notifications";

export interface ReminderTarget {
  memoryId: number;
  content: string;
}

interface ReminderSheetProps {
  target: ReminderTarget | null;
  onClose: () => void;
  onReminderSaved: (permissionGranted: boolean) => void;
}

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

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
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

function getDefaultEventDate(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d;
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

function mergeDatePart(base: Date, nextDate: Date): Date {
  const merged = new Date(base);
  merged.setFullYear(
    nextDate.getFullYear(),
    nextDate.getMonth(),
    nextDate.getDate(),
  );
  return merged;
}

function mergeTimePart(base: Date, nextTime: Date): Date {
  const merged = new Date(base);
  merged.setHours(nextTime.getHours(), nextTime.getMinutes(), 0, 0);
  return merged;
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
  const savingRef = useRef(false);

  const [eventAt, setEventAt] = useState<Date>(() => getDefaultEventDate());
  const [selectedOffsetId, setSelectedOffsetId] = useState<string>("1d");
  const [iosPickerMode, setIosPickerMode] = useState<"date" | "time" | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  const selectedOption = useMemo(
    () =>
      OFFSET_OPTIONS.find((o) => o.id === selectedOffsetId) ?? OFFSET_OPTIONS[2],
    [selectedOffsetId],
  );

  const remindAt = useMemo(
    () => new Date(eventAt.getTime() - selectedOption.offsetMs),
    [eventAt, selectedOption.offsetMs],
  );

  const isFutureValid = remindAt.getTime() - now >= 30_000;

  const openDatePicker = () => {
    if (saving) return;
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: eventAt,
        mode: "date",
        onChange: (event: DateTimePickerEvent, selected?: Date) => {
          if (event.type === "set" && selected) {
            setEventAt((prev) => mergeDatePart(prev, selected));
            setError(null);
          }
        },
      });
    } else {
      setIosPickerMode((prev) => (prev === "date" ? null : "date"));
    }
  };

  const openTimePicker = () => {
    if (saving) return;
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: eventAt,
        mode: "time",
        onChange: (event: DateTimePickerEvent, selected?: Date) => {
          if (event.type === "set" && selected) {
            setEventAt((prev) => mergeTimePart(prev, selected));
            setError(null);
          }
        },
      });
    } else {
      setIosPickerMode((prev) => (prev === "time" ? null : "time"));
    }
  };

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
        });
      }

      try {
        await setReminder({
          memoryId: target.memoryId,
          eventAt,
          remindAt,
          notificationId: scheduledId,
        });
      } catch (rpcErr) {
        if (scheduledId) {
          await cancelReminder(scheduledId).catch(() => {});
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
          { paddingBottom: Math.max(insets.bottom, 16) + 8 },
        ]}
      >
        <View style={styles.handle} />

        <Text style={styles.title}>When should I remind you?</Text>

        {/* Event date & time fields */}
        <View style={styles.fieldsRow}>
          <Pressable
            onPress={openDatePicker}
            disabled={saving}
            style={({ pressed }) => [
              styles.fieldCard,
              iosPickerMode === "date" && styles.fieldCardActive,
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
              <Text style={styles.fieldValue}>{formatDateLabel(eventAt)}</Text>
            </View>
          </Pressable>

          <Pressable
            onPress={openTimePicker}
            disabled={saving}
            style={({ pressed }) => [
              styles.fieldCard,
              iosPickerMode === "time" && styles.fieldCardActive,
              pressed && styles.fieldPressed,
            ]}
          >
            <Ionicons name="time-outline" size={16} color={colors.primaryGlow} />
            <View style={styles.fieldTextWrap}>
              <Text style={styles.fieldLabel}>Event time</Text>
              <Text style={styles.fieldValue}>{formatTimeLabel(eventAt)}</Text>
            </View>
          </Pressable>
        </View>

        {Platform.OS === "ios" && iosPickerMode ? (
          <View style={styles.iosPickerWrap}>
            <DateTimePicker
              value={eventAt}
              mode={iosPickerMode}
              display={iosPickerMode === "date" ? "inline" : "spinner"}
              themeVariant="dark"
              onChange={(_event, selected) => {
                if (!selected) return;
                setEventAt((prev) =>
                  iosPickerMode === "date"
                    ? mergeDatePart(prev, selected)
                    : mergeTimePart(prev, selected),
                );
                setError(null);
              }}
            />
          </View>
        ) : null}

        {/* Offset chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {OFFSET_OPTIONS.map((option) => {
            const active = selectedOffsetId === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => {
                  setSelectedOffsetId(option.id);
                  setError(null);
                }}
                disabled={saving}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Live preview */}
        <Text style={styles.previewText}>
          Reminder fires: {formatPreview(remindAt)}
        </Text>

        {!isFutureValid ? (
          <Text style={styles.errorText} accessibilityRole="alert">
            Reminder time must be at least 30 seconds in the future.
          </Text>
        ) : error ? (
          <Text style={styles.errorText} accessibilityRole="alert">
            {error}
          </Text>
        ) : null}

        {/* Actions */}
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
    gap: 14,
  },
  handle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    marginBottom: 4,
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 18,
    color: colors.text,
  },
  fieldsRow: {
    flexDirection: "row",
    gap: 10,
  },
  fieldCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(27, 24, 48, 0.72)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  fieldCardActive: {
    borderColor: colors.primaryGlow,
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
  iosPickerWrap: {
    backgroundColor: "rgba(27, 24, 48, 0.72)",
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
    paddingRight: 20,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: "rgba(139, 92, 246, 0.24)",
    borderColor: colors.primaryGlow,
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
    fontSize: 13,
    color: colors.textDim,
    paddingHorizontal: 2,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.pink,
    paddingHorizontal: 2,
  },
  primaryPressable: {
    borderRadius: radii.pill,
    overflow: "hidden",
    marginTop: 2,
  },
  primaryDisabled: {
    opacity: 0.45,
  },
  primaryPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  primaryGradient: {
    height: 50,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    color: colors.text,
  },
  skipPressable: {
    alignItems: "center",
    paddingVertical: 6,
  },
  skipText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textDim,
  },
});
