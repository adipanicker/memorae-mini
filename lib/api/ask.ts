import { supabase } from "../supabase";
import { parseTimeRange } from "../timeRange";

export interface MemoryHit {
  id: number;
  content: string;
  type_code: string;
  created_at: string;
  event_at: string | null;
  score?: number;
}

const MAX_CONTEXT_MEMORIES = 25;
const MAX_CONTENT_CHARS = 400;

export async function retrieveContext(
  recentUserMessages: string[],
  now: Date,
): Promise<MemoryHit[]> {
  const lastTwo = recentUserMessages.slice(-2);
  const query = lastTwo.join(" ").trim();
  const lastUserMessage = recentUserMessages[recentUserMessages.length - 1] ?? "";
  const range = parseTimeRange(lastUserMessage, now);

  const searchPromise = supabase.rpc("search_memories", {
    q: query,
    lim: 15,
  });

  const rangePromise = range
    ? supabase.rpc("memories_in_range", {
        p_from: range.from.toISOString(),
        p_to: range.to.toISOString(),
        lim: 20,
      })
    : Promise.resolve({ data: null, error: null });

  const [searchResult, rangeResult] = await Promise.all([
    searchPromise,
    rangePromise,
  ]);

  if (searchResult.error) {
    throw searchResult.error;
  }
  if (rangeResult.error) {
    throw rangeResult.error;
  }

  const byId = new Map<number, MemoryHit>();
  const searchRows = (searchResult.data ?? []) as MemoryHit[];
  const rangeRows = (rangeResult.data ?? []) as MemoryHit[];

  for (const row of [...searchRows, ...rangeRows]) {
    if (!byId.has(row.id)) {
      byId.set(row.id, {
        ...row,
        content: row.content.slice(0, MAX_CONTENT_CHARS),
      });
    }
  }

  return Array.from(byId.values())
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    )
    .slice(0, MAX_CONTEXT_MEMORIES);
}
