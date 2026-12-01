import {
  getRecordingPermissionsAsync,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { File } from "expo-file-system";
import * as Haptics from "expo-haptics";
import { useIsFocused } from "expo-router/react-navigation";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { Avatar } from "../../../components/avatar/Avatar";
import {
  MemoryComposerModal,
  type SavedMemoryPayload,
} from "../../../components/MemoryComposerModal";
import { Orb, type OrbMode } from "../../../components/Orb";
import {
  ReminderSheet,
  type ReminderTarget,
} from "../../../components/ReminderSheet";
import { useSwipeLock } from "../../../components/SwipeLockContext";
import { Toast } from "../../../components/Toast";
import { colors, fonts, radii } from "../../../constants/theme";
import { useAvatar } from "../../../hooks/useAvatar";
import { useProfileStats } from "../../../hooks/useProfileStats";
import {
  fetchMemoryTypes,
  type MemorySource,
  type MemoryType,
} from "../../../lib/api/memories";
import {
  GeminiAuthError,
  GeminiBusyError,
  GeminiEmptyError,
  GeminiQuotaError,
  GeminiRequestError,
  transcribeAudio,
} from "../../../lib/gemini";

const ANY_TIME_PROMPTS = [
  "Wassup?",
  "How're you feeling?",
  "Anything worth remembering?",
  "Got a thought? Say it out loud.",
  "What's one thing from today?",
  "Spill it.",
  "Any wins today?",
  "Something on your mind?",
  "What did you do today?",
  "Who did you hang out with?",
];

function getTimeOfDayPrompts(hour: number): string[] {
  if (hour >= 5 && hour <= 11) {
    return ["Morning! What's the plan today?", "How'd you sleep?"];
  }
  if (hour >= 12 && hour <= 16) {
    return ["How's the day going?", "Lunch break thoughts?"];
  }
  if (hour >= 17 && hour <= 21) {
    return ["How was today?", "What's the highlight of today?"];
  }
  return [
    "Anything on your mind before bed?",
    "One thing to remember from today?",
  ];
}

function getNamePrompts(displayName: string | null): string[] {
  const trimmed = displayName?.trim() ?? "";
  if (!trimmed) return [];
  const firstWord = trimmed.split(/\s+/)[0];
  if (!firstWord) return [];
  return [
    `Hey ${firstWord}, wassup?`,
    `${firstWord}, how're you feeling?`,
    `What's up, ${firstWord}?`,
  ];
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pickInitialPrompt(now: Date, displayName: string | null): string {
  const priority = [
    ...getTimeOfDayPrompts(now.getHours()),
    ...getNamePrompts(displayName),
  ];
  return priority[Math.floor(Math.random() * priority.length)];
}

const PROMPT_ROTATE_MS = 5000;
const HEADER_AVATAR_SIZE = 64;
const HEADER_GLOW_SIZE = Math.round(HEADER_AVATAR_SIZE * 1.8);

const XP_BAR_WIDTH = 160;
const MAX_RECORDING_MS = 60_000;
const MIN_RECORDING_MS = 1_000;

interface ToastItem {
  id: number;
  message: string;
  accentColor?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  secondaryActionLabel?: string;
  onSecondaryActionPress?: () => void;
}

function formatTimer(totalSeconds: number): string {
  const clamped = Math.max(0, Math.min(60, totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function getTranscriptionErrorMessage(err: unknown): string {
  if (err instanceof GeminiBusyError) return "Gemini is busy right now";
  if (err instanceof GeminiQuotaError) {
    return "Voice limit reached, try again in a minute";
  }
  if (err instanceof GeminiEmptyError) return "Couldn't hear anything";
  if (err instanceof GeminiRequestError) {
    return "Couldn't process that recording, try again";
  }
  if (err instanceof GeminiAuthError) return "Voice isn't configured correctly";
  return "No connection";
}

function deleteLocalFileSafe(uri: string | null) {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore local cleanup failure
  }
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const isFocused = useIsFocused();
  const { acquire, release } = useSwipeLock();
  const { width: screenWidth } = useWindowDimensions();
  const { stats, loading: statsLoading, refresh } = useProfileStats();
  const {
    base: avatarBase,
    features: avatarFeatures,
    loading: avatarLoading,
  } = useAvatar({ stats, loading: statsLoading });
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const [memoryTypes, setMemoryTypes] = useState<MemoryType[]>([]);
  const [typesLoading, setTypesLoading] = useState(true);

  const [composerVisible, setComposerVisible] = useState(false);
  const [composerInitialText, setComposerInitialText] = useState("");
  const [composerSource, setComposerSource] = useState<MemorySource>("text");
  const [reminderTarget, setReminderTarget] = useState<ReminderTarget | null>(
    null,
  );

  const [orbMode, setOrbMode] = useState<OrbMode>("idle");
  const [orbPressed, setOrbPressed] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [toastQueue, setToastQueue] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);

  const recordingActiveRef = useRef(false);
  const holdReleasedRef = useRef(false);
  const recordingStartMsRef = useRef(0);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingAudioUriRef = useRef<string | null>(null);
  const runTranscriptionRef = useRef<(uri: string) => Promise<void>>(
    async () => {},
  );

  const [currentPrompt, setCurrentPrompt] = useState(() =>
    pickInitialPrompt(new Date(), null),
  );
  const [levelUpPopTick, setLevelUpPopTick] = useState(0);
  const promptBagRef = useRef<string[]>([]);
  const promptOpacity = useSharedValue(1);
  const xpFillWidth = useSharedValue(0);
  const avatarPressScale = useSharedValue(1);
  const avatarPopScale = useSharedValue(1);
  const avatarGlowFlash = useSharedValue(0);

  const shouldLockOrb =
    orbPressed || orbMode === "listening" || orbMode === "transcribing";

  useEffect(() => {
    if (shouldLockOrb) {
      acquire("orb");
    } else {
      release("orb");
    }
  }, [shouldLockOrb, acquire, release]);

  useEffect(() => {
    return () => release("orb");
  }, [release]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const promptPool = useMemo(() => {
    const hour = new Date().getHours();
    return [
      ...ANY_TIME_PROMPTS,
      ...getTimeOfDayPrompts(hour),
      ...getNamePrompts(stats?.display_name ?? null),
    ];
  }, [stats?.display_name]);

  useEffect(() => {
    promptBagRef.current = [];
  }, [promptPool]);

  const advancePrompt = useCallback(() => {
    setCurrentPrompt((prev) => {
      if (promptBagRef.current.length === 0) {
        const fresh = shuffleArray(promptPool);
        if (fresh.length > 1 && fresh[0] === prev) {
          const lastIdx = fresh.length - 1;
          const tmp = fresh[0];
          fresh[0] = fresh[lastIdx];
          fresh[lastIdx] = tmp;
        }
        promptBagRef.current = fresh;
      }
      return promptBagRef.current.shift() ?? prev;
    });
  }, [promptPool]);

  const isPromptPaused =
    orbMode === "listening" ||
    orbMode === "transcribing" ||
    composerVisible ||
    reminderTarget !== null;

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
    if (isPromptPaused) return;

    const interval = setInterval(() => {
      promptOpacity.value = withTiming(
        0,
        { duration: 280, easing: Easing.out(Easing.quad) },
        (finished) => {
          if (finished) {
            runOnJS(advancePrompt)();
            promptOpacity.value = withTiming(1, {
              duration: 340,
              easing: Easing.in(Easing.quad),
            });
          }
        },
      );
    }, PROMPT_ROTATE_MS);

    return () => clearInterval(interval);
  }, [isPromptPaused, promptOpacity, advancePrompt]);

  const clearRecordingTimer = useCallback(() => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  }, []);

  const discardPendingAudio = useCallback(() => {
    deleteLocalFileSafe(pendingAudioUriRef.current);
    pendingAudioUriRef.current = null;
  }, []);

  const openTextComposer = useCallback(() => {
    setComposerInitialText("");
    setComposerSource("text");
    setComposerVisible(true);
  }, []);

  const enqueueToast = useCallback(
    (
      message: string,
      accentColor?: string,
      action?: {
        actionLabel: string;
        onActionPress: () => void;
        secondaryActionLabel?: string;
        onSecondaryActionPress?: () => void;
      },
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
          secondaryActionLabel: action?.secondaryActionLabel,
          onSecondaryActionPress: action?.onSecondaryActionPress,
        },
      ]);
    },
    [],
  );

  const dismissToast = useCallback(() => {
    setToastQueue((prev) => prev.slice(1));
  }, []);

  const runTranscription = useCallback(
    async (uri: string) => {
      setOrbMode("transcribing");
      try {
        const transcript = await transcribeAudio(uri, "audio/m4a");
        pendingAudioUriRef.current = null;
        setOrbMode("idle");
        setComposerInitialText(transcript);
        setComposerSource("voice");
        setComposerVisible(true);
      } catch (err) {
        setOrbMode("idle");
        pendingAudioUriRef.current = uri;
        enqueueToast(getTranscriptionErrorMessage(err), colors.pink, {
          actionLabel: "Retry",
          onActionPress: () => {
            if (pendingAudioUriRef.current) {
              void runTranscriptionRef.current(pendingAudioUriRef.current);
            }
          },
          secondaryActionLabel: "Type instead",
          onSecondaryActionPress: () => {
            discardPendingAudio();
            openTextComposer();
          },
        });
      }
    },
    [discardPendingAudio, enqueueToast, openTextComposer],
  );

  useEffect(() => {
    runTranscriptionRef.current = runTranscription;
  }, [runTranscription]);

  const stopAndTranscribe = useCallback(async () => {
    if (!recordingActiveRef.current) return;
    recordingActiveRef.current = false;
    clearRecordingTimer();

    const durationMs = Date.now() - recordingStartMsRef.current;

    try {
      await recorder.stop();
    } catch {
      // Ignore stop error and inspect uri/duration below
    } finally {
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    }

    const uri = recorder.uri;

    if (durationMs < MIN_RECORDING_MS || !uri) {
      deleteLocalFileSafe(uri);
      setOrbMode("idle");
      setElapsedSeconds(0);
      enqueueToast("Too short, hold a bit longer", colors.blue);
      return;
    }

    setElapsedSeconds(0);
    await runTranscription(uri);
  }, [clearRecordingTimer, enqueueToast, recorder, runTranscription]);

  const discardActiveRecording = useCallback(async () => {
    if (!recordingActiveRef.current) return;
    recordingActiveRef.current = false;
    clearRecordingTimer();
    setOrbMode("idle");
    setElapsedSeconds(0);

    try {
      await recorder.stop();
    } catch {
      // Ignore
    } finally {
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    }

    deleteLocalFileSafe(recorder.uri);
  }, [clearRecordingTimer, recorder]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active" && recordingActiveRef.current) {
        void discardActiveRecording();
      }
    });
    return () => {
      sub.remove();
      clearRecordingTimer();
    };
  }, [clearRecordingTimer, discardActiveRecording]);

  const handleListeningStart = useCallback(async () => {
    if (orbMode !== "idle" || recordingActiveRef.current) return;
    holdReleasedRef.current = false;

    const currentPerm = await getRecordingPermissionsAsync();
    const granted = currentPerm.granted
      ? true
      : (await requestRecordingPermissionsAsync()).granted;

    if (!granted) {
      enqueueToast("Microphone is off", colors.pink, {
        actionLabel: "Settings",
        onActionPress: () => {
          void Linking.openSettings();
        },
      });
      return;
    }

    if (holdReleasedRef.current) return;

    try {
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      if (holdReleasedRef.current) {
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
        return;
      }

      await recorder.prepareToRecordAsync();
      if (holdReleasedRef.current) {
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
        return;
      }

      recorder.record();
      recordingActiveRef.current = true;
      recordingStartMsRef.current = Date.now();
      setElapsedSeconds(0);
      setOrbMode("listening");

      clearRecordingTimer();
      recordingTimerRef.current = setInterval(() => {
        const elapsedMs = Date.now() - recordingStartMsRef.current;
        setElapsedSeconds(Math.floor(elapsedMs / 1000));
        if (elapsedMs >= MAX_RECORDING_MS) {
          void stopAndTranscribe();
        }
      }, 250);
    } catch {
      recordingActiveRef.current = false;
      clearRecordingTimer();
      setOrbMode("idle");
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      enqueueToast("Could not start recording", colors.pink);
    }
  }, [
    clearRecordingTimer,
    enqueueToast,
    orbMode,
    recorder,
    stopAndTranscribe,
  ]);

  const handleListeningEnd = useCallback(() => {
    holdReleasedRef.current = true;
    if (recordingActiveRef.current) {
      void stopAndTranscribe();
    }
  }, [stopAndTranscribe]);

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

  useEffect(() => {
    if (levelUpPopTick === 0) return;
    avatarPopScale.value = withSequence(
      withSpring(1.18, { damping: 10, stiffness: 260 }),
      withSpring(1, { damping: 14, stiffness: 220 }),
    );
    avatarGlowFlash.value = withSequence(
      withTiming(1, { duration: 180 }),
      withTiming(0, { duration: 450 }),
    );
  }, [levelUpPopTick, avatarPopScale, avatarGlowFlash]);

  const promptAnimatedStyle = useAnimatedStyle(() => ({
    opacity: promptOpacity.value,
  }));

  const xpBarAnimatedStyle = useAnimatedStyle(() => ({
    width: xpFillWidth.value,
  }));

  const avatarAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: avatarPressScale.value * avatarPopScale.value },
    ],
  }));

  const avatarFlashStyle = useAnimatedStyle(() => ({
    opacity: avatarGlowFlash.value,
  }));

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
        setLevelUpPopTick((t) => t + 1);
      }
    },
    [stats?.level, refresh, enqueueToast],
  );

  const currentToast = toastQueue[0] ?? null;

  const hintLabel =
    orbMode === "listening"
      ? `Listening... release to send  ${formatTimer(elapsedSeconds)}`
      : orbMode === "transcribing"
        ? "Transcribing..."
        : "Tap to type · Hold to speak";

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
      {/* Header row: left brand/XP + right Avatar */}
      <View style={styles.headerRow}>
        <View
          style={[
            styles.headerBlock,
            { maxWidth: Math.max(160, screenWidth - 120) },
          ]}
        >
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

        <View style={styles.avatarOuter}>
          {avatarLoading ? (
            <View style={styles.avatarSkeleton} />
          ) : (
            <>
              <View pointerEvents="none" style={styles.avatarGlowWrap}>
                <Svg
                  width={HEADER_GLOW_SIZE}
                  height={HEADER_GLOW_SIZE}
                  viewBox={`0 0 ${HEADER_GLOW_SIZE} ${HEADER_GLOW_SIZE}`}
                >
                  <Defs>
                    <RadialGradient
                      id="homeHeaderAvatarGlow"
                      cx="50%"
                      cy="50%"
                      r="50%"
                    >
                      <Stop
                        offset="0%"
                        stopColor={colors.primaryGlow}
                        stopOpacity="0.28"
                      />
                      <Stop
                        offset="100%"
                        stopColor={colors.bg}
                        stopOpacity="0"
                      />
                    </RadialGradient>
                  </Defs>
                  <Circle
                    cx={HEADER_GLOW_SIZE / 2}
                    cy={HEADER_GLOW_SIZE / 2}
                    r={HEADER_AVATAR_SIZE * 0.9}
                    fill="url(#homeHeaderAvatarGlow)"
                  />
                </Svg>
              </View>

              <Animated.View
                pointerEvents="none"
                style={[styles.avatarFlashRing, avatarFlashStyle]}
              />

              <Pressable
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Open profile"
                onPressIn={() => {
                  avatarPressScale.value = withSpring(0.94, {
                    damping: 16,
                    stiffness: 300,
                  });
                }}
                onPressOut={() => {
                  avatarPressScale.value = withSpring(1, {
                    damping: 16,
                    stiffness: 300,
                  });
                }}
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.navigate("/(tabs)/profile");
                }}
                style={styles.avatarPressable}
              >
                <Animated.View
                  style={[styles.avatarAnimated, avatarAnimatedStyle]}
                >
                  <Avatar
                    base={avatarBase}
                    features={avatarFeatures}
                    size={HEADER_AVATAR_SIZE}
                    animated={isFocused}
                  />
                </Animated.View>
              </Pressable>
            </>
          )}
        </View>
      </View>

      {/* Centered prompt + Orb + hint */}
      <View style={styles.centerArea}>
        <View style={styles.promptBox}>
          <Animated.Text style={[styles.promptText, promptAnimatedStyle]}>
            {currentPrompt}
          </Animated.Text>
        </View>

        <Orb
          size={236}
          mode={orbMode}
          paused={!isFocused}
          onTap={openTextComposer}
          onPressIn={() => setOrbPressed(true)}
          onPressEnd={() => setOrbPressed(false)}
          onListeningStart={() => {
            void handleListeningStart();
          }}
          onListeningEnd={handleListeningEnd}
        />

        <Text
          style={[
            styles.hintText,
            orbMode === "listening" && styles.listeningText,
            orbMode === "transcribing" && styles.transcribingText,
          ]}
        >
          {hintLabel}
        </Text>
      </View>

      <MemoryComposerModal
        visible={composerVisible}
        initialText={composerInitialText}
        source={composerSource}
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
        secondaryActionLabel={currentToast?.secondaryActionLabel}
        onSecondaryActionPress={currentToast?.onSecondaryActionPress}
        onDismiss={dismissToast}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 24,
    paddingRight: 20,
    overflow: "visible",
  },
  headerBlock: {
    alignItems: "flex-start",
    gap: 6,
    flexShrink: 1,
  },
  avatarOuter: {
    width: HEADER_AVATAR_SIZE,
    height: HEADER_AVATAR_SIZE,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  avatarGlowWrap: {
    position: "absolute",
    width: HEADER_GLOW_SIZE,
    height: HEADER_GLOW_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarFlashRing: {
    position: "absolute",
    width: HEADER_AVATAR_SIZE + 14,
    height: HEADER_AVATAR_SIZE + 14,
    borderRadius: radii.pill,
    backgroundColor: "rgba(192, 132, 252, 0.36)",
  },
  avatarPressable: {
    overflow: "visible",
  },
  avatarAnimated: {
    overflow: "visible",
  },
  avatarSkeleton: {
    width: HEADER_AVATAR_SIZE,
    height: HEADER_AVATAR_SIZE,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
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
    paddingHorizontal: 24,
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
  transcribingText: {
    fontFamily: fonts.medium,
    color: colors.primaryGlow,
  },
});
