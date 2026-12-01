import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { FEATURE_ICONS } from "../../constants/avatar";
import { colors, fonts, radii } from "../../constants/theme";
import type { AvatarFeature } from "../../lib/api/avatar";
import type { ProfileStats } from "../../lib/api/profile";

interface XpCardProps {
  stats: ProfileStats;
  nextFeature: AvatarFeature | null;
}

export function XpCard({ stats, nextFeature }: XpCardProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const fillWidth = useSharedValue(0);

  const isMaxLevel =
    stats.next_min_xp === null ||
    stats.next_level_name === null ||
    stats.next_min_xp <= stats.level_min_xp;

  const nextLevelNum = stats.next_level ?? stats.level + 1;

  const progress = (() => {
    if (isMaxLevel || stats.next_min_xp === null) return 1;
    const span = stats.next_min_xp - stats.level_min_xp;
    if (span <= 0) return 1;
    return Math.min(1, Math.max(0, (stats.xp - stats.level_min_xp) / span));
  })();

  useEffect(() => {
    if (trackWidth <= 0) return;
    fillWidth.value = withTiming(progress * trackWidth, {
      duration: 500,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress, trackWidth, fillWidth]);

  const fillAnimatedStyle = useAnimatedStyle(() => ({
    width: fillWidth.value,
  }));

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.xpTotal}>{stats.xp} XP</Text>
        <Text style={styles.toNextText}>
          {isMaxLevel
            ? "Max level"
            : `${stats.xp_to_next ?? 0} XP to Lv ${nextLevelNum} · ${stats.next_level_name}`}
        </Text>
      </View>

      <View
        style={styles.track}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && w !== trackWidth) {
            setTrackWidth(w);
          }
        }}
      >
        <Animated.View style={[styles.fillWrap, fillAnimatedStyle]}>
          <LinearGradient
            colors={[colors.primary, colors.pink]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.gradient, { width: trackWidth || "100%" }]}
          />
        </Animated.View>
      </View>

      <Text style={styles.unlockRow}>
        {isMaxLevel || !nextFeature
          ? "Everything unlocked"
          : `Next unlock: ${FEATURE_ICONS[nextFeature.code] ?? "✨"} ${nextFeature.label}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(18, 16, 34, 0.78)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 16,
    gap: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 10,
  },
  xpTotal: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.text,
  },
  toNextText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textDim,
    flexShrink: 1,
    textAlign: "right",
  },
  track: {
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    overflow: "hidden",
  },
  fillWrap: {
    height: "100%",
    borderRadius: radii.pill,
    overflow: "hidden",
  },
  gradient: {
    height: "100%",
  },
  unlockRow: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textDim,
  },
});
