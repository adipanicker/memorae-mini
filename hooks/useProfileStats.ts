import { useCallback, useEffect, useState } from "react";
import { fetchProfileStats, type ProfileStats } from "../lib/api/profile";

export function useProfileStats() {
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (): Promise<ProfileStats | null> => {
    try {
      const next = await fetchProfileStats();
      setStats(next);
      return next;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { stats, loading, refresh };
}

