import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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

function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: TabBarProps) {
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, 12) + 6 },
      ]}
    >
      <BlurView intensity={48} tint="dark" style={styles.blurPill}>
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
    </View>
  );
}

export default function TabsLayout() {
  return (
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
  );
}

const styles = StyleSheet.create({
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
