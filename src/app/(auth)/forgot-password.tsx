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
import { getPasswordResetRedirectUrl } from "../../../lib/authRecovery";
import { supabase } from "../../../lib/supabase";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(auth)/login");
    }
  };

  const handleSendResetLink = async () => {
    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const redirectTo = getPasswordResetRedirectUrl();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        trimmedEmail,
        { redirectTo },
      );

      if (resetError) {
        setError(resetError.message);
        return;
      }

      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not send reset link. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Ambient violet & pink radial glow */}
      <View pointerEvents="none" style={styles.glowContainer}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="forgotVioletGlow" cx="25%" cy="8%" r="65%">
              <Stop offset="0%" stopColor={colors.primaryGlow} stopOpacity="0.34" />
              <Stop offset="55%" stopColor={colors.primary} stopOpacity="0.12" />
              <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="forgotPinkGlow" cx="82%" cy="18%" r="55%">
              <Stop offset="0%" stopColor={colors.pink} stopOpacity="0.22" />
              <Stop offset="60%" stopColor={colors.primary} stopOpacity="0.06" />
              <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#forgotVioletGlow)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#forgotPinkGlow)" />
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
              paddingTop: insets.top + 14,
              paddingBottom: insets.bottom + 24,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={handleBack}
            disabled={loading}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Back to login"
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.linkPressed,
            ]}
          >
            <Ionicons name="chevron-back" size={18} color={colors.textDim} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <View style={styles.card}>
            {sent ? (
              <View style={styles.successBlock}>
                <View style={styles.iconCircle}>
                  <Ionicons
                    name="mail-outline"
                    size={28}
                    color={colors.primaryGlow}
                  />
                </View>
                <Text style={styles.title}>Check Your Email</Text>
                <Text style={styles.subtitle}>
                  If an account exists with this email, you&apos;ll receive a
                  password reset link shortly.
                </Text>

                <Pressable
                  onPress={handleBack}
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

                <Pressable
                  onPress={() => {
                    setSent(false);
                    setError(null);
                  }}
                  hitSlop={8}
                  style={({ pressed }) => [pressed && styles.linkPressed]}
                >
                  <Text style={styles.resendText}>Try a different email</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={styles.headingBlock}>
                  <Text style={styles.title}>Forgot Password</Text>
                  <Text style={styles.subtitle}>
                    Enter your email and we&apos;ll send you a link to reset
                    your password.
                  </Text>
                </View>

                <View style={styles.form}>
                  <View
                    style={[
                      styles.inputWrapper,
                      focused && styles.inputWrapperFocused,
                    ]}
                  >
                    <TextInput
                      style={styles.input}
                      placeholder="Enter email"
                      placeholderTextColor={colors.textDim}
                      value={email}
                      onChangeText={(text) => {
                        setEmail(text);
                        if (error) setError(null);
                      }}
                      onFocus={() => setFocused(true)}
                      onBlur={() => setFocused(false)}
                      autoCapitalize="none"
                      autoComplete="email"
                      keyboardType="email-address"
                      textContentType="emailAddress"
                      returnKeyType="done"
                      onSubmitEditing={() => void handleSendResetLink()}
                      editable={!loading}
                    />
                  </View>

                  {error ? (
                    <Text style={styles.errorText} accessibilityRole="alert">
                      {error}
                    </Text>
                  ) : null}

                  <Pressable
                    onPress={() => void handleSendResetLink()}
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
                        <Text style={styles.buttonText}>Send Reset Link</Text>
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
    gap: 24,
  },
  backButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
  },
  backText: {
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.textDim,
  },
  card: {
    marginTop: 24,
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
  successBlock: {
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
    gap: 14,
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
  resendText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.primaryGlow,
    marginTop: 4,
  },
  linkPressed: {
    opacity: 0.75,
  },
});
