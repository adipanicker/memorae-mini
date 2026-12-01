import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Easing,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface TabBarContextValue {
  progress: SharedValue<number>;
  collapsedInset: number;
  expandedInset: number;
  expanded: boolean;
  expand: (autoCollapseMs?: number) => void;
  collapse: () => void;
}

const TabBarContext = createContext<TabBarContextValue | null>(null);

export function TabBarProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(1);
  const [expanded, setExpanded] = useState(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const collapse = useCallback(() => {
    clearTimer();
    setExpanded(false);
  }, [clearTimer]);

  const expand = useCallback(
    (autoCollapseMs?: number) => {
      clearTimer();
      setExpanded(true);
      if (typeof autoCollapseMs === "number" && autoCollapseMs > 0) {
        timerRef.current = setTimeout(() => {
          setExpanded(false);
        }, autoCollapseMs);
      }
    },
    [clearTimer],
  );

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  useEffect(() => {
    if (expanded) {
      progress.value = withSpring(1, {
        damping: 20,
        stiffness: 220,
        mass: 0.8,
      });
    } else {
      progress.value = withTiming(0, {
        duration: 220,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [expanded, progress]);

  const collapsedInset = insets.bottom + 36;
  const expandedInset = Math.max(insets.bottom, 12) + 76;

  const value = useMemo(
    () => ({
      progress,
      collapsedInset,
      expandedInset,
      expanded,
      expand,
      collapse,
    }),
    [progress, collapsedInset, expandedInset, expanded, expand, collapse],
  );

  return (
    <TabBarContext.Provider value={value}>{children}</TabBarContext.Provider>
  );
}

export function useTabBar(): TabBarContextValue {
  const ctx = useContext(TabBarContext);
  if (!ctx) {
    throw new Error("useTabBar must be used inside TabBarProvider");
  }
  return ctx;
}
