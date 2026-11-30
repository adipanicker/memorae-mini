import { supabase } from "../supabase";

export interface SetReminderInput {
  memoryId: number;
  eventAt: Date | string;
  remindAt: Date | string;
  notificationId: string | null;
}

export async function setReminder({
  memoryId,
  eventAt,
  remindAt,
  notificationId,
}: SetReminderInput): Promise<number> {
  const { data, error } = await supabase.rpc("set_reminder", {
    p_memory_id: memoryId,
    p_event_at: typeof eventAt === "string" ? eventAt : eventAt.toISOString(),
    p_remind_at: typeof remindAt === "string" ? remindAt : remindAt.toISOString(),
    p_notification_id: notificationId,
  });

  if (error) {
    throw error;
  }

  return data as number;
}

