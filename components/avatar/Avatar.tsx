import { memo, useEffect, useId, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient as SvgLinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Stop,
} from "react-native-svg";
import { getAvatarBase } from "../../constants/avatar";
import { colors } from "../../constants/theme";

interface AvatarProps {
  base: string | null | undefined;
  features: string[];
  size: number;
  animated?: boolean;
}

const SPARKLE_COORDS = [
  { x: 0.14, y: 0.22, r: 0.042, delay: 0 },
  { x: 0.86, y: 0.2, r: 0.036, delay: 320 },
  { x: 0.1, y: 0.66, r: 0.032, delay: 640 },
  { x: 0.9, y: 0.64, r: 0.04, delay: 200 },
  { x: 0.26, y: 0.88, r: 0.03, delay: 480 },
  { x: 0.76, y: 0.87, r: 0.034, delay: 800 },
];

function SparkleStar({
  cx,
  cy,
  radius,
  delay,
  animated,
}: {
  cx: number;
  cy: number;
  radius: number;
  delay: number;
  animated: boolean;
}) {
  const opacity = useSharedValue(animated ? 0.35 : 0.9);
  const scale = useSharedValue(animated ? 0.8 : 1);

  useEffect(() => {
    cancelAnimation(opacity);
    cancelAnimation(scale);
    if (!animated) {
      opacity.value = 0.9;
      scale.value = 1;
      return;
    }
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 650, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.3, { duration: 650, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );
    scale.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1.18, { duration: 650, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.8, { duration: 650, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );
  }, [animated, delay, opacity, scale]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const box = radius * 2.4;
  const mid = box / 2;
  const inner = radius * 0.28;
  const points = [
    `${mid},${mid - radius}`,
    `${mid + inner},${mid - inner}`,
    `${mid + radius},${mid}`,
    `${mid + inner},${mid + inner}`,
    `${mid},${mid + radius}`,
    `${mid - inner},${mid + inner}`,
    `${mid - radius},${mid}`,
    `${mid - inner},${mid - inner}`,
  ].join(" ");

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: cx - mid,
          top: cy - mid,
          width: box,
          height: box,
        },
        style,
      ]}
    >
      <Svg width={box} height={box} viewBox={`0 0 ${box} ${box}`}>
        <Polygon points={points} fill="#FDE68A" />
      </Svg>
    </Animated.View>
  );
}

