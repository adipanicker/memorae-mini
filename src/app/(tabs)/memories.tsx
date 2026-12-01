import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { AuraBackground } from "../../../components/AuraBackground";
import { DayCard, type DayGroup } from "../../../components/memories/DayCard";
import { LevelCard } from "../../../components/memories/LevelCard";
import { MonthSwitcher } from "../../../components/memories/MonthSwitcher";
import { TypeFilterChips } from "../../../components/memories/TypeFilterChips";
import { useTabBar } from "../../../components/TabBarContext";
import { colors, fonts, radii } from "../../../constants/theme";
import { useMemoriesMonth } from "../../../hooks/useMemoriesMonth";
import { fetchMemoryTypes, type MemoryType } from "../../../lib/api/memories";
import type { MemoryListItem } from "../../../lib/api/memoriesList";

const MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTHS_UPPER = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

const WEEKDAYS_FULL = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function toLocalDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function groupByLocalDay(items: MemoryListItem[]): DayGroup[] {
  const now = new Date();
  const todayKey = toLocalDayKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toLocalDayKey(yesterday);

  const groupsMap = new Map<string, DayGroup>();

  for (const item of items) {
    const d = new Date(item.created_at);
    if (Number.isNaN(d.getTime())) continue;
    const key = toLocalDayKey(d);

    let existing = groupsMap.get(key);
    if (!existing) {
      const weekdayLabel =
        key === todayKey
          ? "Today"
          : key === yesterdayKey
            ? "Yesterday"
            : WEEKDAYS_FULL[d.getDay()];
      const dateLabel = `${String(d.getDate()).padStart(2, "0")} ${MONTHS_UPPER[d.getMonth()]}`;

      existing = {
        dayKey: key,
        weekdayLabel,
        dateLabel,
        items: [],
      };
      groupsMap.set(key, existing);
    }
    existing.items.push(item);
  }

  return Array.from(groupsMap.values());
}

function SmallEmptyOrb() {
  return (
    <Svg width={84} height={84} viewBox="0 0 84 84">
      <Defs>
        <RadialGradient id="memEmptyGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="40%" stopColor={colors.primary} stopOpacity="0.28" />
          <Stop offset="100%" stopColor={colors.bg} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="memEmptyCore" cx="35%" cy="30%" r="65%">
          <Stop offset="0%" stopColor={colors.pink} stopOpacity="0.92" />
          <Stop offset="55%" stopColor={colors.primary} stopOpacity="0.9" />
          <Stop offset="100%" stopColor={colors.blue} stopOpacity="0.88" />
        </RadialGradient>
      </Defs>
      <Circle cx={42} cy={42} r={42} fill="url(#memEmptyGlow)" />
      <Circle cx={42} cy={42} r={30} fill="url(#memEmptyCore)" />
    </Svg>
  );
}

function SkeletonDayCards() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2].map((idx) => (
        <View key={idx} style={styles.skeletonCard}>
          <View style={styles.skeletonHeader}>
            <View style={styles.skeletonWeekday} />
            <View style={styles.skeletonBigDate} />
          </View>
          <View style={styles.skeletonItem} />
          {idx === 0 ? <View style={styles.skeletonItemShort} /> : null}
        </View>
      ))}
    </View>
  );
}

