import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { colors, fonts, radii } from "../../constants/theme";
import { getTypeColor, withAlpha } from "../../constants/typeColors";
import type { MemoryType } from "../../lib/api/memories";

interface TypeFilterChipsProps {
  memoryTypes: MemoryType[];
  selectedTypeCode: string | null;
  onlyRemember: boolean;
  onSelectAll: () => void;
  onSelectType: (code: string) => void;
  onToggleRemember: () => void;
}

export function TypeFilterChips({
  memoryTypes,
  selectedTypeCode,
  onlyRemember,
  onSelectAll,
  onSelectType,
  onToggleRemember,
}: TypeFilterChipsProps) {
  const isAll = selectedTypeCode === null && !onlyRemember;

  const triggerHaptic = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      <Pressable
        onPress={() => {
          triggerHaptic();
          onSelectAll();
        }}
        style={[
          styles.chip,
          isAll && {
            backgroundColor: withAlpha(colors.primaryGlow, 0.2),
            borderColor: colors.primaryGlow,
          },
        ]}
      >
        <Text
          style={[
            styles.chipText,
            isAll && { color: colors.primaryGlow },
          ]}
        >
          All
        </Text>
      </Pressable>

      {memoryTypes.map((type) => {
        const active = selectedTypeCode === type.code && !onlyRemember;
        const accent = getTypeColor(type.code);
        return (
          <Pressable
            key={type.code}
            onPress={() => {
              triggerHaptic();
              onSelectType(type.code);
            }}
            style={[
              styles.chip,
              active && {
                backgroundColor: withAlpha(accent, 0.2),
                borderColor: accent,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                active && { color: accent },
              ]}
            >
              {type.label}
            </Text>
          </Pressable>
        );
      })}

      <Pressable
        onPress={() => {
          triggerHaptic();
          onToggleRemember();
        }}
        style={[
          styles.chip,
          onlyRemember && {
            backgroundColor: withAlpha(colors.pink, 0.2),
            borderColor: colors.pink,
          },
        ]}
      >
        <Ionicons
          name={onlyRemember ? "notifications" : "notifications-outline"}
          size={13}
          color={onlyRemember ? colors.pink : colors.textDim}
        />
        <Text
          style={[
            styles.chipText,
            onlyRemember && { color: colors.pink },
          ]}
        >
          Remember
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 8,
    paddingRight: 24,
    paddingVertical: 2,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textDim,
  },
});
