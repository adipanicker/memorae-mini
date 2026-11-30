import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radii } from "../constants/theme";
import { createMemory, type MemoryType } from "../lib/api/memories";

interface MemoryComposerModalProps {
  visible: boolean;
  memoryTypes: MemoryType[];
  typesLoading: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

function resolveDefaultType(types: MemoryType[]): string {
  const general = types.find((t) => t.code === "general");
  return general ? general.code : (types[0]?.code ?? "general");
}

export function MemoryComposerModal({
  visible,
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
      onRequestClose={onClose}
    >
      {visible ? (
        <ComposerContent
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
  memoryTypes,
  typesLoading,
  onClose,
  onSaved,
}: Omit<MemoryComposerModalProps, "visible">) {
  const insets = useSafeAreaInsets();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const savingRef = useRef(false);

  const [text, setText] = useState("");
  const [selectedType, setSelectedType] = useState(() =>
    resolveDefaultType(memoryTypes),
  );
  const [remember, setRemember] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 120);
    return () => clearTimeout(timer);
  }, []);

  const trimmed = text.trim();
  const canSave = trimmed.length > 0 && !saving && Boolean(selectedType);

  const handleSave = async () => {
    if (!canSave || savingRef.current) return;

    savingRef.current = true;
    setSaving(true);
    setError(null);

    try {
      await createMemory({
        content: trimmed,
        typeCode: selectedType,
        kind: remember ? "remember" : "note",
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
      await onSaved();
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

  return (
    <View style={styles.modalRoot}>
        <BlurView intensity={36} tint="dark" style={StyleSheet.absoluteFill}>
          <Pressable
            style={styles.backdrop}
            onPress={() => {
              if (!saving) onClose();
            }}
          />
        </BlurView>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardView}
          pointerEvents="box-none"
        >
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            <View style={styles.handle} />

            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>New memory</Text>
              <Pressable
                onPress={() => {
                  if (!saving) onClose();
                }}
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
              {typesLoading && memoryTypes.length === 0 ? (
                <ActivityIndicator
                  size="small"
                  color={colors.primaryGlow}
                  style={styles.typesLoader}
                />
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.chipsRow}
                >
                  {memoryTypes.map((type) => {
                    const active = selectedType === type.code;
                    return (
                      <Pressable
                        key={type.code}
                        onPress={() => setSelectedType(type.code)}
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
          </View>
        </KeyboardAvoidingView>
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
  keyboardView: {
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "rgba(18, 16, 34, 0.95)",
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 14,
  },
  handle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    marginBottom: 4,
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
    minHeight: 110,
    maxHeight: 170,
  },
  input: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
    minHeight: 82,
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
