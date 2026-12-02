import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, radii } from "../../constants/theme";
import type {
  MemoryListItem,
  MemoryReminderRef,
} from "../../lib/api/memoriesList";
import { MemoryItem } from "./MemoryItem";

export interface DayGroup {
  dayKey: string;
  weekdayLabel: string;
  dateLabel: string;
  items: MemoryListItem[];
}

interface DayCardProps {
  group: DayGroup;
  typeLabels: Record<string, string>;
  togglingReminderIds?: Record<number, boolean>;
  onToggleReminder?: (
    item: MemoryListItem,
    reminder: MemoryReminderRef,
    nextActive: boolean,
  ) => void;
}

export const DayCard = memo(function DayCard({
  group,
  typeLabels,
  togglingReminderIds,
  onToggleReminder,
}: DayCardProps) {
  const count = group.items.length;
  const countLabel = count === 1 ? "1 memory" : `${count} memories`;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.dateLeft}>
          <Text style={styles.weekday}>{group.weekdayLabel}</Text>
          <Text style={styles.bigDate}>{group.dateLabel}</Text>
        </View>
        <Text style={styles.countText}>{countLabel}</Text>
      </View>

      <View style={styles.itemsList}>
        {group.items.map((item) => {
          const reminderId = item.reminders[0]?.id;
          return (
            <MemoryItem
              key={item.id}
              item={item}
              typeLabel={typeLabels[item.type_code] ?? item.type_code}
              isTogglingReminder={
                reminderId !== undefined &&
                Boolean(togglingReminderIds?.[reminderId])
              }
              onToggleReminder={onToggleReminder}
            />
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(18, 16, 34, 0.78)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 16,
    gap: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  dateLeft: {
    gap: 2,
  },
  weekday: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textDim,
  },
  bigDate: {
    fontFamily: fonts.regular,
    fontSize: 44,
    lineHeight: 46,
    letterSpacing: -1,
    color: colors.text,
  },
  countText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textDim,
    paddingBottom: 6,
  },
  itemsList: {
    gap: 10,
  },
});
