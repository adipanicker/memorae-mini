import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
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
}

export function Toast({
  message,
  toastKey,
  onDismiss,
  duration = 2000,
  accentColor = colors.primaryGlow,
}: ToastProps) {
  const insets = useSafeAreaInsets();
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(14);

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
    }, duration);

    return () => clearTimeout(timer);
  }, [message, toastKey, duration, onDismiss, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!message) return null;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.container,
        { bottom: Math.max(insets.bottom, 12) + 88 },
      ]}
    >
      <Animated.View style={[styles.pill, animatedStyle]}>
        <View style={[styles.dot, { backgroundColor: accentColor }]} />
        <Text style={styles.text} numberOfLines={1}>
          {message}
        </Text>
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
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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
  },
});
