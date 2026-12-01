import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { colors, fonts, radii } from "../../constants/theme";

const ITEM_HEIGHT = 44;
const VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS; // 220
const PAD_VERTICAL = ITEM_HEIGHT * 2; // 88

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 60 }, (_, i) =>
  String(i).padStart(2, "0"),
);
const PERIODS = ["AM", "PM"] as const;

const PRESETS = [
  { label: "9:00 AM", hour24: 9, minute: 0 },
  { label: "12:00 PM", hour24: 12, minute: 0 },
  { label: "6:00 PM", hour24: 18, minute: 0 },
  { label: "9:00 PM", hour24: 21, minute: 0 },
];

interface WheelColumnProps {
  data: readonly string[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  width?: number;
}

function WheelColumn({
  data,
  selectedIndex,
  onSelectIndex,
  width = 76,
}: WheelColumnProps) {
  const listRef = useRef<ComponentRef<typeof FlatList<string>>>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const lastHapticAtRef = useRef(0);
  const lastTickIndexRef = useRef(selectedIndex);

  useEffect(() => {
    lastTickIndexRef.current = selectedIndex;
    listRef.current?.scrollToOffset({
      offset: selectedIndex * ITEM_HEIGHT,
      animated: true,
    });
  }, [selectedIndex]);

  const clampIndex = useCallback(
    (raw: number) => Math.max(0, Math.min(data.length - 1, raw)),
    [data.length],
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const idx = clampIndex(
        Math.round(e.nativeEvent.contentOffset.y / ITEM_HEIGHT),
      );
      if (idx !== lastTickIndexRef.current) {
        lastTickIndexRef.current = idx;
        setHoveredIndex(idx);
        const now = Date.now();
        if (now - lastHapticAtRef.current >= 40) {
          lastHapticAtRef.current = now;
          void Haptics.selectionAsync();
        }
      }
    },
    [clampIndex],
  );

  const commitOffset = useCallback(
    (offsetY: number) => {
      const idx = clampIndex(Math.round(offsetY / ITEM_HEIGHT));
      setHoveredIndex(null);
      onSelectIndex(idx);
    },
    [clampIndex, onSelectIndex],
  );

  const displayIndex = hoveredIndex ?? selectedIndex;

  return (
    <View style={[styles.columnWrap, { width }]}>
      <FlatList
        ref={listRef}
        data={data}
        keyExtractor={(item, i) => `${item}-${i}`}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        bounces={false}
        initialScrollIndex={selectedIndex}
        getItemLayout={(_d, index) => ({
          length: ITEM_HEIGHT,
          offset: ITEM_HEIGHT * index,
          index,
        })}
        contentContainerStyle={styles.wheelContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) =>
          commitOffset(e.nativeEvent.contentOffset.y)
        }
        onScrollEndDrag={(e) => {
          const vy = Math.abs(e.nativeEvent.velocity?.y ?? 0);
          if (vy < 0.05) {
            commitOffset(e.nativeEvent.contentOffset.y);
          }
        }}
        renderItem={({ item, index }) => {
          const dist = Math.abs(index - displayIndex);
          return (
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                listRef.current?.scrollToOffset({
                  offset: index * ITEM_HEIGHT,
                  animated: true,
                });
                setHoveredIndex(null);
                onSelectIndex(index);
              }}
              style={styles.wheelItem}
            >
              <Text
                style={[
                  styles.wheelText,
                  dist === 0 && styles.wheelTextSelected,
                  dist === 1 && styles.wheelTextNear,
                  dist >= 2 && styles.wheelTextFar,
                ]}
              >
                {item}
              </Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

interface TimePickerViewProps {
  value: Date;
  onChange: (date: Date) => void;
  onDone: () => void;
}

function to24Hour(hour12: number, isPm: boolean): number {
  if (isPm) return hour12 === 12 ? 12 : hour12 + 12;
  return hour12 === 12 ? 0 : hour12;
}

export function TimePickerView({
  value,
  onChange,
  onDone,
}: TimePickerViewProps) {
  const h24 = value.getHours();
  const minute = value.getMinutes();
  const isPm = h24 >= 12;
  const hour12 = h24 % 12 || 12;

  const hourIndex = hour12 - 1;
  const minuteIndex = minute;
  const periodIndex = isPm ? 1 : 0;

  const updateTime = (nextHour24: number, nextMinute: number) => {
    const next = new Date(
      value.getFullYear(),
      value.getMonth(),
      value.getDate(),
      nextHour24,
      nextMinute,
      0,
      0,
    );
    onChange(next);
  };

  return (
    <View style={styles.container}>
      <View style={styles.wheelBox}>
        <View pointerEvents="none" style={styles.highlightBand} />

        <WheelColumn
          data={HOURS}
          selectedIndex={hourIndex}
          onSelectIndex={(idx) => {
            const nextH12 = idx + 1;
            updateTime(to24Hour(nextH12, isPm), minute);
          }}
        />

        <Text style={styles.colon}>:</Text>

        <WheelColumn
          data={MINUTES}
          selectedIndex={minuteIndex}
          onSelectIndex={(idx) => {
            updateTime(h24, idx);
          }}
        />

        <WheelColumn
          data={PERIODS}
          selectedIndex={periodIndex}
          width={68}
          onSelectIndex={(idx) => {
            const nextPm = idx === 1;
            updateTime(to24Hour(hour12, nextPm), minute);
          }}
        />
      </View>

      <View style={styles.presetsRow}>
        {PRESETS.map((preset) => {
          const active = h24 === preset.hour24 && minute === preset.minute;
          return (
            <Pressable
              key={preset.label}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                updateTime(preset.hour24, preset.minute);
              }}
              style={[styles.presetChip, active && styles.presetChipActive]}
            >
              <Text
                style={[
                  styles.presetText,
                  active && styles.presetTextActive,
                ]}
              >
                {preset.label}
              </Text>
            </Pressable>
          );
        })}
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
    gap: 14,
  },
  wheelBox: {
    height: WHEEL_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  highlightBand: {
    position: "absolute",
    top: PAD_VERTICAL,
    left: 6,
    right: 6,
    height: ITEM_HEIGHT,
    borderRadius: radii.card,
    backgroundColor: "rgba(139, 92, 246, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(192, 132, 252, 0.3)",
  },
  columnWrap: {
    height: WHEEL_HEIGHT,
  },
  wheelContent: {
    paddingVertical: PAD_VERTICAL,
  },
  wheelItem: {
    height: ITEM_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  wheelText: {
    fontFamily: fonts.medium,
    color: colors.text,
  },
  wheelTextSelected: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.text,
  },
  wheelTextNear: {
    fontSize: 18,
    opacity: 0.55,
  },
  wheelTextFar: {
    fontSize: 15,
    opacity: 0.25,
  },
  colon: {
    fontFamily: fonts.bold,
    fontSize: 22,
    color: colors.textDim,
    marginHorizontal: 2,
    paddingBottom: 2,
  },
  presetsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetChipActive: {
    backgroundColor: "rgba(139, 92, 246, 0.24)",
    borderColor: colors.primaryGlow,
  },
  presetText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textDim,
  },
  presetTextActive: {
    color: colors.text,
  },
  donePressable: {
    borderRadius: radii.pill,
    overflow: "hidden",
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
