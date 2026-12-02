import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { colors, fonts, radii } from "../../../constants/theme";
import {
  clearRecoveryState,
  useAuthRecoveryState,
} from "../../../lib/authRecovery";
import { supabase } from "../../../lib/supabase";

const MIN_PASSWORD_LENGTH = 6;

export default function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const recovery = useAuthRecoveryState();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focusedField, setFocusedField] = useState<
    "new" | "confirm" | null
  >(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  const handleRequestNewLink = () => {
    clearRecoveryState();
    router.replace("/(auth)/forgot-password");
  };

  const handleBackToLogin = async () => {
    clearRecoveryState();
    await supabase.auth.signOut().catch(() => {});
    router.replace("/(auth)/login");
  };

  const handleUpdatePassword = async () => {
    if (!recovery.isRecoverySession || recovery.status !== "ready") {
      setError(
        "Your recovery session is not active. Please open the reset link from your email again.",
      );
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setUpdated(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update password. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const isProcessing = recovery.status === "processing";
  const isInvalidOrMissing =
    !updated &&
    !isProcessing &&
    (recovery.status === "error" || !recovery.isRecoverySession);

  return (
    <View style={styles.root}>
      {/* Ambient violet & pink radial glow */}
      <View pointerEvents="none" style={styles.glowContainer}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="resetVioletGlow" cx="25%" cy="8%" r="65%">
              <Stop offset="0%" stopColor={colors.primaryGlow} stopOpacity="0.34" />
              <Stop offset="55%" stopColor={colors.primary} stopOpacity="0.12" />
              <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="resetPinkGlow" cx="82%" cy="18%" r="55%">
              <Stop offset="0%" stopColor={colors.pink} stopOpacity="0.22" />
              <Stop offset="60%" stopColor={colors.primary} stopOpacity="0.06" />
              <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#resetVioletGlow)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#resetPinkGlow)" />
        </Svg>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: insets.top + 32,
              paddingBottom: insets.bottom + 24,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            {updated ? (
              <View style={styles.centerBlock}>
                <View style={styles.iconCircle}>
                  <Ionicons
                    name="checkmark-outline"
                    size={30}
                    color={colors.primaryGlow}
                  />
                </View>
                <Text style={styles.title}>Password Updated</Text>
                <Text style={styles.subtitle}>
                  Your password has been changed successfully. You can now sign
                  in with your new password.
                </Text>

                <Pressable
                  onPress={() => void handleBackToLogin()}
                  style={({ pressed }) => [
                    styles.buttonPressable,
                    styles.fullWidth,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <LinearGradient
                    colors={[colors.primary, colors.pink]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.buttonGradient}
                  >
                    <Text style={styles.buttonText}>Back to Log In</Text>
                  </LinearGradient>
                </Pressable>
              </View>
            ) : isProcessing ? (
              <View style={styles.centerBlock}>
                <ActivityIndicator size="large" color={colors.primaryGlow} />
                <Text style={styles.title}>Verifying Reset Link</Text>
                <Text style={styles.subtitle}>
                  Please wait while we verify your recovery session.
                </Text>
              </View>
            ) : isInvalidOrMissing ? (
              <View style={styles.centerBlock}>
                <View style={[styles.iconCircle, styles.iconCircleError]}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={28}
                    color={colors.pink}
                  />
                </View>
                <Text style={styles.title}>Reset Link Unavailable</Text>
                <Text style={styles.subtitle}>
                  {recovery.error ??
                    "Open the password reset link from your email to set a new password."}
                </Text>

                <Pressable
                  onPress={handleRequestNewLink}
                  style={({ pressed }) => [
                    styles.buttonPressable,
                    styles.fullWidth,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <LinearGradient
                    colors={[colors.primary, colors.pink]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.buttonGradient}
                  >
                    <Text style={styles.buttonText}>Request New Link</Text>
                  </LinearGradient>
                </Pressable>

                <Pressable
                  onPress={() => void handleBackToLogin()}
                  hitSlop={8}
                  style={({ pressed }) => [pressed && styles.linkPressed]}
                >
                  <Text style={styles.secondaryLink}>Back to Log In</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={styles.headingBlock}>
                  <Text style={styles.title}>Reset Password</Text>
                  <Text style={styles.subtitle}>
                    Choose a new password for your Memorae account.
                  </Text>
                </View>

                <View style={styles.form}>
                  <View
                    style={[
                      styles.inputWrapper,
                      focusedField === "new" && styles.inputWrapperFocused,
                    ]}
                  >
                    <TextInput
                      style={styles.input}
                      placeholder="New password"
                      placeholderTextColor={colors.textDim}
                      value={newPassword}
                      onChangeText={(text) => {
                        setNewPassword(text);
                        if (error) setError(null);
                      }}
                      onFocus={() => setFocusedField("new")}
                      onBlur={() => setFocusedField(null)}
                      secureTextEntry={!showNew}
                      autoCapitalize="none"
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="next"
                      editable={!loading}
                    />
                    <Pressable
                      onPress={() => setShowNew((prev) => !prev)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showNew ? "Hide new password" : "Show new password"
                      }
                      style={styles.eyeButton}
                    >
                      <Ionicons
                        name={showNew ? "eye-off-outline" : "eye-outline"}
                        size={19}
                        color={colors.textDim}
                      />
                    </Pressable>
                  </View>

                  <View
                    style={[
                      styles.inputWrapper,
                      focusedField === "confirm" && styles.inputWrapperFocused,
                    ]}
                  >
                    <TextInput
                      style={styles.input}
                      placeholder="Confirm new password"
                      placeholderTextColor={colors.textDim}
                      value={confirmPassword}
                      onChangeText={(text) => {
                        setConfirmPassword(text);
                        if (error) setError(null);
                      }}
                      onFocus={() => setFocusedField("confirm")}
                      onBlur={() => setFocusedField(null)}
                      secureTextEntry={!showConfirm}
                      autoCapitalize="none"
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="done"
                      onSubmitEditing={() => void handleUpdatePassword()}
                      editable={!loading}
                    />
                    <Pressable
                      onPress={() => setShowConfirm((prev) => !prev)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showConfirm
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      style={styles.eyeButton}
                    >
                      <Ionicons
                        name={showConfirm ? "eye-off-outline" : "eye-outline"}
                        size={19}
                        color={colors.textDim}
                      />
                    </Pressable>
                  </View>

                  {error ? (
                    <Text style={styles.errorText} accessibilityRole="alert">
                      {error}
                    </Text>
                  ) : null}

                  <Pressable
                    onPress={() => void handleUpdatePassword()}
                    disabled={loading}
                    style={({ pressed }) => [
                      styles.buttonPressable,
                      pressed && !loading && styles.buttonPressed,
                      loading && styles.buttonDisabled,
                    ]}
                  >
                    <LinearGradient
                      colors={[colors.primary, colors.pink]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.buttonGradient}
                    >
                      {loading ? (
                        <ActivityIndicator color={colors.text} />
                      ) : (
                        <Text style={styles.buttonText}>Update Password</Text>
                      )}
                    </LinearGradient>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
  },
  glowContainer: {
    ...StyleSheet.flatten(StyleSheet.absoluteFill),
    height: 360,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    justifyContent: "center",
  },
  card: {
    backgroundColor: "rgba(18, 16, 34, 0.84)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: radii.sheet,
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 24,
    gap: 22,
  },
  headingBlock: {
    alignItems: "center",
    gap: 8,
  },
  centerBlock: {
    alignItems: "center",
    gap: 14,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: radii.pill,
    backgroundColor: "rgba(139, 92, 246, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.35)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  iconCircleError: {
    backgroundColor: "rgba(244, 114, 182, 0.14)",
    borderColor: "rgba(244, 114, 182, 0.35)",
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 25,
    letterSpacing: -0.4,
    color: colors.text,
    textAlign: "center",
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textDim,
    textAlign: "center",
  },
  form: {
    gap: 12,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(27, 24, 48, 0.72)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingHorizontal: 16,
    height: 52,
  },
  inputWrapperFocused: {
    borderColor: colors.primary,
    backgroundColor: "rgba(32, 27, 58, 0.88)",
  },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.text,
    padding: 0,
  },
  eyeButton: {
    paddingLeft: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.pink,
    textAlign: "center",
  },
  buttonPressable: {
    borderRadius: radii.pill,
    overflow: "hidden",
    marginTop: 4,
  },
  fullWidth: {
    width: "100%",
    marginTop: 8,
  },
  buttonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonGradient: {
    height: 54,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    color: colors.text,
  },
  secondaryLink: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.primaryGlow,
    marginTop: 4,
  },
  linkPressed: {
    opacity: 0.75,
  },
});
