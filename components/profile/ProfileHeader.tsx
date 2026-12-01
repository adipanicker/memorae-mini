import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radii } from "../../constants/theme";
import { Avatar } from "../avatar/Avatar";

interface ProfileHeaderProps {
  avatar: string | null;
  unlockedFeatures: string[];
  level: number;
  levelName: string;
  displayName: string | null;
  email: string | null;
  onPressEdit: () => void;
}

export function ProfileHeader({
  avatar,
  unlockedFeatures,
  level,
  levelName,
  displayName,
  email,
  onPressEdit,
}: ProfileHeaderProps) {
  const trimmedName = displayName?.trim() ?? "";

  return (
    <View style={styles.container}>
      <View style={styles.avatarWrap}>
        <Avatar base={avatar} features={unlockedFeatures} size={170} />
        <Pressable
          onPress={onPressEdit}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
          style={({ pressed }) => [
            styles.editBadge,
            pressed && styles.editBadgePressed,
          ]}
        >
          <Ionicons name="pencil" size={14} color={colors.text} />
        </Pressable>
      </View>

      <LinearGradient
        colors={[colors.primary, colors.pink]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.levelPill}
      >
        <Text style={styles.levelPillText}>
          LV {level} · {levelName.toUpperCase()}
        </Text>
      </LinearGradient>

      <Pressable onPress={onPressEdit} hitSlop={6}>
        <Text style={[styles.nameText, !trimmedName && styles.namePlaceholder]}>
          {trimmedName || "Add your name"}
        </Text>
      </Pressable>

      {email ? <Text style={styles.emailText}>{email}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: 8,
  },
  avatarWrap: {
    width: 170,
    height: 170,
    alignItems: "center",
    justifyContent: "center",
  },
  editBadge: {
    position: "absolute",
    right: 22,
    bottom: 22,
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  editBadgePressed: {
    opacity: 0.8,
    transform: [{ scale: 0.95 }],
  },
  levelPill: {
    marginTop: 2,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  levelPillText: {
    fontFamily: fonts.bold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: colors.text,
  },
  nameText: {
    marginTop: 4,
    fontFamily: fonts.bold,
    fontSize: 28,
    letterSpacing: -0.4,
    color: colors.text,
    textAlign: "center",
  },
  namePlaceholder: {
    color: colors.textDim,
  },
  emailText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textDim,
  },
});
