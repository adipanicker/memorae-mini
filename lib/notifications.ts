import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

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

export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.status === "granted") {
    return true;
  }

  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === "granted";
}

export async function scheduleReminder({
  title,
  body,
  date,
}: {
  title: string;
  body: string;
  date: Date;
}): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date,
      ...(Platform.OS === "android" ? { channelId: REMINDERS_CHANNEL_ID } : {}),
    },
  });
}

export async function cancelReminder(id: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(id);
}

