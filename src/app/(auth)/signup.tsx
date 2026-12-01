import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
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
import { AVATAR_BASES, type AvatarBaseId } from "../../../constants/avatar";
import { colors, fonts, radii } from "../../../constants/theme";
import { updateProfile } from "../../../lib/api/avatar";
import { supabase } from "../../../lib/supabase";

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarBaseId>("orb");
  const [focusedField, setFocusedField] = useState<
    "name" | "email" | "password" | null
  >(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleBackToLogin = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(auth)/login");
    }
  };

  const handleSignup = async () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 1 || trimmedName.length > 24) {
      setError("Please enter your name (1–24 characters).");
      setNotice(null);
      return;
    }

    if (!trimmedEmail || !password) {
      setError("Please enter your email and password.");
      setNotice(null);
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            display_name: trimmedName,
            avatar: selectedAvatar,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        await updateProfile({
          displayName: trimmedName,
          avatar: selectedAvatar,
        }).catch(() => {
          // Non-fatal if profile row is populated asynchronously by DB trigger
        });
      } else {
        setNotice("Check your email to confirm");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong. Try again.",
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
            <RadialGradient id="signupVioletGlow" cx="22%" cy="8%" r="65%">
              <Stop offset="0%" stopColor={colors.primaryGlow} stopOpacity="0.32" />
              <Stop offset="55%" stopColor={colors.primary} stopOpacity="0.12" />
              <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="signupPinkGlow" cx="84%" cy="16%" r="55%">
              <Stop offset="0%" stopColor={colors.pink} stopOpacity="0.22" />
              <Stop offset="60%" stopColor={colors.primary} stopOpacity="0.06" />
              <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#signupVioletGlow)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#signupPinkGlow)" />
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
          {/* Back navigation */}
          <Pressable
            onPress={handleBackToLogin}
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

          {/* Dark-purple glass form surface */}
          <View style={styles.card}>
            <View style={styles.headingBlock}>
              <Text style={styles.title}>Create Your Account</Text>
              <Text style={styles.subtitle}>
                We&apos;ll keep your memories organized and ready.
              </Text>
            </View>

            <View style={styles.form}>
              <View
                style={[
                  styles.inputWrapper,
                  focusedField === "name" && styles.inputWrapperFocused,
                ]}
              >
                <TextInput
                  style={styles.input}
                  placeholder="Enter full name"
                  placeholderTextColor={colors.textDim}
                  value={name}
                  onChangeText={(text) => {
                    setName(text);
                    if (error) setError(null);
                  }}
                  onFocus={() => setFocusedField("name")}
                  onBlur={() => setFocusedField(null)}
                  autoCapitalize="words"
                  autoComplete="name"
                  textContentType="name"
                  maxLength={24}
                  returnKeyType="next"
                  editable={!loading}
                />
              </View>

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
                  editable={!loading}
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
                  placeholder="Enter password"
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
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSignup()}
                  editable={!loading}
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

              {/* Avatar selection reusing Edit Profile bases */}
              <View style={styles.avatarSection}>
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
                          if (error) setError(null);
                        }}
                        disabled={loading}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`Select ${item.label} character`}
                        style={[styles.tile, active && styles.tileActive]}
                      >
                        {item.emoji ? (
                          <Text style={styles.tileEmoji}>{item.emoji}</Text>
                        ) : (
                          <Avatar
                            base="orb"
                            features={[]}
                            size={36}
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
              </View>

              {error ? (
                <Text style={styles.errorText} accessibilityRole="alert">
                  {error}
                </Text>
              ) : null}

              {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}

              <Pressable
                onPress={() => void handleSignup()}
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
                    <Text style={styles.buttonText}>Create Account</Text>
                  )}
                </LinearGradient>
              </Pressable>
            </View>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Pressable
              onPress={handleBackToLogin}
              disabled={loading}
              hitSlop={8}
              style={({ pressed }) => [pressed && styles.linkPressed]}
            >
              <Text style={styles.footerLink}>Log in</Text>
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
    gap: 16,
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
    backgroundColor: "rgba(18, 16, 34, 0.84)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: radii.sheet,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 22,
    gap: 20,
  },
  headingBlock: {
    alignItems: "center",
    gap: 6,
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
    height: 50,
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
  avatarSection: {
    gap: 10,
    marginTop: 2,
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
    minHeight: 74,
    borderRadius: 16,
    backgroundColor: "rgba(27, 24, 48, 0.65)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 8,
  },
  tileActive: {
    borderColor: colors.primary,
    backgroundColor: "rgba(139, 92, 246, 0.2)",
  },
  tileEmoji: {
    fontSize: 32,
    lineHeight: 36,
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
