import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../../../constants/theme";

export default function MemoriesScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Memories</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 24,
    color: colors.text,
  },
});

