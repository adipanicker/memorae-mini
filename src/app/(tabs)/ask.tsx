import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, type ComponentRef } from "react";
import {
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { AuraBackground } from "../../../components/AuraBackground";
import { ChatBubble, TypingIndicator } from "../../../components/ChatBubble";
import { ChatInput } from "../../../components/ChatInput";
import { useTabBar } from "../../../components/TabBarContext";
import { colors, fonts, radii } from "../../../constants/theme";
import { useAskChat, type AskMessage } from "../../../hooks/useAskChat";
import { useKeyboardLift } from "../../../hooks/useKeyboardLift";

const STARTER_PROMPTS = [
  "What did I do this week?",
  "How have I been feeling lately?",
  "When is my next reminder?",
];

const SCROLL_THROTTLE_MS = 120;

function EmptyOrb() {
  return (
    <Svg width={92} height={92} viewBox="0 0 92 92">
      <Defs>
        <RadialGradient id="askEmptyGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="40%" stopColor={colors.primary} stopOpacity="0.28" />
          <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="askEmptyCore" cx="35%" cy="30%" r="65%">
          <Stop offset="0%" stopColor={colors.pink} stopOpacity="0.92" />
          <Stop offset="55%" stopColor={colors.primary} stopOpacity="0.9" />
          <Stop offset="100%" stopColor={colors.blue} stopOpacity="0.88" />
        </RadialGradient>
      </Defs>
      <Circle cx={46} cy={46} r={46} fill="url(#askEmptyGlow)" />
      <Circle cx={46} cy={46} r={34} fill="url(#askEmptyCore)" />
    </Svg>
  );
}

export default function AskScreen() {
  const insets = useSafeAreaInsets();
  const { messages, isSending, send, retry, reset } = useAskChat();
  const { keyboardLift } = useKeyboardLift();
  const { progress, collapsedInset, expandedInset } = useTabBar();

  const listRef = useRef<ComponentRef<typeof FlatList<AskMessage>>>(null);
  const userScrolledUpRef = useRef(false);
  const lastScrollAtRef = useRef(0);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentHeightRef = useRef(0);
  const viewportHeightRef = useRef(0);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const scrollToBottom = useCallback((animated = true) => {
    if (userScrolledUpRef.current) return;
    if (contentHeightRef.current <= viewportHeightRef.current) return;

    const now = Date.now();
    const elapsed = now - lastScrollAtRef.current;

    if (elapsed >= SCROLL_THROTTLE_MS) {
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
      lastScrollAtRef.current = now;
      listRef.current?.scrollToEnd({ animated });
      return;
    }

    if (!scrollTimerRef.current) {
      scrollTimerRef.current = setTimeout(() => {
        scrollTimerRef.current = null;
        if (userScrolledUpRef.current) return;
        if (contentHeightRef.current <= viewportHeightRef.current) return;
        lastScrollAtRef.current = Date.now();
        listRef.current?.scrollToEnd({ animated });
      }, SCROLL_THROTTLE_MS - elapsed);
    }
  }, []);

  const bottomSpacerStyle = useAnimatedStyle(() => {
    const height =
      keyboardLift.value > 0
        ? keyboardLift.value + 8
        : interpolate(
          progress.value,
          [0, 1],
          [collapsedInset, expandedInset],
        );
    return { height };
  });

  const handleSend = useCallback(
    (text: string) => {
      userScrolledUpRef.current = false;
      void send(text);
    },
    [send],
  );

  const handleRetry = useCallback(
    (id: string) => {
      userScrolledUpRef.current = false;
      void retry(id);
    },
    [retry],
  );

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } =
        event.nativeEvent;
      contentHeightRef.current = contentSize.height;
      viewportHeightRef.current = layoutMeasurement.height;
      const distanceFromBottom =
        contentSize.height - (contentOffset.y + layoutMeasurement.height);
      if (distanceFromBottom > 48) {
        userScrolledUpRef.current = true;
      } else if (distanceFromBottom <= 24) {
        userScrolledUpRef.current = false;
      }
    },
    [],
  );

  const handleListLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextHeight = event.nativeEvent.layout.height;
      const prevHeight = viewportHeightRef.current;
      viewportHeightRef.current = nextHeight;
      if (nextHeight < prevHeight) {
        scrollToBottom(true);
      }
    },
    [scrollToBottom],
  );

  const handleContentSizeChange = useCallback(
    (_width: number, height: number) => {
      contentHeightRef.current = height;
      scrollToBottom(true);
    },
    [scrollToBottom],
  );

  const isEmpty = messages.length === 0 && !isSending;
  const latestMessageId = messages[messages.length - 1]?.id;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <AuraBackground />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Ask</Text>
        <Pressable
          onPress={reset}
          disabled={messages.length === 0}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="New chat"
          style={({ pressed }) => [
            styles.newChatButton,
            messages.length === 0 && styles.newChatDisabled,
            pressed && messages.length > 0 && styles.newChatPressed,
          ]}
        >
          <Ionicons name="create-outline" size={20} color={colors.text} />
        </Pressable>
      </View>

      {/* Content area (shrinks when keyboard opens) */}
      <View style={styles.contentArea}>
        {isEmpty ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.emptyScrollContent}
          >
            <Pressable
              onPress={Keyboard.dismiss}
              style={styles.emptyInner}
            >
              <EmptyOrb />
              <Text style={styles.emptyTitle}>Ask about your memories</Text>
              <View style={styles.startersWrap}>
                {STARTER_PROMPTS.map((prompt) => (
                  <Pressable
                    key={prompt}
                    onPress={() => handleSend(prompt)}
                    style={({ pressed }) => [
                      styles.starterChip,
                      pressed && styles.starterChipPressed,
                    ]}
                  >
                    <Text style={styles.starterChipText}>{prompt}</Text>
                  </Pressable>
                ))}
              </View>
            </Pressable>
          </ScrollView>
        ) : (
          <FlatList
            ref={listRef}
            inverted={false}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <ChatBubble
                message={item}
                animate={item.id === latestMessageId && !item.error}
                onRetry={handleRetry}
              />
            )}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            onLayout={handleListLayout}
            onScroll={handleScroll}
            scrollEventThrottle={100}
            onScrollBeginDrag={Keyboard.dismiss}
            onContentSizeChange={handleContentSizeChange}
            ListFooterComponent={
              isSending ? (
                <View style={styles.typingWrap}>
                  <TypingIndicator />
                </View>
              ) : undefined
            }
          />
        )}
      </View>

      {/* In-flow input container */}
      <View style={styles.inputContainer}>
        <ChatInput disabled={isSending} onSend={handleSend} />
      </View>

      {/* Animated bottom spacer (keyboard lift or tab bar inset) */}
      <Animated.View style={bottomSpacerStyle} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  headerTitle: {
    fontFamily: fonts.bold,
    fontSize: 24,
    letterSpacing: -0.3,
    color: colors.text,
  },
  newChatButton: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  newChatDisabled: {
    opacity: 0.35,
  },
  newChatPressed: {
    opacity: 0.75,
  },
  contentArea: {
    flex: 1,
  },
  emptyScrollContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  emptyInner: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingVertical: 16,
    gap: 16,
  },
  emptyTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 18,
    color: colors.text,
    textAlign: "center",
  },
  startersWrap: {
    marginTop: 6,
    gap: 10,
    alignItems: "center",
    width: "100%",
  },
  starterChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: "rgba(18, 16, 34, 0.85)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  starterChipPressed: {
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    borderColor: colors.primaryGlow,
  },
  starterChipText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textDim,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 14,
  },
  typingWrap: {
    paddingTop: 2,
  },
  inputContainer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    paddingTop: 8,
  },
});
