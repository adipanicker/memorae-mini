import {
  cancelReminder,
  getScheduledNotificationIds,
  hasPermission,
  scheduleReminder,
} from "../notifications";
import { supabase } from "../supabase";

export type RepeatType = "none" | "daily" | "weekly" | "monthly" | "yearly";

export interface SetReminderInput {
  memoryId: number;
  eventAt: Date | string;
  remindAt: Date | string;
  notificationId: string | null;
  repeatType?: RepeatType;
}

export interface ActiveReminderRecord {
  id: number;
  memory_id: number;
  remind_at: string;
  notification_id: string | null;
  repeat_type: RepeatType;
  is_active: boolean;
  memoryContent: string;
}

export async function setReminder({
  memoryId,
  eventAt,
  remindAt,
  notificationId,
  repeatType = "none",
}: SetReminderInput): Promise<number> {
  // Cancel any previously scheduled notification for this memory before replacing
  const { data: existing } = await supabase
    .from("reminders")
    .select("notification_id")
    .eq("memory_id", memoryId)
    .maybeSingle();

  const oldNotificationId =
    (existing as { notification_id?: string | null } | null)?.notification_id ??
    null;
  if (oldNotificationId && oldNotificationId !== notificationId) {
    await cancelReminder(oldNotificationId).catch(() => {});
  }

  const { data, error } = await supabase.rpc("set_reminder", {
    p_memory_id: memoryId,
    p_event_at: typeof eventAt === "string" ? eventAt : eventAt.toISOString(),
    p_remind_at: typeof remindAt === "string" ? remindAt : remindAt.toISOString(),
    p_notification_id: notificationId,
  });

  if (error) {
    throw error;
  }

  const reminderId = data as number;

  const { error: updateError } = await supabase
    .from("reminders")
    .update({
      repeat_type: repeatType,
      is_active: true,
    })
    .eq("id", reminderId);

  if (updateError) {
    throw updateError;
  }

  return reminderId;
}

export async function updateReminderStatus({
  reminderId,
  isActive,
  notificationId,
}: {
  reminderId: number;
  isActive: boolean;
  notificationId?: string | null;
}): Promise<void> {
  const payload: { is_active: boolean; notification_id?: string | null } = {
    is_active: isActive,
  };
  if (notificationId !== undefined) {
    payload.notification_id = notificationId;
  }

  const { error } = await supabase
    .from("reminders")
    .update(payload)
    .eq("id", reminderId);

  if (error) {
    throw error;
  }
}

export async function deleteReminder({
  reminderId,
  notificationId,
}: {
  reminderId: number;
  notificationId?: string | null;
}): Promise<void> {
  if (notificationId) {
    await cancelReminder(notificationId).catch(() => {});
  }

  const { error } = await supabase
    .from("reminders")
    .delete()
    .eq("id", reminderId);

  if (error) {
    throw error;
  }
}

export async function fetchActiveRemindersWithMemories(): Promise<
  ActiveReminderRecord[]
> {
  const { data, error } = await supabase
    .from("reminders")
    .select(
      "id, memory_id, remind_at, notification_id, repeat_type, is_active, memories(content)",
    )
    .eq("is_active", true)
    .limit(200);

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => {
    const rawMemory = (row as { memories?: unknown }).memories;
    const memoryObj = Array.isArray(rawMemory)
      ? (rawMemory[0] as { content?: string } | undefined)
      : (rawMemory as { content?: string } | null);

    return {
      id: row.id as number,
      memory_id: row.memory_id as number,
      remind_at: row.remind_at as string,
      notification_id: (row.notification_id as string | null) ?? null,
      repeat_type: ((row.repeat_type as RepeatType | null) ?? "none"),
      is_active: (row.is_active as boolean | null) ?? true,
      memoryContent: memoryObj?.content ?? "Memorae reminder",
    };
  });
}

let reconcileInFlight: Promise<void> | null = null;

export async function reconcileActiveReminders(): Promise<void> {
  if (reconcileInFlight) return reconcileInFlight;

  reconcileInFlight = (async () => {
    try {
      const granted = await hasPermission();
      if (!granted) return;

      const [scheduledIds, activeReminders] = await Promise.all([
        getScheduledNotificationIds(),
        fetchActiveRemindersWithMemories(),
      ]);

      const nowMs = Date.now();

      for (const rem of activeReminders) {
        if (rem.notification_id && scheduledIds.has(rem.notification_id)) {
          continue;
        }

        const anchorDate = new Date(rem.remind_at);
        if (Number.isNaN(anchorDate.getTime())) continue;

        if (
          rem.repeat_type === "none" &&
          anchorDate.getTime() <= nowMs + 5_000
        ) {
          continue;
        }

        const newId = await scheduleReminder({
          title: "Memorae reminder",
          body: rem.memoryContent.slice(0, 120),
          date: anchorDate,
          repeatType: rem.repeat_type,
        });

        await updateReminderStatus({
          reminderId: rem.id,
          isActive: true,
          notificationId: newId,
        }).catch(async () => {
          await cancelReminder(newId).catch(() => {});
        });
      }
    } catch {
      // Non-fatal on startup; will retry next launch
    } finally {
      reconcileInFlight = null;
    }
  })();

  return reconcileInFlight;
}
