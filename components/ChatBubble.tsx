import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { colors, fonts, radii } from "../constants/theme";
import type { AskMessage } from "../hooks/useAskChat";
import { useTypewriter } from "../hooks/useTypewriter";
import { FormattedText } from "./FormattedText";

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

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

function MiniOrbAvatar() {
  return (
    <View style={styles.avatarWrap}>
      <Svg width={26} height={26} viewBox="0 0 26 26">
        <Defs>
          <RadialGradient id="miniOrbGrad" cx="35%" cy="30%" r="65%">
            <Stop offset="0%" stopColor={colors.pink} stopOpacity="0.95" />
            <Stop offset="55%" stopColor={colors.primary} stopOpacity="0.95" />
            <Stop offset="100%" stopColor={colors.blue} stopOpacity="0.9" />
          </RadialGradient>
        </Defs>
        <Circle cx={13} cy={13} r={11} fill="url(#miniOrbGrad)" />
      </Svg>
    </View>
  );
}

function PulsingDot({ delayMs }: { delayMs: number }) {
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    opacity.value = withDelay(
      delayMs,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 420, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.35, { duration: 420, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );
  }, [delayMs, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return <Animated.View style={[styles.typingDot, style]} />;
}

export function TypingIndicator() {
  return (
    <View style={styles.assistantRow}>
      <MiniOrbAvatar />
      <View style={styles.typingDotsRow}>
        <PulsingDot delayMs={0} />
        <PulsingDot delayMs={160} />
        <PulsingDot delayMs={320} />
      </View>
    </View>
  );
}

interface ChatBubbleProps {
  message: AskMessage;
  animate?: boolean;
  onRetry: (errorMessageId: string) => void;
}

export function ChatBubble({
  message,
  animate = false,
  onRetry,
}: ChatBubbleProps) {
  const [expanded, setExpanded] = useState(false);

  const shouldAnimate =
    message.role === "assistant" && !message.error && animate;

  const { displayedText, isRevealing, skip } = useTypewriter(
    message.content,
    shouldAnimate,
  );

  const sourcesOpacity = useSharedValue(shouldAnimate ? 0 : 1);

  useEffect(() => {
    if (!isRevealing) {
      sourcesOpacity.value = withTiming(1, {
        duration: 240,
        easing: Easing.out(Easing.quad),
      });
    }
  }, [isRevealing, sourcesOpacity]);

  const sourcesAnimatedStyle = useAnimatedStyle(() => ({
    opacity: sourcesOpacity.value,
  }));

  if (message.role === "user") {
    return (
      <View style={styles.userRow}>
        <View style={styles.userBubble}>
          <Text style={styles.userText}>{message.content}</Text>
        </View>
      </View>
    );
  }

  const sources = message.sources ?? [];
  const countLabel =
    sources.length === 1 ? "Used 1 memory" : `Used ${sources.length} memories`;

  return (
    <View style={styles.assistantRow}>
      <MiniOrbAvatar />
      <Pressable
        onPress={skip}
        disabled={!isRevealing}
        style={styles.assistantBody}
      >
        {message.error ? (
          <Text style={[styles.assistantErrorText]}>{message.content}</Text>
        ) : (
          <FormattedText text={displayedText} />
        )}

        {message.error?.retryable ? (
          <Pressable
            onPress={() => onRetry(message.id)}
            hitSlop={8}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.retryPressed,
            ]}
          >
            <Ionicons name="refresh" size={14} color={colors.primaryGlow} />
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        ) : null}

        {sources.length > 0 && !isRevealing ? (
          <Animated.View style={[styles.sourcesWrap, sourcesAnimatedStyle]}>
            <Pressable
              onPress={() => setExpanded((prev) => !prev)}
              hitSlop={8}
              style={styles.sourcesToggle}
            >
              <Text style={styles.sourcesToggleText}>{countLabel}</Text>
              <Ionicons
                name={expanded ? "chevron-up" : "chevron-down"}
                size={13}
                color={colors.textDim}
              />
            </Pressable>

            {expanded ? (
              <View style={styles.sourcesList}>
                {sources.map((src) => {
                  const snippet =
                    src.content.length > 80
                      ? `${src.content.slice(0, 80)}…`
                      : src.content;
                  return (
                    <View key={src.id} style={styles.sourceItem}>
                      <Text style={styles.sourceMeta}>
                        {formatShortDate(src.created_at)} · {src.type_code}
                      </Text>
                      <Text style={styles.sourceSnippet}>{snippet}</Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </Animated.View>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  userRow: {
    alignItems: "flex-end",
  },
  userBubble: {
    maxWidth: "82%",
    backgroundColor: "rgba(27, 24, 48, 0.82)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
  userText: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
  },
  assistantRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  avatarWrap: {
    marginTop: 1,
    shadowColor: colors.primaryGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 6,
    elevation: 4,
  },
  assistantBody: {
    flex: 1,
    maxWidth: "92%",
    gap: 8,
  },
  assistantErrorText: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: colors.pink,
  },
  retryButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(192, 132, 252, 0.35)",
  },
  retryPressed: {
    opacity: 0.8,
  },
  retryText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.primaryGlow,
  },
  sourcesWrap: {
    gap: 8,
  },
  sourcesToggle: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 2,
  },
  sourcesToggleText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textDim,
  },
  sourcesList: {
    gap: 8,
    paddingLeft: 10,
    borderLeftWidth: 1.5,
    borderLeftColor: colors.border,
  },
  sourceItem: {
    gap: 2,
  },
  sourceMeta: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.primaryGlow,
  },
  sourceSnippet: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textDim,
  },
  typingDotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 26,
    paddingHorizontal: 4,
  },
  typingDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryGlow,
  },
});
