import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radii } from "../constants/theme";
import {
  createMemory,
  type MemoryKind,
  type MemorySource,
  type MemoryType,
} from "../lib/api/memories";

export interface SavedMemoryPayload {
  id: number;
  kind: MemoryKind;
  content: string;
}

interface MemoryComposerModalProps {
  visible: boolean;
  initialText?: string;
  source?: MemorySource;
  memoryTypes: MemoryType[];
  typesLoading: boolean;
  onClose: () => void;
  onSaved: (saved: SavedMemoryPayload) => Promise<void>;
}

function resolveDefaultType(types: MemoryType[]): string {
  const general = types.find((t) => t.code === "general");
  return general ? general.code : (types[0]?.code ?? "general");
}

function sortMemoryTypes(types: MemoryType[]): MemoryType[] {
  return [...types].sort((a, b) => {
    if (a.code === "general" && b.code !== "general") return -1;
    if (b.code === "general" && a.code !== "general") return 1;
    return a.label.localeCompare(b.label);
  });
}

export function MemoryComposerModal({
  visible,
  initialText = "",
  source = "text",
  memoryTypes,
  typesLoading,
  onClose,
  onSaved,
}: MemoryComposerModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {
        Keyboard.dismiss();
        onClose();
      }}
    >
      {visible ? (
        <ComposerContent
          initialText={initialText}
          source={source}
          memoryTypes={memoryTypes}
          typesLoading={typesLoading}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : null}
    </Modal>
  );
}

