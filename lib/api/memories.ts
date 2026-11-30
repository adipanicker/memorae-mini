import { supabase } from "../supabase";

export type MemoryKind = "note" | "remember";

export interface MemoryType {
  code: string;
  label: string;
}

export interface CreateMemoryInput {
  content: string;
  typeCode: string;
  kind: MemoryKind;
}

export interface CreateMemoryResult {
  id: number;
  kind: MemoryKind;
}

export async function fetchMemoryTypes(): Promise<MemoryType[]> {
  const { data, error } = await supabase
    .from("memory_types")
    .select("code, label")
    .order("label", { ascending: true });

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function createMemory({
  content,
  typeCode,
  kind,
}: CreateMemoryInput): Promise<CreateMemoryResult> {
  const { data, error } = await supabase
    .from("memories")
    .insert({
      content,
      type_code: typeCode,
      kind,
      source: "text",
    })
    .select("id, kind")
    .single();

  if (error) {
    throw error;
  }

  return data as CreateMemoryResult;
}

