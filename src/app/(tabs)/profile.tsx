import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuraBackground } from "../../../components/AuraBackground";
import { EditProfileSheet } from "../../../components/profile/EditProfileSheet";
import { LogoutConfirmModal } from "../../../components/profile/LogoutConfirmModal";
import { MenuRow } from "../../../components/profile/MenuRow";
import { ProfileHeader } from "../../../components/profile/ProfileHeader";
import { RewardsSheet } from "../../../components/profile/RewardsSheet";
import { XpCard } from "../../../components/profile/XpCard";
import { useTabBar } from "../../../components/TabBarContext";
import { Toast } from "../../../components/Toast";
import { colors, fonts, radii } from "../../../constants/theme";
import { useProfileStats } from "../../../hooks/useProfileStats";
import {
  fetchAvatarFeatures,
  getCurrentUserEmail,
  type AvatarFeature,
} from "../../../lib/api/avatar";
import { supabase } from "../../../lib/supabase";

function ProfileSkeleton() {
  return (
    <View style={styles.skeletonWrap}>
      <View style={styles.skeletonAvatar} />
      <View style={styles.skeletonPill} />
      <View style={styles.skeletonName} />
      <View style={styles.skeletonCard} />
      <View style={styles.skeletonMenu} />
    </View>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { expandedInset } = useTabBar();
  const { stats, loading: statsLoading, refresh } = useProfileStats();

  const [features, setFeatures] = useState<AvatarFeature[]>([]);
  const [email, setEmail] = useState<string | null>(null);
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const loggingOutRef = useRef(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchAvatarFeatures()
      .then((list) => {
        if (mounted) setFeatures(list);
      })
      .catch(() => {
        // Non-fatal; profile still renders
      });

    getCurrentUserEmail()
      .then((addr) => {
        if (mounted) setEmail(addr);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const unlockedCodes = useMemo(() => {
    if (!stats) return [];
    return features
      .filter((f) => f.unlock_level <= stats.level)
      .map((f) => f.code);
  }, [features, stats]);

  const nextFeature = useMemo(() => {
    if (!stats) return null;
    const targetLevel = stats.next_level ?? stats.level + 1;
    return (
      features.find((f) => f.unlock_level === targetLevel) ??
      features.find((f) => f.unlock_level > stats.level) ??
      null
    );
  }, [features, stats]);

  const totalFeaturesCount = features.length || 9;

  const handleLogout = () => {
    setLogoutOpen(true);
  };

  const handleConfirmLogout = async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    setLoggingOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      setLogoutOpen(false);
      if (error) {
        setToastMessage(error.message || "Could not log out.");
      }
    } finally {
      loggingOutRef.current = false;
      setLoggingOut(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <AuraBackground />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: expandedInset + 16 },
        ]}
      >
        {statsLoading && !stats ? (
          <ProfileSkeleton />
        ) : !stats ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>
              Could not load your profile right now.
            </Text>
            <Pressable
              onPress={() => void refresh()}
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <ProfileHeader
              avatar={stats.avatar}
              unlockedFeatures={unlockedCodes}
              level={stats.level}
              levelName={stats.level_name}
              displayName={stats.display_name}
              email={email}
              onPressEdit={() => setEditOpen(true)}
            />

            <XpCard stats={stats} nextFeature={nextFeature} />

            <View style={styles.menuCard}>
              <MenuRow
                icon="person"
                iconColor={colors.pink}
                tileBg="rgba(244, 114, 182, 0.16)"
                label="Edit profile"
                onPress={() => setEditOpen(true)}
              />
              <View style={styles.divider} />
              <MenuRow
                icon="sparkles"
                iconColor={colors.primaryGlow}
                tileBg="rgba(139, 92, 246, 0.18)"
                label="Level rewards"
                rightText={`${unlockedCodes.length}/${totalFeaturesCount} unlocked`}
                onPress={() => setRewardsOpen(true)}
              />
              <View style={styles.divider} />
              <MenuRow
                icon="notifications"
                iconColor="#FB923C"
                tileBg="rgba(251, 146, 60, 0.16)"
                label="Notifications"
                onPress={() => void Linking.openSettings()}
              />
              <View style={styles.divider} />
              <MenuRow
                icon="log-out-outline"
                iconColor="#FB7185"
                tileBg="rgba(251, 113, 133, 0.15)"
                label="Log out"
                showChevron={false}
                danger
                onPress={handleLogout}
              />
            </View>
          </>
        )}
      </ScrollView>

      {stats ? (
        <>
          <RewardsSheet
            visible={rewardsOpen}
            avatar={stats.avatar}
            level={stats.level}
            xpToNext={stats.xp_to_next}
            features={features}
            unlockedCodes={unlockedCodes}
            nextFeature={nextFeature}
            onClose={() => setRewardsOpen(false)}
          />

          <EditProfileSheet
            visible={editOpen}
            initialName={stats.display_name}
            initialAvatar={stats.avatar}
            unlockedCodes={unlockedCodes}
            onClose={() => setEditOpen(false)}
            onSaved={refresh}
          />
        </>
      ) : null}

      <LogoutConfirmModal
        visible={logoutOpen}
        loading={loggingOut}
        onCancel={() => {
          if (!loggingOutRef.current) setLogoutOpen(false);
        }}
        onConfirm={() => void handleConfirmLogout()}
      />

      <Toast
        message={toastMessage}
        accentColor={colors.pink}
        onDismiss={() => setToastMessage(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 18,
  },
  menuCard: {
    backgroundColor: "rgba(18, 16, 34, 0.78)",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    overflow: "hidden",
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: 62,
  },
  errorCard: {
    marginTop: 24,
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
  pressed: {
    opacity: 0.85,
  },
  skeletonWrap: {
    alignItems: "center",
    gap: 14,
    paddingTop: 20,
  },
  skeletonAvatar: {
    width: 116,
    height: 116,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
  },
  skeletonPill: {
    width: 120,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
  },
  skeletonName: {
    width: 170,
    height: 28,
    borderRadius: 10,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
  },
  skeletonCard: {
    width: "100%",
    height: 92,
    borderRadius: radii.card,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
  },
  skeletonMenu: {
    width: "100%",
    height: 240,
    borderRadius: radii.card,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
});
