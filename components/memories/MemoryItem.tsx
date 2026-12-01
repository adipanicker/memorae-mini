import { Ionicons } from "@expo/vector-icons";
import { memo, useState } from "react";
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radii } from "../../constants/theme";
import { getTypeColor, withAlpha } from "../../constants/typeColors";
import type { MemoryListItem } from "../../lib/api/memoriesList";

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

function formatLocalReminderDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}, ${formatLocalTime(iso)}`;
}

interface MemoryItemProps {
  item: MemoryListItem;
  typeLabel: string;
}

export const MemoryItem = memo(function MemoryItem({
  item,
  typeLabel,
}: MemoryItemProps) {
  const [expanded, setExpanded] = useState(false);

  const accent = getTypeColor(item.type_code);
  const tintBg = withAlpha(accent, 0.14);
  const tintBorder = withAlpha(accent, 0.28);
  const pillBg = withAlpha(accent, 0.16);

  const eventLabel = item.event_at ? formatLocalEventDate(item.event_at) : null;
  const remindAt = item.reminders[0]?.remind_at;
  const reminderLabel = remindAt ? formatLocalReminderDateTime(remindAt) : null;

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

        {item.kind === "remember" && (eventLabel || reminderLabel) ? (
          <View style={styles.rememberChipsRow}>
            {eventLabel ? (
              <View style={styles.bellChip}>
                <Ionicons
                  name="calendar-outline"
                  size={12}
                  color={colors.textDim}
                />
                <Text style={styles.bellChipText}>Event {eventLabel}</Text>
              </View>
            ) : null}
            {reminderLabel ? (
              <View style={styles.bellChip}>
                <Ionicons
                  name="notifications-outline"
                  size={12}
                  color={colors.primaryGlow}
                />
                <Text style={styles.bellChipText}>
                  Reminder {reminderLabel}
                </Text>
              </View>
            ) : null}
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
});
