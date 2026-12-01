import {
  isValidAvatarBase,
  type AvatarBaseId,
  type AvatarFeatureCode,
} from "../../constants/avatar";
import { supabase } from "../supabase";

export interface AvatarFeature {
  code: AvatarFeatureCode;
  label: string;
  description: string;
  unlock_level: number;
}

export async function fetchAvatarFeatures(): Promise<AvatarFeature[]> {
  const { data, error } = await supabase
    .from("avatar_features")
    .select("*")
    .order("unlock_level", { ascending: true });

  if (error) {
    throw error;
  }

  return (data ?? []) as AvatarFeature[];
}

export async function updateProfile({
  displayName,
  avatar,
}: {
  displayName: string;
  avatar: AvatarBaseId;
}): Promise<void> {
  const trimmed = displayName.trim();
  if (trimmed.length < 1 || trimmed.length > 24) {
    throw new Error("Name must be between 1 and 24 characters.");
  }

  if (!isValidAvatarBase(avatar)) {
    throw new Error("Please choose a valid character.");
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("You must be signed in to update your profile.");
  }

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: trimmed, avatar })
    .eq("id", user.id);

  if (error) {
    throw error;
  }
}

export async function getCurrentUserEmail(): Promise<string | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return null;
  }
  return data.user.email ?? null;
}
