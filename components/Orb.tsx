import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { colors } from "../constants/theme";

interface OrbProps {
  size?: number;
  listening: boolean;
  onTap: () => void;
  onListeningStart: () => void;
  onListeningEnd: () => void;
}

export function Orb({
  size = 220,
  listening,
  onTap,
  onListeningStart,
  onListeningEnd,
}: OrbProps) {
  const listeningRef = useRef(false);

  const breathScale = useSharedValue(1);
  const ringScale = useSharedValue(0.92);
  const ringOpacity = useSharedValue(0.42);

  useEffect(() => {
    cancelAnimation(breathScale);
    cancelAnimation(ringScale);
    cancelAnimation(ringOpacity);

    if (listening) {
      breathScale.value = withRepeat(
        withTiming(1.07, {
          duration: 550,
          easing: Easing.inOut(Easing.sin),
        }),
        -1,
        true,
      );
      ringScale.value = 0.95;
      ringOpacity.value = 0.6;
      ringScale.value = withRepeat(
        withTiming(1.42, {
          duration: 1100,
          easing: Easing.out(Easing.cubic),
        }),
        -1,
        false,
      );
      ringOpacity.value = withRepeat(
        withTiming(0, {
          duration: 1100,
          easing: Easing.out(Easing.cubic),
        }),
        -1,
        false,
      );
    } else {
      breathScale.value = withRepeat(
        withTiming(1.04, {
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
        }),
        -1,
        true,
      );
      ringScale.value = 0.92;
      ringOpacity.value = 0.36;
      ringScale.value = withRepeat(
        withTiming(1.32, {
          duration: 3000,
          easing: Easing.out(Easing.cubic),
        }),
        -1,
        false,
      );
      ringOpacity.value = withRepeat(
        withTiming(0, {
          duration: 3000,
          easing: Easing.out(Easing.cubic),
        }),
        -1,
        false,
      );
    }
  }, [listening, breathScale, ringScale, ringOpacity]);

  const orbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breathScale.value }],
  }));

  const ringAnimatedStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  const handleLongPress = () => {
    listeningRef.current = true;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onListeningStart();
  };

  const handlePressOut = () => {
    if (listeningRef.current) {
      listeningRef.current = false;
      onListeningEnd();
    }
  };

  const handlePress = () => {
    if (!listeningRef.current) {
      onTap();
    }
  };

  const coreSize = size * 0.78;
  const center = size / 2;
  const coreRadius = coreSize / 2;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Expanding outer ring pulse */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pulseRing,
          {
            width: coreSize,
            height: coreSize,
            borderRadius: coreRadius,
            borderColor: listening ? colors.pink : colors.primaryGlow,
          },
          ringAnimatedStyle,
        ]}
      />

      <Pressable
        onPress={handlePress}
        onLongPress={handleLongPress}
        onPressOut={handlePressOut}
        delayLongPress={400}
        accessibilityRole="button"
        accessibilityLabel="Memorae orb. Tap to type, hold to speak."
        style={styles.pressable}
      >
        <Animated.View style={orbAnimatedStyle}>
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <Defs>
              <RadialGradient id="orbOuterGlow" cx="50%" cy="50%" r="50%">
                <Stop
                  offset="45%"
                  stopColor={colors.primary}
                  stopOpacity="0.32"
                />
                <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
              </RadialGradient>

              <RadialGradient id="orbBase" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#1B1336" stopOpacity="1" />
                <Stop
                  offset="65%"
                  stopColor={colors.primary}
                  stopOpacity="0.72"
                />
                <Stop
                  offset="100%"
                  stopColor={colors.primaryGlow}
                  stopOpacity="0.9"
                />
              </RadialGradient>

              <RadialGradient id="orbPink" cx="30%" cy="28%" r="58%">
                <Stop offset="0%" stopColor={colors.pink} stopOpacity="0.82" />
                <Stop
                  offset="65%"
                  stopColor={colors.pink}
                  stopOpacity="0.18"
                />
                <Stop offset="100%" stopColor={colors.pink} stopOpacity="0" />
              </RadialGradient>

              <RadialGradient id="orbBlue" cx="72%" cy="72%" r="55%">
                <Stop offset="0%" stopColor={colors.blue} stopOpacity="0.78" />
                <Stop
                  offset="65%"
                  stopColor={colors.blue}
                  stopOpacity="0.16"
                />
                <Stop offset="100%" stopColor={colors.blue} stopOpacity="0" />
              </RadialGradient>

              <RadialGradient id="orbHighlight" cx="36%" cy="24%" r="36%">
                <Stop offset="0%" stopColor={colors.text} stopOpacity="0.52" />
                <Stop
                  offset="60%"
                  stopColor={colors.primaryGlow}
                  stopOpacity="0.12"
                />
                <Stop offset="100%" stopColor={colors.text} stopOpacity="0" />
              </RadialGradient>
            </Defs>

            {/* Layer 1: Faint outer glow */}
            <Circle
              cx={center}
              cy={center}
              r={center}
              fill="url(#orbOuterGlow)"
            />

            {/* Layer 2: Core sphere */}
            <Circle
              cx={center}
              cy={center}
              r={coreRadius}
              fill="url(#orbBase)"
            />

            {/* Layer 3: Pink nebula */}
            <Circle
              cx={center}
              cy={center}
              r={coreRadius}
              fill="url(#orbPink)"
            />

            {/* Layer 4: Blue nebula */}
            <Circle
              cx={center}
              cy={center}
              r={coreRadius}
              fill="url(#orbBlue)"
            />

            {/* Layer 5: Soft highlight */}
            <Circle
              cx={center}
              cy={center}
              r={coreRadius}
              fill="url(#orbHighlight)"
            />
          </Svg>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  pulseRing: {
    position: "absolute",
    borderWidth: 1.5,
  },
  pressable: {
    alignItems: "center",
    justifyContent: "center",
  },
});

