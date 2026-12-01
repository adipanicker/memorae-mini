import { supabase } from "../supabase";
import type { MemoryKind, MemorySource } from "./memories";

export interface MemoryReminderRef {
  remind_at: string;
}

export interface MemoryListItem {
  id: number;
  content: string;
  kind: MemoryKind;
  type_code: string;
  source: MemorySource;
  event_at: string | null;
  created_at: string;
  reminders: MemoryReminderRef[];
}

export interface FetchMemoriesInRangeParams {
  from: Date;
  to: Date;
  typeCode?: string | null;
  onlyRemember?: boolean;
}

export interface FetchMemoriesForMonthParams {
  year: number;
  month: number; // 0-indexed (0 = Jan, 11 = Dec)
  typeCode?: string | null;
  onlyRemember?: boolean;
}

export interface DaySummary {
  types: string[];
  count: number;
}

export async function fetchMemoriesInRange({
  from,
  to,
  typeCode,
  onlyRemember,
}: FetchMemoriesInRangeParams): Promise<MemoryListItem[]> {
  let query = supabase
    .from("memories")
    .select(
      "id, content, kind, type_code, source, event_at, created_at, reminders(remind_at)",
    )
    .gte("created_at", from.toISOString())
    .lt("created_at", to.toISOString())
    .order("created_at", { ascending: false })
    .limit(500);

  if (onlyRemember) {
    query = query.eq("kind", "remember");
  } else if (typeCode) {
    query = query.eq("type_code", typeCode);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => {
    const rawReminders = (row as { reminders?: unknown }).reminders;
    const reminders: MemoryReminderRef[] = Array.isArray(rawReminders)
      ? (rawReminders as MemoryReminderRef[])
      : rawReminders && typeof rawReminders === "object"
        ? [rawReminders as MemoryReminderRef]
        : [];

    return {
      id: row.id as number,
      content: row.content as string,
      kind: row.kind as MemoryKind,
      type_code: row.type_code as string,
      source: row.source as MemorySource,
      event_at: (row.event_at as string | null) ?? null,
      created_at: row.created_at as string,
      reminders,
    };
  });
}

export async function fetchMemoriesForMonth({
  year,
  month,
  typeCode,
  onlyRemember,
}: FetchMemoriesForMonthParams): Promise<MemoryListItem[]> {
  const from = new Date(year, month, 1, 0, 0, 0, 0);
  const to = new Date(year, month + 1, 1, 0, 0, 0, 0);
  return fetchMemoriesInRange({ from, to, typeCode, onlyRemember });
}

export async function fetchMonthDaySummary({
  year,
  month,
}: {
  year: number;
  month: number;
}): Promise<Record<number, DaySummary>> {
  const from = new Date(year, month, 1, 0, 0, 0, 0);
  const to = new Date(year, month + 1, 1, 0, 0, 0, 0);

  const { data, error } = await supabase
    .from("memories")
    .select("created_at, type_code")
    .gte("created_at", from.toISOString())
    .lt("created_at", to.toISOString())
    .order("created_at", { ascending: false })
    .limit(1000);

  if (error) {
    throw error;
  }

  const summary: Record<number, DaySummary> = {};

  for (const row of data ?? []) {
    const d = new Date(row.created_at as string);
    if (Number.isNaN(d.getTime())) continue;
    if (d.getFullYear() !== year || d.getMonth() !== month) continue;

    const day = d.getDate();
    const typeCode = row.type_code as string;

    if (!summary[day]) {
      summary[day] = { types: [], count: 0 };
    }
    summary[day].count += 1;
    if (!summary[day].types.includes(typeCode)) {
      summary[day].types.push(typeCode);
    }
  }

  return summary;
}
