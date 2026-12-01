import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { colors, fonts, radii } from "../constants/theme";

interface ChatInputProps {
  disabled: boolean;
  onSend: (text: string) => void;
}

export function ChatInput({ disabled, onSend }: ChatInputProps) {
  const [text, setText] = useState("");
  const canSend = text.trim().length > 0 && !disabled;

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    setText("");
    onSend(trimmed);
  };

  return (
    <View style={styles.pill}>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder="Ask anything about your memories"
        placeholderTextColor={colors.textDim}
        multiline
        maxLength={1000}
        textAlignVertical="center"
      />

      <Pressable
        onPress={handleSend}
        disabled={!canSend}
        accessibilityRole="button"
        accessibilityLabel="Send message"
        style={({ pressed }) => [
          styles.sendPressable,
          !canSend && styles.sendDisabled,
          pressed && canSend && styles.sendPressed,
        ]}
      >
        <LinearGradient
          colors={[colors.primary, colors.pink]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.sendGradient}
        >
          <Ionicons name="arrow-up" size={18} color={colors.text} />
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    backgroundColor: "rgba(18, 16, 34, 0.92)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 26,
    paddingLeft: 18,
    paddingRight: 7,
    paddingVertical: 7,
  },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text,
    maxHeight: 96,
    minHeight: 36,
    paddingTop: 7,
    paddingBottom: 7,
    paddingHorizontal: 0,
  },
  sendPressable: {
    borderRadius: radii.pill,
    overflow: "hidden",
  },
  sendDisabled: {
    opacity: 0.38,
  },
  sendPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  sendGradient: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