export default function MemoriesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { expandedInset } = useTabBar();

  const {
    year,
    month,
    filter,
    data,
    loading,
    refreshing,
    error,
    refresh,
    setMonthYear,
    selectType,
    selectRemember,
    clearFilter,
  } = useMemoriesMonth();

  const [memoryTypes, setMemoryTypes] = useState<MemoryType[]>([]);

  useEffect(() => {
    let mounted = true;
    fetchMemoryTypes()
      .then((types) => {
        if (mounted) setMemoryTypes(types);
      })
      .catch(() => {
        // Non-fatal: chips still show All + Remember
      });
    return () => {
      mounted = false;
    };
  }, []);

  const typeLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of memoryTypes) {
      map[t.code] = t.label;
    }
    return map;
  }, [memoryTypes]);

  const dayGroups = useMemo(() => groupByLocalDay(data), [data]);

  const monthName = MONTHS_FULL[month];
  const hasFilter = filter.typeCode !== null || filter.onlyRemember;
  const activeFilterLabel = filter.onlyRemember
    ? "Remember"
    : filter.typeCode
      ? (typeLabels[filter.typeCode] ?? filter.typeCode)
      : "";

  const totalCountLabel =
    data.length === 1 ? "1 memory" : `${data.length} memories`;

  const renderDayCard = useCallback(
    ({ item }: { item: DayGroup }) => (
      <DayCard group={item} typeLabels={typeLabels} />
    ),
    [typeLabels],
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <AuraBackground />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Memories</Text>
        {!loading || data.length > 0 ? (
          <Text style={styles.headerCount}>{totalCountLabel}</Text>
        ) : null}
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        <LevelCard />
        <MonthSwitcher year={year} month={month} onChange={setMonthYear} />
        <TypeFilterChips
          memoryTypes={memoryTypes}
          selectedTypeCode={filter.typeCode}
          onlyRemember={filter.onlyRemember}
          onSelectAll={clearFilter}
          onSelectType={(code) => selectType(code)}
          onToggleRemember={selectRemember}
        />
      </View>

      {/* Content */}
      {loading && data.length === 0 ? (
        <SkeletonDayCards />
      ) : error ? (
        <View style={styles.statePad}>
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable
              onPress={() => void refresh(false)}
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        </View>
      ) : dayGroups.length === 0 ? (
        <View
          style={[
            styles.emptyCenter,
            { paddingBottom: expandedInset + 16 },
          ]}
        >
          {hasFilter ? (
            <>
              <Text style={styles.emptyTitle}>
                No {activeFilterLabel} memories in {monthName}
              </Text>
              <Pressable onPress={clearFilter} hitSlop={10}>
                <Text style={styles.clearFilterText}>Clear filter</Text>
              </Pressable>
            </>
          ) : (
            <>
              <SmallEmptyOrb />
              <Text style={styles.emptyTitle}>
                Nothing logged in {monthName} yet
              </Text>
              <Pressable
                onPress={() => router.navigate("/(tabs)")}
                style={({ pressed }) => [
                  styles.logButtonPressable,
                  pressed && styles.pressed,
                ]}
              >
                <LinearGradient
                  colors={[colors.primary, colors.pink]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.logButtonGradient}
                >
                  <Text style={styles.logButtonText}>Log one</Text>
                </LinearGradient>
              </Pressable>
            </>
          )}
        </View>
      ) : (
        <FlatList
          data={dayGroups}
          keyExtractor={(item) => item.dayKey}
          renderItem={renderDayCard}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: expandedInset + 16 },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refresh(true)}
              tintColor={colors.primaryGlow}
              colors={[colors.primaryGlow]}
            />
          }
        />
      )}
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
    alignItems: "baseline",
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
  headerCount: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textDim,
  },
  controls: {
    paddingHorizontal: 20,
    gap: 12,
    paddingBottom: 12,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 14,
  },
  skeletonList: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 14,
  },
  skeletonCard: {
    backgroundColor: "rgba(18, 16, 34, 0.72)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 16,
    gap: 12,
  },
  skeletonHeader: {
    gap: 6,
  },
  skeletonWeekday: {
    width: 68,
    height: 12,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
  },
  skeletonBigDate: {
    width: 140,
    height: 40,
    borderRadius: 10,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
  },
  skeletonItem: {
    height: 74,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  skeletonItemShort: {
    height: 58,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  statePad: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  errorCard: {
    backgroundColor: "rgba(18, 16, 34, 0.85)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 18,
    gap: 12,
    alignItems: "flex-start",
  },
  errorText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.pink,
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: "rgba(139, 92, 246, 0.22)",
    borderWidth: 1,
    borderColor: colors.primaryGlow,
  },
  retryText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.primaryGlow,
  },
  emptyCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 14,
  },
  emptyTitle: {
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.textDim,
    textAlign: "center",
  },
  clearFilterText: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.primaryGlow,
  },
  logButtonPressable: {
    borderRadius: radii.pill,
    overflow: "hidden",
    marginTop: 4,
  },
  logButtonGradient: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: radii.pill,
  },
  logButtonText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.text,
  },
  pressed: {
    opacity: 0.85,
  },
});
