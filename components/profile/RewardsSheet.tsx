import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FEATURE_ICONS } from "../../constants/avatar";
import { colors, fonts, radii } from "../../constants/theme";
import type { AvatarFeature } from "../../lib/api/avatar";
import { Avatar } from "../avatar/Avatar";

interface RewardsSheetProps {
  visible: boolean;
  avatar: string | null;
  level: number;
  xpToNext: number | null;
  features: AvatarFeature[];
  unlockedCodes: string[];
  nextFeature: AvatarFeature | null;
  onClose: () => void;
}

export function RewardsSheet({
  visible,
  avatar,
  level,
  xpToNext,
  features,
  unlockedCodes,
  nextFeature,
  onClose,
}: RewardsSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        <BlurView intensity={36} tint="dark" style={StyleSheet.absoluteFill}>
          <Pressable style={styles.backdrop} onPress={onClose} />
        </BlurView>

        <View
          style={[
            styles.sheet,
            {
              maxHeight: screenHeight - insets.top - 48,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
            },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.title}>Level rewards</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Close rewards"
              style={styles.closeButton}
            >
              <Ionicons name="close" size={18} color={colors.textDim} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            bounces={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.avatarPreview}>
              <Avatar base={avatar} features={unlockedCodes} size={120} />
            </View>

            <View style={styles.list}>
              {features.map((f) => {
                const isUnlocked = f.unlock_level <= level;
                const isNext = nextFeature?.code === f.code;

                return (
                  <View
                    key={f.code}
                    style={[
                      styles.row,
                      isNext && styles.rowNext,
                      !isUnlocked && !isNext && styles.rowLocked,
                    ]}
                  >
                    <View style={styles.emojiTile}>
                      <Text style={styles.emojiText}>
                        {FEATURE_ICONS[f.code] ?? "✨"}
                      </Text>
                    </View>

                    <View style={styles.rowBody}>
                      <View style={styles.rowTitleLine}>
                        <Text style={styles.rowLabel}>{f.label}</Text>
                        <View style={styles.lvChip}>
                          <Text style={styles.lvChipText}>
                            Lv {f.unlock_level}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.rowDesc}>{f.description}</Text>
                      {isNext ? (
                        <Text style={styles.awayText}>
                          {xpToNext ?? 0} XP away
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.statusIcon}>
                      {isUnlocked ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={colors.lime}
                        />
                      ) : (
                        <Ionicons
                          name="lock-closed"
                          size={17}
                          color={isNext ? colors.primaryGlow : colors.textDim}
                        />
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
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
    paddingBottom: 8,
  },
  avatarPreview: {
    alignItems: "center",
  },
  list: {
    gap: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: "rgba(27, 24, 48, 0.72)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowNext: {
    borderColor: colors.primaryGlow,
    backgroundColor: "rgba(139, 92, 246, 0.16)",
  },
  rowLocked: {
    opacity: 0.45,
  },
  emojiTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  emojiText: {
    fontSize: 20,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowTitleLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rowLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.text,
  },
  lvChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  lvChipText: {
    fontFamily: fonts.medium,
    fontSize: 10,
    color: colors.textDim,
  },
  rowDesc: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textDim,
  },
  awayText: {
    marginTop: 2,
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.primaryGlow,
  },
  statusIcon: {
    width: 24,
    alignItems: "center",
  },
});
