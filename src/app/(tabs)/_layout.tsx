import { Ionicons } from "@expo/vector-icons";
import {
  TopTabs,
  type MaterialTopTabBarProps,
} from "expo-router/js-top-tabs";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useMemo, useState } from "react";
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
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  SwipeLockProvider,
  useSwipeLock,
} from "../../../components/SwipeLockContext";
import { TabBarProvider, useTabBar } from "../../../components/TabBarContext";
import { colors, fonts, radii } from "../../../constants/theme";

export const MaterialTopTabs = TopTabs;

type IoniconName = keyof typeof Ionicons.glyphMap;

const TAB_ICONS: Record<string, { active: IoniconName; inactive: IoniconName }> = {
  index: { active: "mic", inactive: "mic-outline" },
  ask: { active: "chatbubble-ellipses", inactive: "chatbubble-ellipses-outline" },
  memories: { active: "book", inactive: "book-outline" },
  profile: { active: "person", inactive: "person-outline" },
};

const INITIAL_COLLAPSE_DELAY_MS = 1200;
const AUTO_COLLAPSE_DELAY_MS = 4000;

function PageDot({ active }: { active: boolean }) {
  const width = useSharedValue(active ? 18 : 6);
  const opacity = useSharedValue(active ? 1 : 0.35);

  useEffect(() => {
    width.value = withSpring(active ? 18 : 6, {
      damping: 18,
      stiffness: 260,
      mass: 0.7,
    });
    opacity.value = withSpring(active ? 1 : 0.35, {
      damping: 18,
      stiffness: 260,
      mass: 0.7,
    });
  }, [active, width, opacity]);

  const dotStyle = useAnimatedStyle(() => ({
    width: width.value,
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.pageDot,
        active ? styles.pageDotActive : styles.pageDotInactive,
        dotStyle,
      ]}
    />
  );
}

function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: MaterialTopTabBarProps) {
  const { progress, expanded, expand, collapse } = useTabBar();
  const { acquire, release } = useSwipeLock();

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
      acquire("keyboard");
      collapse();
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardVisible(false);
      release("keyboard");
      if (isHome) {
        expand();
      }
    });

    return () => {
      showSub.remove();
      hideSub.remove();
      release("keyboard");
    };
  }, [acquire, collapse, expand, isHome, release]);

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
      {/* Collapsed page-indicator dots */}
      <Animated.View
        pointerEvents={isHandleInteractive ? "auto" : "none"}
        style={[
          styles.handleTouchArea,
          { bottom: insets.bottom + 14 },
          handleAnimatedStyle,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Show navigation, page ${state.index + 1} of ${state.routes.length}`}
        {...handlePanResponder.panHandlers}
      >
        <View style={styles.dotsRow}>
          {state.routes.map((route, idx) => (
            <PageDot key={route.key} active={state.index === idx} />
          ))}
        </View>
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

function TabsNavigator() {
  const { locked } = useSwipeLock();

  return (
    <MaterialTopTabs
      tabBarPosition="bottom"
      screenOptions={{
        lazy: true,
        lazyPreloadDistance: 1,
        lazyPlaceholder: () => <View style={styles.lazyPlaceholder} />,
        sceneStyle: { backgroundColor: colors.bg },
        swipeEnabled: !locked,
        animationEnabled: true,
      }}
      tabBar={(props: MaterialTopTabBarProps) => <FloatingTabBar {...props} />}
    >
      <MaterialTopTabs.Screen name="index" options={{ title: "Memorae" }} />
      <MaterialTopTabs.Screen name="ask" options={{ title: "Ask" }} />
      <MaterialTopTabs.Screen name="memories" options={{ title: "Memories" }} />
      <MaterialTopTabs.Screen name="profile" options={{ title: "Profile" }} />
    </MaterialTopTabs>
  );
}

export default function TabsLayout() {
  return (
    <SwipeLockProvider>
      <TabBarProvider>
        <TabsNavigator />
      </TabBarProvider>
    </SwipeLockProvider>
  );
}

const styles = StyleSheet.create({
  lazyPlaceholder: {
    flex: 1,
    backgroundColor: colors.bg,
  },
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
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  pageDot: {
    height: 6,
    borderRadius: radii.pill,
  },
  pageDotActive: {
    backgroundColor: colors.primaryGlow,
    shadowColor: colors.primaryGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 6,
    elevation: 4,
  },
  pageDotInactive: {
    backgroundColor: "#FFFFFF",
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
