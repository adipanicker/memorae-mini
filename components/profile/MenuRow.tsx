import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../../constants/theme";

type IoniconName = keyof typeof Ionicons.glyphMap;

interface MenuRowProps {
  icon: IoniconName;
  iconColor: string;
  tileBg: string;
  label: string;
  rightText?: string;
  showChevron?: boolean;
  danger?: boolean;
  onPress: () => void;
}

export function MenuRow({
  icon,
  iconColor,
  tileBg,
  label,
  rightText,
  showChevron = true,
  danger = false,
  onPress,
}: MenuRowProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={[styles.tile, { backgroundColor: tileBg }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>

      <Text style={[styles.label, danger && styles.dangerLabel]}>{label}</Text>

      <View style={styles.rightWrap}>
        {rightText ? <Text style={styles.rightText}>{rightText}</Text> : null}
        {showChevron ? (
          <Ionicons name="chevron-forward" size={16} color={colors.textDim} />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  rowPressed: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  tile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.text,
  },
  dangerLabel: {
    color: "#FB7185",
  },
  rightWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  rightText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textDim,
  },
});
