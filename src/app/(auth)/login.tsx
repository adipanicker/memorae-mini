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
import { Avatar } from "../../../components/avatar/Avatar";
import { colors, fonts, radii } from "../../../constants/theme";
import { supabase } from "../../../lib/supabase";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleLogin = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter your email and password.");
      setNotice(null);
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (signInError) {
        setError(signInError.message);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong. Try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Enter your email above to receive a password reset link.");
      setNotice(null);
      return;
    }

    setResetting(true);
    setError(null);
    setNotice(null);

    try {
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(trimmedEmail);
      if (resetError) {
        setError(resetError.message);
      } else {
        setNotice("Password reset link sent. Check your email.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send reset email.",
      );
    } finally {
      setResetting(false);
    }
  };

  const busy = loading || resetting;

  return (
    <View style={styles.root}>
      {/* Ambient violet & pink radial glow */}
      <View pointerEvents="none" style={styles.glowContainer}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="loginVioletGlow" cx="25%" cy="8%" r="65%">
              <Stop offset="0%" stopColor={colors.primaryGlow} stopOpacity="0.34" />
              <Stop offset="55%" stopColor={colors.primary} stopOpacity="0.12" />
              <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="loginPinkGlow" cx="82%" cy="18%" r="55%">
              <Stop offset="0%" stopColor={colors.pink} stopOpacity="0.22" />
              <Stop offset="60%" stopColor={colors.primary} stopOpacity="0.06" />
              <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#loginVioletGlow)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#loginPinkGlow)" />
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
              paddingTop: insets.top + 28,
              paddingBottom: insets.bottom + 24,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Compact Memorae orb & wordmark */}
          <View style={styles.brandSection}>
            <Avatar base="orb" features={[]} size={64} animated />
            <Text style={styles.brandName}>Memorae</Text>
          </View>

          {/* Dark-purple glass form surface */}
          <View style={styles.card}>
            <View style={styles.headingBlock}>
              <Text style={styles.title}>Welcome Back</Text>
              <Text style={styles.subtitle}>
                Ready to continue your memory journey?
              </Text>
            </View>

            <View style={styles.form}>
              <View
                style={[
                  styles.inputWrapper,
                  focusedField === "email" && styles.inputWrapperFocused,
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
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  editable={!busy}
                />
              </View>

              <View
                style={[
                  styles.inputWrapper,
                  focusedField === "password" && styles.inputWrapperFocused,
                ]}
              >
                <TextInput
                  style={styles.input}
                  placeholder="Password"
                  placeholderTextColor={colors.textDim}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (error) setError(null);
                  }}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete="current-password"
                  textContentType="password"
                  returnKeyType="done"
                  onSubmitEditing={() => void handleLogin()}
                  editable={!busy}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? "Hide password" : "Show password"
                  }
                  style={styles.eyeButton}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={19}
                    color={colors.textDim}
                  />
                </Pressable>
              </View>

              <View style={styles.forgotRow}>
                <Pressable
                  onPress={() => void handleForgotPassword()}
                  disabled={busy}
                  hitSlop={8}
                  style={({ pressed }) => [pressed && styles.linkPressed]}
                >
                  <Text style={styles.forgotText}>
                    {resetting ? "Sending link..." : "Forgot password?"}
                  </Text>
                </Pressable>
              </View>

              {error ? (
                <Text style={styles.errorText} accessibilityRole="alert">
                  {error}
                </Text>
              ) : null}

              {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}

              <Pressable
                onPress={() => void handleLogin()}
                disabled={busy}
                style={({ pressed }) => [
                  styles.buttonPressable,
                  pressed && !busy && styles.buttonPressed,
                  busy && styles.buttonDisabled,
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
                    <Text style={styles.buttonText}>Log In</Text>
                  )}
                </LinearGradient>
              </Pressable>
            </View>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Don&apos;t have an account? </Text>
            <Pressable
              onPress={() => router.push("/(auth)/signup")}
              disabled={busy}
              hitSlop={8}
              style={({ pressed }) => [pressed && styles.linkPressed]}
            >
              <Text style={styles.footerLink}>Sign up</Text>
            </Pressable>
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
    gap: 24,
  },
  brandSection: {
    alignItems: "center",
    gap: 8,
  },
  brandName: {
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: -0.2,
    color: colors.text,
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
    gap: 6,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 26,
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
  forgotRow: {
    alignItems: "flex-end",
    marginTop: -2,
  },
  forgotText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.primaryGlow,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.pink,
    textAlign: "center",
  },
  noticeText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.primaryGlow,
    textAlign: "center",
  },
  buttonPressable: {
    borderRadius: radii.pill,
    overflow: "hidden",
    marginTop: 4,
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
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  footerText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textDim,
  },
  footerLink: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.primaryGlow,
  },
  linkPressed: {
    opacity: 0.75,
  },
});
