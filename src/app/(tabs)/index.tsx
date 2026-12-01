import {
  getRecordingPermissionsAsync,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { File } from "expo-file-system";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, StyleSheet, Text, View } from "react-native";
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
import { Orb, type OrbMode } from "../../../components/Orb";
import {
  ReminderSheet,
  type ReminderTarget,
} from "../../../components/ReminderSheet";
import { Toast } from "../../../components/Toast";
import { colors, fonts, radii } from "../../../constants/theme";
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

const PROMPTS = [
  "What's on your mind?",
  "What did you do today?",
  "Anything worth remembering?",
  "How are you feeling?",
  "Any plans coming up?",
];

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
  const { stats, loading: statsLoading, refresh } = useProfileStats();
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

  const promptAnimatedStyle = useAnimatedStyle(() => ({
    opacity: promptOpacity.value,
  }));

  const xpBarAnimatedStyle = useAnimatedStyle(() => ({
    width: xpFillWidth.value,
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
          mode={orbMode}
          onTap={openTextComposer}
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
  transcribingText: {
    fontFamily: fonts.medium,
    color: colors.primaryGlow,
  },
});
