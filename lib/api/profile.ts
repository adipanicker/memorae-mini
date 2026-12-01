import { supabase } from "../supabase";

export interface ProfileStats {
  display_name: string | null;
  avatar: string | null;
  xp: number;
  level: number;
  level_name: string;
  next_level: number | null;
  next_level_name: string | null;
  xp_to_next: number | null;
  level_min_xp: number;
  next_min_xp: number | null;
}

export async function fetchProfileStats(): Promise<ProfileStats> {
  const { data, error } = await supabase
    .from("profile_stats")
    .select(
      "display_name, avatar, xp, level, level_name, next_level, next_level_name, xp_to_next, level_min_xp, next_min_xp",
    )
    .single();

  if (error) {
    throw error;
  }

  return data;
}

