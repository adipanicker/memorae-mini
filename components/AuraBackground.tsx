import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { colors } from "../constants/theme";

export function AuraBackground() {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.root]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="auraTopLeft" cx="12%" cy="14%" r="58%">
            <Stop offset="0%" stopColor={colors.primary} stopOpacity="0.18" />
            <Stop offset="55%" stopColor={colors.primary} stopOpacity="0.06" />
            <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="auraBottomRight" cx="88%" cy="82%" r="56%">
            <Stop offset="0%" stopColor={colors.pink} stopOpacity="0.1" />
            <Stop offset="50%" stopColor={colors.blue} stopOpacity="0.06" />
            <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="auraVignette" cx="50%" cy="50%" r="72%">
            <Stop offset="55%" stopColor={colors.bg} stopOpacity="0" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0.38" />
          </RadialGradient>
        </Defs>

        <Rect x="0" y="0" width="100%" height="100%" fill={colors.bg} />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#auraTopLeft)" />
        <Rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="url(#auraBottomRight)"
        />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#auraVignette)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.bg,
  },
});
