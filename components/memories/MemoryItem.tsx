import { Ionicons } from "@expo/vector-icons";
import { memo, useState } from "react";
import {
  LayoutAnimation,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { colors, fonts, radii } from "../../constants/theme";
import { getTypeColor, withAlpha } from "../../constants/typeColors";
import type {
  MemoryListItem,
  MemoryReminderRef,
} from "../../lib/api/memoriesList";
import type { RepeatType } from "../../lib/api/reminders";

const MONTHS_SHORT = [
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

const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

function formatLocalTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const h24 = d.getHours();
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  const mins = String(d.getMinutes()).padStart(2, "0");
  return `${h12}:${mins} ${period}`;
}

function formatLocalEventDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

function formatReminderScheduleLabel(
  iso: string,
  repeatType: RepeatType,
): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = formatLocalTime(iso);
  switch (repeatType) {
    case "daily":
      return `Daily · ${time}`;
    case "weekly":
      return `Weekly · ${WEEKDAYS_SHORT[d.getDay()]}, ${time}`;
    case "monthly":
      return `Monthly · ${formatOrdinal(d.getDate())}, ${time}`;
    case "yearly":
      return `Yearly · ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}, ${time}`;
    case "none":
    default:
      return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}, ${time}`;
  }
}

interface MemoryItemProps {
  item: MemoryListItem;
  typeLabel: string;
  isTogglingReminder?: boolean;
  onToggleReminder?: (
    item: MemoryListItem,
    reminder: MemoryReminderRef,
    nextActive: boolean,
  ) => void;
}

export const MemoryItem = memo(function MemoryItem({
  item,
  typeLabel,
  isTogglingReminder = false,
  onToggleReminder,
}: MemoryItemProps) {
  const [expanded, setExpanded] = useState(false);

  const accent = getTypeColor(item.type_code);
  const tintBg = withAlpha(accent, 0.14);
  const tintBorder = withAlpha(accent, 0.28);
  const pillBg = withAlpha(accent, 0.16);

  const eventLabel = item.event_at ? formatLocalEventDate(item.event_at) : null;
  const reminder = item.reminders[0] ?? null;
  const reminderLabel = reminder
    ? formatReminderScheduleLabel(reminder.remind_at, reminder.repeat_type)
    : null;

  const handleToggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((prev) => !prev);
  };

  return (
    <Pressable
      onPress={handleToggle}
      style={[
        styles.outerSurface,
        { borderColor: tintBorder },
      ]}
    >
      <View style={[styles.tintedInner, { backgroundColor: tintBg }]}>
        <View style={styles.topRow}>
          <View style={[styles.typePill, { backgroundColor: pillBg }]}>
            <Text style={[styles.typeText, { color: accent }]}>
              {typeLabel}
            </Text>
          </View>

          <View style={styles.metaRight}>
            {item.source === "voice" ? (
              <Ionicons name="mic" size={12} color={colors.textDim} />
            ) : null}
            <Text style={styles.timeText}>
              {formatLocalTime(item.created_at)}
            </Text>
          </View>
        </View>

        <Text
          style={styles.bodyText}
          numberOfLines={expanded ? undefined : 4}
        >
          {item.content}
        </Text>

        {item.kind === "remember" && eventLabel ? (
          <View style={styles.rememberChipsRow}>
            <View style={styles.bellChip}>
              <Ionicons
                name="calendar-outline"
                size={12}
                color={colors.textDim}
              />
              <Text style={styles.bellChipText}>Event {eventLabel}</Text>
            </View>
          </View>
        ) : null}

        {reminder && reminderLabel ? (
          <View
            style={[
              styles.reminderRow,
              !reminder.is_active && styles.reminderRowPaused,
            ]}
          >
            <View style={styles.reminderLeft}>
              <Ionicons
                name={
                  reminder.is_active
                    ? "notifications-outline"
                    : "notifications-off-outline"
                }
                size={14}
                color={reminder.is_active ? colors.primaryGlow : colors.textDim}
              />
              <Text
                style={[
                  styles.reminderText,
                  !reminder.is_active && styles.reminderTextPaused,
                ]}
                numberOfLines={1}
              >
                {reminderLabel}
              </Text>
              {!reminder.is_active ? (
                <Text style={styles.pausedBadge}>Paused</Text>
              ) : null}
            </View>

            <Switch
              value={reminder.is_active}
              disabled={isTogglingReminder}
              onValueChange={(nextValue) =>
                onToggleReminder?.(item, reminder, nextValue)
              }
              trackColor={{
                false: "rgba(255, 255, 255, 0.16)",
                true: "rgba(139, 92, 246, 0.55)",
              }}
              thumbColor={
                reminder.is_active ? colors.primaryGlow : colors.textDim
              }
              ios_backgroundColor="rgba(255, 255, 255, 0.16)"
              style={styles.reminderSwitch}
            />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  outerSurface: {
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  tintedInner: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  typePill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  typeText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    letterSpacing: 0.2,
  },
  metaRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  timeText: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.textDim,
  },
  bodyText: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  rememberChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  bellChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: "rgba(7, 6, 13, 0.42)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  bellChipText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.textDim,
  },
  reminderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 2,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "rgba(7, 6, 13, 0.42)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  reminderRowPaused: {
    opacity: 0.68,
  },
  reminderLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  reminderText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.text,
    flexShrink: 1,
  },
  reminderTextPaused: {
    color: colors.textDim,
  },
  pausedBadge: {
    fontFamily: fonts.medium,
    fontSize: 10,
    color: colors.textDim,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.07)",
    overflow: "hidden",
  },
  reminderSwitch: {
    transform: [{ scaleX: 0.82 }, { scaleY: 0.82 }],
  },
});
