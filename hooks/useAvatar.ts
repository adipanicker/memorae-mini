import { useEffect, useMemo, useState } from "react";
import { useProfileStats } from "./useProfileStats";
import { fetchAvatarFeatures, type AvatarFeature } from "../lib/api/avatar";
import type { ProfileStats } from "../lib/api/profile";

let cachedFeatures: AvatarFeature[] | null = null;
let inFlightFetch: Promise<AvatarFeature[]> | null = null;

function loadFeaturesOnce(): Promise<AvatarFeature[]> {
  if (cachedFeatures) {
    return Promise.resolve(cachedFeatures);
  }
  if (!inFlightFetch) {
    inFlightFetch = fetchAvatarFeatures()
      .then((rows) => {
        cachedFeatures = rows;
        return rows;
      })
      .finally(() => {
        inFlightFetch = null;
      });
  }
  return inFlightFetch;
}

export function useAvatar(external?: {
  stats: ProfileStats | null;
  loading: boolean;
}) {
  const internal = useProfileStats();
  const stats = external ? external.stats : internal.stats;
  const statsLoading = external ? external.loading : internal.loading;

  const [allFeatures, setAllFeatures] = useState<AvatarFeature[]>(
    () => cachedFeatures ?? [],
  );
  const [featuresLoading, setFeaturesLoading] = useState(
    () => cachedFeatures === null,
  );

  useEffect(() => {
    if (cachedFeatures) return;
    let mounted = true;
    loadFeaturesOnce()
      .then((rows) => {
        if (mounted) {
          setAllFeatures(rows);
        }
      })
      .catch(() => {
        // Non-fatal; base avatar still renders
      })
      .finally(() => {
        if (mounted) {
          setFeaturesLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const level = stats?.level ?? 1;
  const base = stats?.avatar ?? "orb";

  const features = useMemo(
    () =>
      allFeatures
        .filter((f) => f.unlock_level <= level)
        .map((f) => f.code),
    [allFeatures, level],
  );

  return {
    base,
    features,
    level,
    loading: (statsLoading && !stats) || featuresLoading,
  };
}
