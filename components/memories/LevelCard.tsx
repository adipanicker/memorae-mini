import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { colors, fonts, radii } from "../../constants/theme";
import { useProfileStats } from "../../hooks/useProfileStats";

export function LevelCard() {
  const { stats, loading, refresh } = useProfileStats();
  const [trackWidth, setTrackWidth] = useState(0);
  const fillWidth = useSharedValue(0);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const isMaxLevel =
    stats !== null &&
    (stats.next_min_xp === null ||
      stats.next_level_name === null ||
      stats.next_min_xp <= stats.level_min_xp);

  const progress = (() => {
    if (!stats) return 0;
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

  if (loading && !stats) {
    return (
      <View style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.skeletonTitle} />
          <View style={styles.skeletonSub} />
        </View>
        <View style={styles.track} />
      </View>
    );
  }

  if (!stats) return null;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.levelTitle}>
          Lv {stats.level} · {stats.level_name}
        </Text>
        <Text style={styles.nextLabel}>
          {isMaxLevel
            ? "Max level reached"
            : `${stats.xp_to_next ?? 0} XP to ${stats.next_level_name}`}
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
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(18, 16, 34, 0.78)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  levelTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.text,
  },
  nextLabel: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textDim,
  },
  track: {
    height: 4,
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
  skeletonTitle: {
    width: 112,
    height: 15,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
  },
  skeletonSub: {
    width: 92,
    height: 12,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
});
