export const TYPE_COLORS: Record<string, string> = {
  general: "#A8A3C7",
  outing: "#7CC4BF",
  achievement: "#E3B96A",
  academics: "#8FA8E8",
  people: "#E58FA6",
  feelings: "#C79BEA",
  idea: "#C6F432",
};

const FALLBACK_COLOR = TYPE_COLORS.general;

export function getTypeColor(typeCode: string): string {
  return TYPE_COLORS[typeCode] ?? FALLBACK_COLOR;
}

export function withAlpha(hex: string, alpha: number): string {
  const cleaned = hex.replace("#", "");
  if (cleaned.length !== 6) {
    return `rgba(168, 163, 199, ${alpha})`;
  }
  const r = Number.parseInt(cleaned.slice(0, 2), 16);
  const g = Number.parseInt(cleaned.slice(2, 4), 16);
  const b = Number.parseInt(cleaned.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getTypeColorWithAlpha(typeCode: string, alpha: number): string {
  return withAlpha(getTypeColor(typeCode), alpha);
}
