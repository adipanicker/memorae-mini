import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radii } from "../constants/theme";

export interface ToastProps {
  message: string | null;
  toastKey?: number | string;
  onDismiss: () => void;
  duration?: number;
  accentColor?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  secondaryActionLabel?: string;
  onSecondaryActionPress?: () => void;
}

export function Toast({
  message,
  toastKey,
  onDismiss,
  duration,
  accentColor = colors.primaryGlow,
  actionLabel,
  onActionPress,
  secondaryActionLabel,
  onSecondaryActionPress,
}: ToastProps) {
  const insets = useSafeAreaInsets();
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(14);
  const hasPrimary = Boolean(actionLabel && onActionPress);
  const hasSecondary = Boolean(secondaryActionLabel && onSecondaryActionPress);
  const hasActions = hasPrimary || hasSecondary;
  const effectiveDuration =
    duration ?? (hasSecondary ? 8000 : hasPrimary ? 4000 : 2000);

  useEffect(() => {
    if (!message) {
      opacity.value = 0;
      translateY.value = 14;
      return;
    }

    opacity.value = 0;
    translateY.value = 14;

    opacity.value = withTiming(1, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
    translateY.value = withTiming(0, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });

    const timer = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 200 });
      translateY.value = withTiming(14, { duration: 200 }, (finished) => {
        if (finished) {
          runOnJS(onDismiss)();
        }
      });
    }, effectiveDuration);

    return () => clearTimeout(timer);
  }, [message, toastKey, effectiveDuration, onDismiss, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!message) return null;

  return (
    <View
      pointerEvents={hasActions ? "box-none" : "none"}
      style={[
        styles.container,
        { bottom: Math.max(insets.bottom, 12) + 88 },
      ]}
    >
      <Animated.View
        style={[
          styles.pill,
          hasSecondary && styles.pillStacked,
          animatedStyle,
        ]}
      >
        <View style={styles.messageRow}>
          <View style={[styles.dot, { backgroundColor: accentColor }]} />
          <Text style={styles.text} numberOfLines={2}>
            {message}
          </Text>
          {hasPrimary && !hasSecondary && actionLabel && onActionPress ? (
            <Pressable
              onPress={() => {
                onActionPress();
                onDismiss();
              }}
              hitSlop={8}
              style={styles.actionButton}
            >
              <Text style={styles.actionText}>{actionLabel}</Text>
            </Pressable>
          ) : null}
        </View>

        {hasSecondary ? (
          <View style={styles.actionsRow}>
            {actionLabel && onActionPress ? (
              <Pressable
                onPress={() => {
                  onActionPress();
                  onDismiss();
                }}
                hitSlop={8}
                style={styles.actionChip}
              >
                <Text style={styles.actionText}>{actionLabel}</Text>
              </Pressable>
            ) : null}
            {secondaryActionLabel && onSecondaryActionPress ? (
              <Pressable
                onPress={() => {
                  onSecondaryActionPress();
                  onDismiss();
                }}
                hitSlop={8}
                style={styles.secondaryChip}
              >
                <Text style={styles.secondaryText}>
                  {secondaryActionLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 20,
    right: 20,
    alignItems: "center",
    zIndex: 100,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: "rgba(27, 24, 48, 0.94)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    maxWidth: "100%",
  },
  pillStacked: {
    borderRadius: radii.card,
    paddingVertical: 12,
    gap: 10,
  },
  messageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
  },
  text: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.text,
    flexShrink: 1,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 10,
  },
  actionButton: {
    paddingLeft: 6,
    paddingVertical: 2,
  },
  actionChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: "rgba(139, 92, 246, 0.24)",
  },
  secondaryChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  actionText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.primaryGlow,
  },
  secondaryText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textDim,
  },
});
