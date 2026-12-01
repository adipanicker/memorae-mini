import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { Tabs } from "expo-router";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
} from "react";
import {
  Keyboard,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { TabBarProvider, useTabBar } from "../../../components/TabBarContext";
import { colors, fonts, radii } from "../../../constants/theme";

type TabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

type IoniconName = keyof typeof Ionicons.glyphMap;

const TAB_ICONS: Record<string, { active: IoniconName; inactive: IoniconName }> = {
  index: { active: "mic", inactive: "mic-outline" },
  ask: { active: "chatbubble-ellipses", inactive: "chatbubble-ellipses-outline" },
  memories: { active: "book", inactive: "book-outline" },
  profile: { active: "person", inactive: "person-outline" },
};

const INITIAL_COLLAPSE_DELAY_MS = 1200;
const AUTO_COLLAPSE_DELAY_MS = 4000;

function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: TabBarProps) {
  const { progress, expanded, expand, collapse } = useTabBar();
  const currentRouteName = state.routes[state.index]?.name ?? "index";
  const isHome = currentRouteName === "index";

  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [barHeight, setBarHeight] = useState(64);

  const keyboardHiddenSV = useSharedValue(1);

  const handleExpandFromHandle = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    expand(!isHome && !keyboardVisible ? AUTO_COLLAPSE_DELAY_MS : undefined);
  }, [expand, isHome, keyboardVisible]);

  const resetAutoCollapseTimer = useCallback(() => {
    if (!isHome && !keyboardVisible && expanded) {
      expand(AUTO_COLLAPSE_DELAY_MS);
    }
  }, [expand, expanded, isHome, keyboardVisible]);

  const handlePanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_evt, gs) =>
          Math.abs(gs.dy) > 4 || Math.abs(gs.dx) > 4,
        onPanResponderRelease: (_evt, gs) => {
          const isTap = Math.abs(gs.dx) < 10 && Math.abs(gs.dy) < 10;
          const isSwipeUp = gs.dy < -16 || gs.vy < -0.25;
          if (isTap || isSwipeUp) {
            handleExpandFromHandle();
          }
        },
      }),
    [handleExpandFromHandle],
  );

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, () => {
      setKeyboardVisible(true);
      collapse();
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardVisible(false);
      if (isHome) {
        expand();
      }
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [collapse, expand, isHome]);

  useEffect(() => {
    keyboardHiddenSV.value = withTiming(keyboardVisible ? 0 : 1, {
      duration: 180,
      easing: Easing.out(Easing.cubic),
    });
  }, [keyboardVisible, keyboardHiddenSV]);

  useEffect(() => {
    if (keyboardVisible) return;
    if (isHome) {
      const id = setTimeout(() => expand(), 0);
      return () => clearTimeout(id);
    }
    const id = setTimeout(() => collapse(), INITIAL_COLLAPSE_DELAY_MS);
    return () => clearTimeout(id);
  }, [currentRouteName, isHome, keyboardVisible, expand, collapse]);

  const slideDistance = barHeight + insets.bottom + 24;

  const barAnimatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * slideDistance }],
  }));

  const handleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: (1 - progress.value) * keyboardHiddenSV.value,
  }));

  const isBarInteractive = !keyboardVisible && (isHome || expanded);
  const isHandleInteractive = !isHome && !expanded && !keyboardVisible;

  return (
    <View pointerEvents="box-none" style={styles.overlayRoot}>
      {/* Slim handle pill when collapsed */}
      <Animated.View
        pointerEvents={isHandleInteractive ? "auto" : "none"}
        style={[
          styles.handleTouchArea,
          { bottom: insets.bottom + 14 },
          handleAnimatedStyle,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Show navigation"
        {...handlePanResponder.panHandlers}
      >
        <View style={styles.handlePill} />
      </Animated.View>

      {/* Floating translucent tab bar */}
      <Animated.View
        pointerEvents={isBarInteractive ? "box-none" : "none"}
        onTouchStart={resetAutoCollapseTimer}
        style={[
          styles.wrapper,
          { paddingBottom: Math.max(insets.bottom, 12) + 6 },
          barAnimatedStyle,
        ]}
      >
        <BlurView
          intensity={48}
          tint="dark"
          pointerEvents={isBarInteractive ? "auto" : "none"}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (h > 0 && h !== barHeight) {
              setBarHeight(h);
            }
          }}
          style={styles.blurPill}
        >
          <View style={styles.row}>
            {state.routes.map((route, index) => {
              const { options } = descriptors[route.key];
              const label =
                typeof options.tabBarLabel === "string"
                  ? options.tabBarLabel
                  : options.title ?? route.name;

              const isFocused = state.index === index;
              const iconSet = TAB_ICONS[route.name] ?? {
                active: "ellipse",
                inactive: "ellipse-outline",
              };

              const onPress = () => {
                if (route.name === "index") {
                  expand();
                } else if (!keyboardVisible) {
                  expand(
                    isFocused
                      ? AUTO_COLLAPSE_DELAY_MS
                      : INITIAL_COLLAPSE_DELAY_MS,
                  );
                }

                const event = emitter.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });

                if (!isFocused && !event.defaultPrevented) {
                  navigateToTab(route.key);
                }
              };

              const onLongPress = () => {
                resetAutoCollapseTimer();
                emitter.emit({
                  type: "tabLongPress",
                  target: route.key,
                });
              };

              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                  accessibilityLabel={options.tabBarAccessibilityLabel}
                  onPress={onPress}
                  onLongPress={onLongPress}
                  style={({ pressed }) => [
                    styles.tabItem,
                    isFocused && styles.tabItemActive,
                    pressed && styles.tabItemPressed,
                  ]}
                >
                  <Ionicons
                    name={isFocused ? iconSet.active : iconSet.inactive}
                    size={21}
                    color={isFocused ? colors.primaryGlow : colors.textDim}
                    style={isFocused ? styles.activeIconGlow : undefined}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.label,
                      isFocused ? styles.labelActive : styles.labelInactive,
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </BlurView>
      </Animated.View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <TabBarProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.bg },
        }}
        tabBar={(props) => <FloatingTabBar {...props} />}
      >
        <Tabs.Screen name="index" options={{ title: "Memorae" }} />
        <Tabs.Screen name="ask" options={{ title: "Ask" }} />
        <Tabs.Screen name="memories" options={{ title: "Memories" }} />
        <Tabs.Screen name="profile" options={{ title: "Profile" }} />
      </Tabs>
    </TabBarProvider>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
  },
  handleTouchArea: {
    position: "absolute",
    alignSelf: "center",
    width: 160,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  handlePill: {
    width: 44,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: "rgba(192, 132, 252, 0.48)",
    shadowColor: colors.primaryGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 6,
    elevation: 4,
  },
  wrapper: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 0,
    alignItems: "center",
  },
  blurPill: {
    width: "100%",
    maxWidth: 400,
    borderRadius: radii.pill,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(18, 16, 34, 0.62)",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: radii.pill,
    gap: 3,
  },
  tabItemActive: {
    backgroundColor: "rgba(139, 92, 246, 0.14)",
  },
  tabItemPressed: {
    opacity: 0.75,
  },
  activeIconGlow: {
    textShadowColor: colors.primaryGlow,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  label: {
    fontSize: 11,
    letterSpacing: 0.2,
  },
  labelActive: {
    fontFamily: fonts.semiBold,
    color: colors.primaryGlow,
  },
  labelInactive: {
    fontFamily: fonts.medium,
    color: colors.textDim,
  },
});
