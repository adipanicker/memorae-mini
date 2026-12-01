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

export interface FetchMemoriesForMonthParams {
  year: number;
  month: number; // 0-indexed (0 = Jan, 11 = Dec)
  typeCode?: string | null;
  onlyRemember?: boolean;
}

export async function fetchMemoriesForMonth({
  year,
  month,
  typeCode,
  onlyRemember,
}: FetchMemoriesForMonthParams): Promise<MemoryListItem[]> {
  const monthStart = new Date(year, month, 1, 0, 0, 0, 0);
  const nextMonthStart = new Date(year, month + 1, 1, 0, 0, 0, 0);

  let query = supabase
    .from("memories")
    .select(
      "id, content, kind, type_code, source, event_at, created_at, reminders(remind_at)",
    )
    .gte("created_at", monthStart.toISOString())
    .lt("created_at", nextMonthStart.toISOString())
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
