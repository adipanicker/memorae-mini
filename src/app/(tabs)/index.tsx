import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  MemoryComposerModal,
  type SavedMemoryPayload,
} from "../../../components/MemoryComposerModal";
import { Orb } from "../../../components/Orb";
import {
  ReminderSheet,
  type ReminderTarget,
} from "../../../components/ReminderSheet";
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

const XP_BAR_WIDTH = 160;

interface ToastItem {
  id: number;
  message: string;
  accentColor?: string;
  actionLabel?: string;
  onActionPress?: () => void;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { stats, loading: statsLoading, refresh } = useProfileStats();

  const [memoryTypes, setMemoryTypes] = useState<MemoryType[]>([]);
  const [typesLoading, setTypesLoading] = useState(true);

  const [composerVisible, setComposerVisible] = useState(false);
  const [reminderTarget, setReminderTarget] = useState<ReminderTarget | null>(
    null,
  );
  const [listening, setListening] = useState(false);
  const [toastQueue, setToastQueue] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);

  const [promptIndex, setPromptIndex] = useState(0);
  const promptOpacity = useSharedValue(1);
  const xpFillWidth = useSharedValue(0);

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

  const isMaxLevel =
    stats !== null &&
    (stats.next_min_xp === null ||
      stats.next_level_name === null ||
      stats.next_min_xp <= stats.level_min_xp);

  const xpIntoLevel = stats ? Math.max(0, stats.xp - stats.level_min_xp) : 0;
  const xpNeeded =
    stats && stats.next_min_xp !== null
      ? Math.max(1, stats.next_min_xp - stats.level_min_xp)
      : 0;

  const progress = (() => {
    if (!stats) return 0;
    if (isMaxLevel || stats.next_min_xp === null) return 1;
    return Math.min(1, Math.max(0, xpIntoLevel / xpNeeded));
  })();

  useEffect(() => {
    xpFillWidth.value = withTiming(progress * XP_BAR_WIDTH, {
      duration: 500,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress, xpFillWidth]);

  const promptAnimatedStyle = useAnimatedStyle(() => ({
    opacity: promptOpacity.value,
  }));

  const xpBarAnimatedStyle = useAnimatedStyle(() => ({
    width: xpFillWidth.value,
  }));

  const enqueueToast = useCallback(
    (
      message: string,
      accentColor?: string,
      action?: { actionLabel: string; onActionPress: () => void },
    ) => {
      toastIdRef.current += 1;
      const id = toastIdRef.current;
      setToastQueue((prev) => [
        ...prev,
        {
          id,
          message,
          accentColor,
          actionLabel: action?.actionLabel,
          onActionPress: action?.onActionPress,
        },
      ]);
    },
    [],
  );

  const dismissToast = useCallback(() => {
    setToastQueue((prev) => prev.slice(1));
  }, []);

  const handleSaved = useCallback(
    async (saved: SavedMemoryPayload) => {
      const prevLevel = stats?.level ?? null;
      if (saved.kind === "remember") {
        setReminderTarget({ memoryId: saved.id, content: saved.content });
      }
      const updated = await refresh();
      enqueueToast("+5 XP", colors.primaryGlow);
      if (updated && prevLevel !== null && updated.level > prevLevel) {
        enqueueToast(`Level up: ${updated.level_name}`, colors.lime);
      }
    },
    [stats?.level, refresh, enqueueToast],
  );

  const currentToast = toastQueue[0] ?? null;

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
      {/* Top-left header block */}
      <View style={styles.headerBlock}>
        <View style={styles.brandRow}>
          <Text style={styles.brandText}>Memorae</Text>
          <View style={styles.brandDot} />
        </View>

        {statsLoading && !stats ? (
          <View style={styles.headerSkeletonWrap}>
            <View style={styles.headerLine2Skeleton} />
            <View style={styles.xpTrack} />
          </View>
        ) : stats ? (
          <View style={styles.statsBlock}>
            <View style={styles.levelRow}>
              <Text style={styles.levelText}>
                Lv {stats.level} · {stats.level_name}
              </Text>
              {!isMaxLevel ? (
                <Text style={styles.xpText}>
                  {xpIntoLevel}/{xpNeeded} XP
                </Text>
              ) : null}
            </View>
            <View style={styles.xpTrack}>
              <Animated.View style={[styles.xpFillWrap, xpBarAnimatedStyle]}>
                <LinearGradient
                  colors={[colors.primary, colors.pink]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.xpGradient}
                />
              </Animated.View>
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
            enqueueToast("Voice logging coming next", colors.blue);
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

      <ReminderSheet
        target={reminderTarget}
        onClose={() => setReminderTarget(null)}
        onReminderSaved={(permissionGranted) => {
          if (!permissionGranted) {
            enqueueToast(
              "Notifications are off - enable them in settings",
              colors.pink,
              {
                actionLabel: "Settings",
                onActionPress: () => {
                  void Linking.openSettings();
                },
              },
            );
          }
        }}
      />

      <Toast
        message={currentToast?.message ?? null}
        toastKey={currentToast?.id}
        accentColor={currentToast?.accentColor}
        actionLabel={currentToast?.actionLabel}
        onActionPress={currentToast?.onActionPress}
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
  headerBlock: {
    alignItems: "flex-start",
    gap: 6,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandText: {
    fontFamily: fonts.bold,
    fontSize: 26,
    letterSpacing: -0.3,
    color: colors.text,
  },
  brandDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryGlow,
    shadowColor: colors.primaryGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 4,
  },
  headerSkeletonWrap: {
    gap: 7,
    marginTop: 2,
  },
  headerLine2Skeleton: {
    width: 140,
    height: 14,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
  },
  statsBlock: {
    gap: 7,
  },
  levelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minWidth: XP_BAR_WIDTH,
    gap: 14,
  },
  levelText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textDim,
  },
  xpText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textDim,
  },
  xpTrack: {
    width: XP_BAR_WIDTH,
    height: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  xpFillWrap: {
    height: "100%",
    borderRadius: radii.pill,
    overflow: "hidden",
  },
  xpGradient: {
    width: XP_BAR_WIDTH,
    height: "100%",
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
