import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MemoryComposerModal } from "../../../components/MemoryComposerModal";
import { Orb } from "../../../components/Orb";
import { Toast } from "../../../components/Toast";
import { colors, fonts, radii } from "../../../constants/theme";
import { useProfileStats } from "../../../hooks/useProfileStats";
import { fetchMemoryTypes, type MemoryType } from "../../../lib/api/memories";

const PROMPTS = [
  "What's on your mind?",
  "What did you do today?",
  "Anything worth remembering?",
  "How are you feeling?",
  "Any plans coming up?",
];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { stats, loading: statsLoading, refresh } = useProfileStats();

  const [memoryTypes, setMemoryTypes] = useState<MemoryType[]>([]);
  const [typesLoading, setTypesLoading] = useState(true);

  const [composerVisible, setComposerVisible] = useState(false);
  const [listening, setListening] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    accentColor?: string;
  } | null>(null);

  const [promptIndex, setPromptIndex] = useState(0);
  const promptOpacity = useSharedValue(1);

  useEffect(() => {
    let mounted = true;
    fetchMemoryTypes()
      .then((types) => {
        if (mounted) setMemoryTypes(types);
      })
      .catch(() => {
        // Keep empty if fetch fails; composer handles empty state cleanly
      })
      .finally(() => {
        if (mounted) setTypesLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      promptOpacity.value = withTiming(
        0,
        { duration: 280, easing: Easing.out(Easing.quad) },
        (finished) => {
          if (finished) {
            runOnJS(setPromptIndex)((prev) => (prev + 1) % PROMPTS.length);
            promptOpacity.value = withTiming(1, {
              duration: 340,
              easing: Easing.in(Easing.quad),
            });
          }
        },
      );
    }, 6000);

    return () => clearInterval(interval);
  }, [promptOpacity]);

  const promptAnimatedStyle = useAnimatedStyle(() => ({
    opacity: promptOpacity.value,
  }));

  const showToast = useCallback((message: string, accentColor?: string) => {
    setToast({ message, accentColor });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const handleSaved = useCallback(async () => {
    const prevLevel = stats?.level ?? null;
    const updated = await refresh();
    if (updated && prevLevel !== null && updated.level > prevLevel) {
      showToast(`Level up: ${updated.level_name}`, colors.lime);
    } else {
      showToast("+5 XP", colors.primaryGlow);
    }
  }, [stats?.level, refresh, showToast]);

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

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 16,
          paddingBottom: Math.max(insets.bottom, 12) + 100,
        },
      ]}
    >
      {/* Top level pill */}
      <View style={styles.topArea}>
        {statsLoading && !stats ? (
          <View style={styles.levelPillSkeleton} />
        ) : stats ? (
          <View style={styles.levelPill}>
            <Text style={styles.levelText}>
              Lv {stats.level} · {stats.level_name}
            </Text>
            <View style={styles.xpTrack}>
              <View
                style={[styles.xpFill, { width: `${Math.round(progress * 100)}%` }]}
              />
            </View>
          </View>
        ) : null}
      </View>

      {/* Centered prompt + Orb + hint */}
      <View style={styles.centerArea}>
        <View style={styles.promptBox}>
          <Animated.Text style={[styles.promptText, promptAnimatedStyle]}>
            {PROMPTS[promptIndex]}
          </Animated.Text>
        </View>

        <Orb
          size={236}
          listening={listening}
          onTap={() => setComposerVisible(true)}
          onListeningStart={() => setListening(true)}
          onListeningEnd={() => {
            setListening(false);
            showToast("Voice logging coming next", colors.blue);
          }}
        />

        <Text style={[styles.hintText, listening && styles.listeningText]}>
          {listening ? "Listening..." : "Tap to type · Hold to speak"}
        </Text>
      </View>

      <MemoryComposerModal
        visible={composerVisible}
        memoryTypes={memoryTypes}
        typesLoading={typesLoading}
        onClose={() => setComposerVisible(false)}
        onSaved={handleSaved}
      />

      <Toast
        message={toast?.message ?? null}
        accentColor={toast?.accentColor}
        onDismiss={dismissToast}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: 24,
  },
  topArea: {
    alignItems: "center",
    minHeight: 42,
    justifyContent: "center",
  },
  levelPillSkeleton: {
    width: 148,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  levelPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: "rgba(18, 16, 34, 0.78)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    gap: 5,
    minWidth: 148,
  },
  levelText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.text,
    letterSpacing: 0.2,
  },
  xpTrack: {
    width: 108,
    height: 3,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    overflow: "hidden",
  },
  xpFill: {
    height: "100%",
    borderRadius: radii.pill,
    backgroundColor: colors.primaryGlow,
  },
  centerArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
  },
  promptBox: {
    minHeight: 32,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  promptText: {
    fontFamily: fonts.medium,
    fontSize: 20,
    color: colors.text,
    textAlign: "center",
    letterSpacing: -0.2,
  },
  hintText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textDim,
    letterSpacing: 0.2,
  },
  listeningText: {
    fontFamily: fonts.medium,
    color: colors.pink,
  },
});