function ComposerContent({
  initialText = "",
  source = "text",
  memoryTypes,
  typesLoading,
  onClose,
  onSaved,
}: Omit<MemoryComposerModalProps, "visible">) {
  const insets = useSafeAreaInsets();
  const fullScreenHeight = Dimensions.get("screen").height;
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const chipsScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipLayouts = useRef<Record<string, { x: number; width: number }>>({});
  const savingRef = useRef(false);

  const orderedTypes = useMemo(
    () => sortMemoryTypes(memoryTypes),
    [memoryTypes],
  );

  const [text, setText] = useState(initialText);
  const [selectedType, setSelectedType] = useState(() =>
    resolveDefaultType(orderedTypes),
  );
  const [remember, setRemember] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const keyboardLift = useSharedValue(0);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (event) => {
      const screenH = Dimensions.get("screen").height;
      const screenY = event.endCoordinates.screenY;
      const lift =
        typeof screenY === "number" && screenY > 0
          ? Math.max(0, screenH - screenY)
          : event.endCoordinates.height;
      setKeyboardHeight(lift);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    keyboardLift.value = withTiming(keyboardHeight, {
      duration: 200,
      easing: Easing.out(Easing.cubic),
    });
  }, [keyboardHeight, keyboardLift]);

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 120);
    return () => clearTimeout(timer);
  }, []);

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -keyboardLift.value }],
  }));

  const handleClose = () => {
    if (saving) return;
    Keyboard.dismiss();
    setKeyboardHeight(0);
    onClose();
  };

  const handleSelectChip = (code: string) => {
    setSelectedType(code);
    const layout = chipLayouts.current[code];
    if (layout) {
      chipsScrollRef.current?.scrollTo({
        x: Math.max(0, layout.x - 12),
        animated: true,
      });
    }
  };

  const trimmed = text.trim();
  const canSave = trimmed.length > 0 && !saving && Boolean(selectedType);

  const handleSave = async () => {
    if (!canSave || savingRef.current) return;

    savingRef.current = true;
    setSaving(true);
    setError(null);

    try {
      const created = await createMemory({
        content: trimmed,
        typeCode: selectedType,
        kind: remember ? "remember" : "note",
        source,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Keyboard.dismiss();
      setKeyboardHeight(0);
      onClose();
      await onSaved({
        id: created.id,
        kind: created.kind,
        content: trimmed,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save memory. Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const maxSheetHeight = Math.max(
    220,
    fullScreenHeight - keyboardHeight - insets.top - 12,
  );

  return (
    <View style={styles.modalRoot}>
      <BlurView intensity={36} tint="dark" style={StyleSheet.absoluteFill}>
        <Pressable style={styles.backdrop} onPress={handleClose} />
      </BlurView>

      <Animated.View
        style={[
          styles.sheet,
          {
            maxHeight: maxSheetHeight,
            paddingBottom: keyboardHeight > 0 ? 16 : insets.bottom + 16,
          },
          sheetAnimatedStyle,
        ]}
      >
        <View style={styles.handle} />

        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>New memory</Text>
            <Pressable
              onPress={handleClose}
              hitSlop={10}
              accessibilityLabel="Close composer"
              style={styles.closeButton}
            >
              <Ionicons name="close" size={18} color={colors.textDim} />
            </Pressable>
          </View>

          <View style={styles.inputCard}>
            <TextInput
              ref={inputRef}
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder="e.g. Darshana's birthday is on 2nd June"
              placeholderTextColor={colors.textDim}
              multiline
              autoFocus
              textAlignVertical="top"
              editable={!saving}
            />
          </View>

          <View style={styles.typesSection}>
            {typesLoading && orderedTypes.length === 0 ? (
              <ActivityIndicator
                size="small"
                color={colors.primaryGlow}
                style={styles.typesLoader}
              />
            ) : (
              <ScrollView
                ref={chipsScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.chipsRow}
              >
                {orderedTypes.map((type) => {
                  const active = selectedType === type.code;
                  return (
                    <Pressable
                      key={type.code}
                      onLayout={(e) => {
                        chipLayouts.current[type.code] = {
                          x: e.nativeEvent.layout.x,
                          width: e.nativeEvent.layout.width,
                        };
                      }}
                      onPress={() => handleSelectChip(type.code)}
                      disabled={saving}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {type.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>

          <View style={styles.rememberRow}>
            <View style={styles.rememberLabelWrap}>
              <Ionicons
                name="sparkles-outline"
                size={16}
                color={remember ? colors.lime : colors.textDim}
              />
              <Text style={styles.rememberLabel}>Remember</Text>
            </View>
            <Switch
              value={remember}
              onValueChange={setRemember}
              disabled={saving}
              trackColor={{
                false: "rgba(255,255,255,0.12)",
                true: "rgba(139, 92, 246, 0.55)",
              }}
              thumbColor={remember ? colors.primaryGlow : colors.textDim}
            />
          </View>

          {error ? (
            <Text style={styles.errorText} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}

          <Pressable
            onPress={handleSave}
            disabled={!canSave}
            style={({ pressed }) => [
              styles.savePressable,
              !canSave && styles.saveDisabled,
              pressed && canSave && styles.savePressed,
            ]}
          >
            <LinearGradient
              colors={[colors.primary, colors.pink]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.saveGradient}
            >
              {saving ? (
                <ActivityIndicator color={colors.text} />
              ) : (
                <Text style={styles.saveText}>Save</Text>
              )}
            </LinearGradient>
          </Pressable>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(7, 6, 13, 0.55)",
  },
  sheet: {
    backgroundColor: "rgba(18, 16, 34, 0.96)",
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    marginBottom: 10,
  },
  scrollContent: {
    gap: 14,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 17,
    color: colors.text,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  inputCard: {
    backgroundColor: "rgba(27, 24, 48, 0.72)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 96,
    maxHeight: 160,
  },
  input: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
    minHeight: 68,
    padding: 0,
  },
  typesSection: {
    minHeight: 36,
    justifyContent: "center",
  },
  typesLoader: {
    alignSelf: "flex-start",
    marginLeft: 4,
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
    paddingRight: 20,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: "rgba(139, 92, 246, 0.24)",
    borderColor: colors.primaryGlow,
  },
  chipText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textDim,
  },
  chipTextActive: {
    color: colors.text,
  },
  rememberRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  rememberLabelWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rememberLabel: {
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.text,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.pink,
    paddingHorizontal: 4,
  },
  savePressable: {
    borderRadius: radii.pill,
    overflow: "hidden",
    marginTop: 2,
  },
  saveDisabled: {
    opacity: 0.45,
  },
  savePressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  saveGradient: {
    height: 50,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    color: colors.text,
  },
});
