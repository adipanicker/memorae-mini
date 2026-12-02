export type AvatarBaseId =
  | "orb"
  | "fox"
  | "owl"
  | "robot"
  | "cat"
  | "alien";

export type AvatarFeatureCode =
  | "aura_ring"
  | "sparkles"
  | "orbit"
  | "halo"
  | "wings"
  | "crown"
  | "comet"
  | "rainbow"
  | "legend";

export interface AvatarBaseOption {
  id: AvatarBaseId;
  label: string;
  emoji: string | null;
}

export const AVATAR_BASES: readonly AvatarBaseOption[] = [
  { id: "orb", label: "Orb", emoji: null },
  { id: "fox", label: "Fox", emoji: "🦊" },
  { id: "owl", label: "Unicorn", emoji: "🦄" },
  { id: "robot", label: "Panda", emoji: "🐼" },
  { id: "cat", label: "Cat", emoji: "🐱" },
  { id: "alien", label: "Alien", emoji: "👽" },
] as const;

export const FEATURE_ICONS: Record<AvatarFeatureCode, string> = {
  aura_ring: "💫",
  sparkles: "✨",
  orbit: "🌙",
  halo: "😇",
  wings: "🕊️",
  crown: "👑",
  comet: "☄️",
  rainbow: "🌈",
  legend: "🏆",
};

export function isValidAvatarBase(value: string | null | undefined): value is AvatarBaseId {
  return AVATAR_BASES.some((b) => b.id === value);
}

export function getAvatarBase(value: string | null | undefined): AvatarBaseOption {
  return AVATAR_BASES.find((b) => b.id === value) ?? AVATAR_BASES[0];
}