export const Avatar = memo(function Avatar({
  base,
  features,
  size,
  animated: animatedProp,
}: AvatarProps) {
  const uid = useId().replace(/:/g, "");
  const animated = animatedProp ?? size >= 96;
  const featureSet = useMemo(() => new Set(features), [features]);

  const hasWings = featureSet.has("wings");
  const hasRainbow = featureSet.has("rainbow");
  const hasAuraRing = featureSet.has("aura_ring");
  const hasLegend = featureSet.has("legend");
  const hasCrown = featureSet.has("crown");
  const hasHalo = featureSet.has("halo");
  const hasSparkles = featureSet.has("sparkles");
  const hasOrbit = featureSet.has("orbit");
  const hasComet = featureSet.has("comet");

  const baseOption = getAvatarBase(base);
  const discSize = size * 0.68;
  const center = size / 2;
  const discRadius = discSize / 2;

  const rainbowRot = useSharedValue(0);
  const auraOpacity = useSharedValue(0.65);
  const wingFlap = useSharedValue(0);
  const haloBob = useSharedValue(0);
  const orbitRot = useSharedValue(0);
  const cometRot = useSharedValue(0);
  const legendShine = useSharedValue(0.88);

  useEffect(() => {
    cancelAnimation(rainbowRot);
    cancelAnimation(auraOpacity);
    cancelAnimation(wingFlap);
    cancelAnimation(haloBob);
    cancelAnimation(orbitRot);
    cancelAnimation(cometRot);
    cancelAnimation(legendShine);

    if (!animated) {
      rainbowRot.value = 0;
      auraOpacity.value = 0.65;
      wingFlap.value = 0;
      haloBob.value = 0;
      orbitRot.value = 0;
      cometRot.value = 0;
      legendShine.value = 0.92;
      return;
    }

    if (hasRainbow) {
      rainbowRot.value = 0;
      rainbowRot.value = withRepeat(
        withTiming(360, { duration: 14000, easing: Easing.linear }),
        -1,
        false,
      );
    }
    if (hasAuraRing) {
      auraOpacity.value = 0.42;
      auraOpacity.value = withRepeat(
        withTiming(0.88, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      );
    }
    if (hasWings) {
      wingFlap.value = 0;
      wingFlap.value = withRepeat(
        withTiming(1, { duration: 1250, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      );
    }
    if (hasHalo) {
      haloBob.value = -2;
      haloBob.value = withRepeat(
        withTiming(2, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      );
    }
    if (hasOrbit) {
      orbitRot.value = 0;
      orbitRot.value = withRepeat(
        withTiming(360, { duration: 12000, easing: Easing.linear }),
        -1,
        false,
      );
    }
    if (hasComet) {
      cometRot.value = 0;
      cometRot.value = withRepeat(
        withTiming(-360, { duration: 8000, easing: Easing.linear }),
        -1,
        false,
      );
    }
    if (hasLegend) {
      legendShine.value = 0.72;
      legendShine.value = withRepeat(
        withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      );
    }
  }, [
    animated,
    hasRainbow,
    hasAuraRing,
    hasWings,
    hasHalo,
    hasOrbit,
    hasComet,
    hasLegend,
    rainbowRot,
    auraOpacity,
    wingFlap,
    haloBob,
    orbitRot,
    cometRot,
    legendShine,
  ]);

  const rainbowStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rainbowRot.value}deg` }],
  }));

  const auraStyle = useAnimatedStyle(() => ({
    opacity: auraOpacity.value,
  }));

  const leftWingStyle = useAnimatedStyle(() => ({
    transform: [
      { scaleX: 1 - wingFlap.value * 0.06 },
      { rotate: `${-wingFlap.value * 5}deg` },
    ],
  }));

  const rightWingStyle = useAnimatedStyle(() => ({
    transform: [
      { scaleX: 1 - wingFlap.value * 0.06 },
      { rotate: `${wingFlap.value * 5}deg` },
    ],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: haloBob.value }],
  }));

  const orbitStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${orbitRot.value}deg` }],
  }));

  const cometStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${cometRot.value}deg` }],
  }));

  const legendStyle = useAnimatedStyle(() => ({
    opacity: legendShine.value,
  }));

  const crownW = discSize * 0.34;
  const crownH = crownW * 0.62;
  const haloW = discSize * 0.48;
  const haloH = haloW * 0.28;

  return (
    <View style={[styles.root, { width: size, height: size }]}>
      {/* Back layer: Wings */}
      {hasWings ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, leftWingStyle]}
          >
            <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
              <Defs>
                <SvgLinearGradient
                  id={`wingL-${uid}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <Stop offset="0%" stopColor="#F4F2FF" stopOpacity="0.92" />
                  <Stop
                    offset="100%"
                    stopColor={colors.primaryGlow}
                    stopOpacity="0.45"
                  />
                </SvgLinearGradient>
              </Defs>
              <Path
                d={`M ${center - discRadius * 0.72} ${center - discRadius * 0.1} C ${size * 0.06} ${size * 0.18}, ${size * 0.02} ${size * 0.48}, ${center - discRadius * 0.68} ${center + discRadius * 0.45} C ${size * 0.12} ${size * 0.56}, ${size * 0.16} ${size * 0.44}, ${center - discRadius * 0.72} ${center - discRadius * 0.1} Z`}
                fill={`url(#wingL-${uid})`}
              />
            </Svg>
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, rightWingStyle]}
          >
            <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
              <Defs>
                <SvgLinearGradient
                  id={`wingR-${uid}`}
                  x1="100%"
                  y1="0%"
                  x2="0%"
                  y2="100%"
                >
                  <Stop offset="0%" stopColor="#F4F2FF" stopOpacity="0.92" />
                  <Stop
                    offset="100%"
                    stopColor={colors.primaryGlow}
                    stopOpacity="0.45"
                  />
                </SvgLinearGradient>
              </Defs>
              <Path
                d={`M ${center + discRadius * 0.72} ${center - discRadius * 0.1} C ${size * 0.94} ${size * 0.18}, ${size * 0.98} ${size * 0.48}, ${center + discRadius * 0.68} ${center + discRadius * 0.45} C ${size * 0.88} ${size * 0.56}, ${size * 0.84} ${size * 0.44}, ${center + discRadius * 0.72} ${center - discRadius * 0.1} Z`}
                fill={`url(#wingR-${uid})`}
              />
            </Svg>
          </Animated.View>
        </>
      ) : null}

      {/* Back layer: Rainbow ring */}
      {hasRainbow ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, rainbowStyle]}
        >
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <Defs>
              <SvgLinearGradient
                id={`rb-${uid}`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <Stop offset="0%" stopColor={colors.primary} stopOpacity="0.95" />
                <Stop offset="33%" stopColor={colors.pink} stopOpacity="0.95" />
                <Stop offset="66%" stopColor={colors.blue} stopOpacity="0.95" />
                <Stop offset="100%" stopColor={colors.lime} stopOpacity="0.9" />
              </SvgLinearGradient>
            </Defs>
            <Circle
              cx={center}
              cy={center}
              r={discRadius + size * 0.055}
              fill="none"
              stroke={`url(#rb-${uid})`}
              strokeWidth={Math.max(2, size * 0.025)}
            />
          </Svg>
        </Animated.View>
      ) : null}

      {/* Back layer: Aura ring */}
      {hasAuraRing ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, auraStyle]}
        >
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <Defs>
              <RadialGradient id={`aura-${uid}`} cx="50%" cy="50%" r="50%">
                <Stop
                  offset="62%"
                  stopColor={colors.primaryGlow}
                  stopOpacity="0"
                />
                <Stop
                  offset="78%"
                  stopColor={colors.primaryGlow}
                  stopOpacity="0.55"
                />
                <Stop offset="100%" stopColor={colors.primary} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle
              cx={center}
              cy={center}
              r={discRadius + size * 0.11}
              fill={`url(#aura-${uid})`}
            />
          </Svg>
        </Animated.View>
      ) : null}

      {/* Base Disc */}
      <View
        style={[
          styles.discContainer,
          {
            width: discSize,
            height: discSize,
            borderRadius: discRadius,
          },
        ]}
      >
        <Svg
          width={discSize}
          height={discSize}
          viewBox={`0 0 ${discSize} ${discSize}`}
          style={StyleSheet.absoluteFill}
        >
          {baseOption.id === "orb" ? (
            <>
              <Defs>
                <RadialGradient id={`orbB-${uid}`} cx="50%" cy="50%" r="50%">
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
                <RadialGradient id={`orbP-${uid}`} cx="30%" cy="28%" r="58%">
                  <Stop offset="0%" stopColor={colors.pink} stopOpacity="0.82" />
                  <Stop offset="100%" stopColor={colors.pink} stopOpacity="0" />
                </RadialGradient>
                <RadialGradient id={`orbBl-${uid}`} cx="72%" cy="72%" r="55%">
                  <Stop offset="0%" stopColor={colors.blue} stopOpacity="0.78" />
                  <Stop offset="100%" stopColor={colors.blue} stopOpacity="0" />
                </RadialGradient>
                <RadialGradient id={`orbH-${uid}`} cx="36%" cy="24%" r="36%">
                  <Stop offset="0%" stopColor={colors.text} stopOpacity="0.52" />
                  <Stop offset="100%" stopColor={colors.text} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Circle
                cx={discRadius}
                cy={discRadius}
                r={discRadius}
                fill={`url(#orbB-${uid})`}
              />
              <Circle
                cx={discRadius}
                cy={discRadius}
                r={discRadius}
                fill={`url(#orbP-${uid})`}
              />
              <Circle
                cx={discRadius}
                cy={discRadius}
                r={discRadius}
                fill={`url(#orbBl-${uid})`}
              />
              <Circle
                cx={discRadius}
                cy={discRadius}
                r={discRadius}
                fill={`url(#orbH-${uid})`}
              />
            </>
          ) : (
            <>
              <Defs>
                <SvgLinearGradient
                  id={`discGrad-${uid}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <Stop
                    offset="0%"
                    stopColor={colors.primary}
                    stopOpacity="0.28"
                  />
                  <Stop
                    offset="55%"
                    stopColor={colors.pink}
                    stopOpacity="0.16"
                  />
                  <Stop
                    offset="100%"
                    stopColor={colors.blue}
                    stopOpacity="0.22"
                  />
                </SvgLinearGradient>
              </Defs>
              <Circle
                cx={discRadius}
                cy={discRadius}
                r={discRadius}
                fill={colors.surface}
              />
              <Circle
                cx={discRadius}
                cy={discRadius}
                r={discRadius}
                fill={`url(#discGrad-${uid})`}
              />
            </>
          )}
        </Svg>

        {baseOption.emoji ? (
          <Text style={{ fontSize: discSize * 0.5 }}>{baseOption.emoji}</Text>
        ) : null}
      </View>

      {/* Front layer: Legend frame */}
      {hasLegend ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, legendStyle]}
        >
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <Defs>
              <SvgLinearGradient
                id={`leg-${uid}`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <Stop offset="0%" stopColor="#FDE68A" stopOpacity="1" />
                <Stop offset="50%" stopColor="#F59E0B" stopOpacity="1" />
                <Stop offset="100%" stopColor="#D97706" stopOpacity="1" />
              </SvgLinearGradient>
            </Defs>
            <Circle
              cx={center}
              cy={center}
              r={discRadius}
              fill="none"
              stroke={`url(#leg-${uid})`}
              strokeWidth={Math.max(2.5, size * 0.028)}
            />
            <Circle
              cx={center}
              cy={center + discRadius}
              r={Math.max(5, size * 0.048)}
              fill="#F59E0B"
              stroke="#07060D"
              strokeWidth={1.5}
            />
          </Svg>
        </Animated.View>
      ) : null}

      {/* Front layer: Crown (below halo) */}
      {hasCrown ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: center - crownW / 2,
            top: center - discRadius - crownH * 0.62,
            width: crownW,
            height: crownH,
          }}
        >
          <Svg width={crownW} height={crownH} viewBox="0 0 36 22">
            <Defs>
              <SvgLinearGradient
                id={`cr-${uid}`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <Stop offset="0%" stopColor="#FDE68A" />
                <Stop offset="100%" stopColor="#F59E0B" />
              </SvgLinearGradient>
            </Defs>
            <Polygon
              points="3,20 2,6 11,13 18,2 25,13 34,6 33,20"
              fill={`url(#cr-${uid})`}
              stroke="#FEF3C7"
              strokeWidth={1}
            />
          </Svg>
        </View>
      ) : null}

      {/* Front layer: Halo (above crown) */}
      {hasHalo ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              left: center - haloW / 2,
              top: center - discRadius - size * 0.145,
              width: haloW,
              height: haloH,
            },
            haloStyle,
          ]}
        >
          <Svg width={haloW} height={haloH} viewBox="0 0 60 18">
            <Ellipse
              cx={30}
              cy={9}
              rx={26}
              ry={5.5}
              fill="none"
              stroke="#FDE68A"
              strokeWidth={2.5}
            />
          </Svg>
        </Animated.View>
      ) : null}

      {/* Front layer: Orbit */}
      {hasOrbit ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, orbitStyle]}
        >
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <Ellipse
              cx={center}
              cy={center}
              rx={discRadius + size * 0.125}
              ry={discRadius + size * 0.035}
              fill="none"
              stroke="rgba(192, 132, 252, 0.45)"
              strokeWidth={1.2}
              strokeDasharray="3 5"
              transform={`rotate(-22 ${center} ${center})`}
            />
            <Circle
              cx={center + discRadius + size * 0.11}
              cy={center - size * 0.045}
              r={Math.max(3, size * 0.028)}
              fill="#E2E8F0"
            />
          </Svg>
        </Animated.View>
      ) : null}

      {/* Front layer: Comet */}
      {hasComet ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, cometStyle]}
        >
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <Defs>
              <SvgLinearGradient
                id={`cmt-${uid}`}
                x1="0%"
                y1="50%"
                x2="100%"
                y2="50%"
              >
                <Stop offset="0%" stopColor={colors.blue} stopOpacity="0" />
                <Stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.95" />
              </SvgLinearGradient>
            </Defs>
            <Path
              d={`M ${center - discRadius - size * 0.11} ${center - size * 0.08} Q ${center - discRadius * 0.4} ${center - discRadius - size * 0.16} ${center + size * 0.04} ${center - discRadius - size * 0.13}`}
              fill="none"
              stroke={`url(#cmt-${uid})`}
              strokeWidth={Math.max(2, size * 0.02)}
              strokeLinecap="round"
            />
            <Circle
              cx={center + size * 0.04}
              cy={center - discRadius - size * 0.13}
              r={Math.max(3, size * 0.03)}
              fill="#E0F2FE"
            />
          </Svg>
        </Animated.View>
      ) : null}

      {/* Front layer: Sparkles */}
      {hasSparkles
        ? SPARKLE_COORDS.map((sp, i) => (
            <SparkleStar
              key={i}
              cx={size * sp.x}
              cy={size * sp.y}
              radius={size * sp.r}
              delay={sp.delay}
              animated={animated}
            />
          ))
        : null}
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    alignItems: "center",
    justifyContent: "center",
  },
  discContainer: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
  },
});
