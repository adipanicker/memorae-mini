import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AVATAR_BASES,
  getAvatarBase,
  type AvatarBaseId,
} from "../../constants/avatar";
import { colors, fonts, radii } from "../../constants/theme";
import { useKeyboardLift } from "../../hooks/useKeyboardLift";
import { updateProfile } from "../../lib/api/avatar";
import { Avatar } from "../avatar/Avatar";

interface EditProfileSheetProps {
  visible: boolean;
  initialName: string | null;
  initialAvatar: string | null;
  unlockedCodes: string[];
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}

export function EditProfileSheet({
  visible,
  initialName,
  initialAvatar,
  unlockedCodes,
  onClose,
  onSaved,
}: EditProfileSheetProps) {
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
        <EditProfileContent
          initialName={initialName}
          initialAvatar={initialAvatar}
          unlockedCodes={unlockedCodes}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : null}
    </Modal>
  );
}

function EditProfileContent({
  initialName,
  initialAvatar,
  unlockedCodes,
  onClose,
  onSaved,
}: Omit<EditProfileSheetProps, "visible">) {
  const insets = useSafeAreaInsets();
  const fullScreenHeight = Dimensions.get("screen").height;
  const { keyboardHeight, isKeyboardVisible, keyboardLift } = useKeyboardLift();

  const normalizedInitialName = (initialName ?? "").trim();
  const normalizedInitialAvatar = getAvatarBase(initialAvatar).id;

  const [name, setName] = useState(normalizedInitialName);
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarBaseId>(
    normalizedInitialAvatar,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -keyboardLift.value }],
  }));

  const trimmedName = name.trim();
  const isNameValid = trimmedName.length >= 1 && trimmedName.length <= 24;
  const hasChanged =
    trimmedName !== normalizedInitialName ||
    selectedAvatar !== normalizedInitialAvatar;
  const canSave = hasChanged && isNameValid && !saving;

  const handleClose = () => {
    if (saving) return;
    Keyboard.dismiss();
    onClose();
  };

  const handleSave = async () => {
    if (!canSave || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);

    try {
      await updateProfile({
        displayName: trimmedName,
        avatar: selectedAvatar,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Keyboard.dismiss();
      await onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update profile. Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const maxSheetHeight = Math.max(
    260,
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
            paddingBottom: isKeyboardVisible ? 16 : insets.bottom + 16,
          },
          sheetAnimatedStyle,
        ]}
      >
        <View style={styles.handle} />

        <View style={styles.header}>
          <Text style={styles.title}>Edit profile</Text>
          <Pressable
            onPress={handleClose}
            hitSlop={10}
            accessibilityLabel="Close edit profile"
            style={styles.closeButton}
          >
            <Ionicons name="close" size={18} color={colors.textDim} />
          </Pressable>
        </View>

        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.previewWrap}>
            <Avatar base={selectedAvatar} features={unlockedCodes} size={140} />
          </View>

          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={(t) => {
                setName(t);
                setError(null);
              }}
              placeholder="Your name"
              placeholderTextColor={colors.textDim}
              maxLength={24}
              editable={!saving}
              returnKeyType="done"
            />
          </View>

          <Text style={styles.sectionLabel}>Choose your character</Text>

          <View style={styles.grid}>
            {AVATAR_BASES.map((item) => {
              const active = selectedAvatar === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    void Haptics.impactAsync(
                      Haptics.ImpactFeedbackStyle.Light,
                    );
                    setSelectedAvatar(item.id);
                    setError(null);
                  }}
                  disabled={saving}
                  style={[styles.tile, active && styles.tileActive]}
                >
                  {item.emoji ? (
                    <Text style={styles.tileEmoji}>{item.emoji}</Text>
                  ) : (
                    <Avatar
                      base="orb"
                      features={[]}
                      size={42}
                      animated={false}
                    />
                  )}
                  <Text
                    style={[
                      styles.tileLabel,
                      active && styles.tileLabelActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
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
    gap: 10,
  },
  handle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 18,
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
  scrollContent: {
    gap: 14,
  },
  previewWrap: {
    alignItems: "center",
  },
  inputWrap: {
    backgroundColor: "rgba(27, 24, 48, 0.72)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingHorizontal: 16,
    height: 50,
    justifyContent: "center",
  },
  input: {
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.text,
    padding: 0,
  },
  sectionLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textDim,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  tile: {
    width: "31%",
    flexGrow: 1,
    minHeight: 82,
    borderRadius: 16,
    backgroundColor: "rgba(27, 24, 48, 0.65)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
  },
  tileActive: {
    borderColor: colors.primary,
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    shadowColor: colors.primaryGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 4,
  },
  tileEmoji: {
    fontSize: 36,
    lineHeight: 42,
  },
  tileLabel: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textDim,
  },
  tileLabelActive: {
    color: colors.text,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.pink,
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
