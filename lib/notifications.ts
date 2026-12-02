import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { RepeatType } from "./api/reminders";

const REMINDERS_CHANNEL_ID = "reminders";

let handlerConfigured = false;

export async function setup(): Promise<void> {
  if (!handlerConfigured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    handlerConfigured = true;
  }

  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync(REMINDERS_CHANNEL_ID, {
        name: "Reminders",
        importance: Notifications.AndroidImportance.HIGH,
      });
    } catch {
      // Expo Go on Android can reject setNotificationChannelAsync; ignore so app startup doesn't crash
    }
  }
}

export async function hasPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  return current.status === "granted";
}

export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.status === "granted") {
    return true;
  }

  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === "granted";
}

export async function getScheduledNotificationIds(): Promise<Set<string>> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return new Set(scheduled.map((item) => item.identifier));
}

export async function scheduleReminder({
  title,
  body,
  date,
  repeatType = "none",
}: {
  title: string;
  body: string;
  date: Date;
  repeatType?: RepeatType;
}): Promise<string> {
  const channelProps =
    Platform.OS === "android" ? { channelId: REMINDERS_CHANNEL_ID } : {};

  let trigger: Notifications.NotificationTriggerInput;
  switch (repeatType) {
    case "daily":
      trigger = {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: date.getHours(),
        minute: date.getMinutes(),
        ...channelProps,
      };
      break;
    case "weekly":
      trigger = {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: date.getDay() + 1,
        hour: date.getHours(),
        minute: date.getMinutes(),
        ...channelProps,
      };
      break;
    case "monthly":
      trigger = {
        type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
        day: date.getDate(),
        hour: date.getHours(),
        minute: date.getMinutes(),
        ...channelProps,
      };
      break;
    case "yearly":
      trigger = {
        type: Notifications.SchedulableTriggerInputTypes.YEARLY,
        month: date.getMonth(),
        day: date.getDate(),
        hour: date.getHours(),
        minute: date.getMinutes(),
        ...channelProps,
      };
      break;
    case "none":
    default:
      trigger = {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        ...channelProps,
      };
      break;
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
    },
    trigger,
  });
}

export async function cancelReminder(id: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(id);
}
