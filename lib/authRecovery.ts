import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export type RecoveryStatus = "idle" | "processing" | "ready" | "error";

export interface RecoveryState {
  isRecoverySession: boolean;
  status: RecoveryStatus;
  error: string | null;
}

let state: RecoveryState = {
  isRecoverySession: false,
  status: "idle",
  error: null,
};

const listeners = new Set<(next: RecoveryState) => void>();
const processedUrls = new Set<string>();
const inFlightUrls = new Map<string, Promise<boolean>>();

function emit(next: RecoveryState) {
  state = next;
  for (const listener of listeners) {
    listener(state);
  }
}

export function getRecoveryState(): RecoveryState {
  return state;
}

export function subscribeRecoveryState(
  listener: (next: RecoveryState) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAuthRecoveryState(): RecoveryState {
  const [snapshot, setSnapshot] = useState<RecoveryState>(() =>
    getRecoveryState(),
  );

  useEffect(() => {
    setSnapshot(getRecoveryState());
    return subscribeRecoveryState(setSnapshot);
  }, []);

  return snapshot;
}

export function markPasswordRecoveryEvent() {
  emit({
    isRecoverySession: true,
    status: "ready",
    error: null,
  });
}

export function clearRecoveryState() {
  emit({
    isRecoverySession: false,
    status: "idle",
    error: null,
  });
}

/**
 * Environment-aware redirect URL for Supabase password recovery.
 * - Expo Go: dynamic exp://.../--/reset-password via Linking.createURL
 * - Development / standalone builds: memorae://reset-password
 */
export function getPasswordResetRedirectUrl(): string {
  const isExpoGo =
    Constants.appOwnership === "expo" ||
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

  if (isExpoGo) {
    return Linking.createURL("reset-password");
  }

  return Linking.createURL("reset-password", { scheme: "memorae" });
}

function parseUrlParams(rawUrl: string): {
  isResetPath: boolean;
  params: Record<string, string>;
} {
  const params: Record<string, string> = {};
  let isResetPath = false;

  try {
    const parsed = Linking.parse(rawUrl);
    if (parsed.path && parsed.path.includes("reset-password")) {
      isResetPath = true;
    }
    if (parsed.queryParams) {
      for (const [k, v] of Object.entries(parsed.queryParams)) {
        if (typeof v === "string") {
          params[k] = v;
        } else if (Array.isArray(v) && typeof v[0] === "string") {
          params[k] = v[0];
        }
      }
    }
  } catch {
    // Fall back to manual query/fragment parsing below
  }

  const hashIndex = rawUrl.indexOf("#");
  const queryIndex = rawUrl.indexOf("?");

  const pathPart = rawUrl
    .slice(0, queryIndex >= 0 ? queryIndex : hashIndex >= 0 ? hashIndex : undefined)
    .toLowerCase();
  if (pathPart.includes("reset-password")) {
    isResetPath = true;
  }

  if (queryIndex >= 0) {
    const queryEnd = hashIndex > queryIndex ? hashIndex : rawUrl.length;
    const queryStr = rawUrl.slice(queryIndex + 1, queryEnd);
    const search = new URLSearchParams(queryStr);
    search.forEach((value, key) => {
      if (!params[key]) params[key] = value;
    });
  }

  if (hashIndex >= 0) {
    const fragment = rawUrl.slice(hashIndex + 1);
    const hashParams = new URLSearchParams(fragment);
    hashParams.forEach((value, key) => {
      params[key] = value;
    });
  }

  return { isResetPath, params };
}

export function isRecoveryCallbackUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false;
  const { isResetPath, params } = parseUrlParams(rawUrl);
  if (isResetPath) return true;
  if (params.type === "recovery") return true;
  if (params.token_hash && params.type === "recovery") return true;
  return false;
}

function formatRecoveryError(rawMessage: string | undefined): string {
  const lower = (rawMessage ?? "").toLowerCase();
  if (
    lower.includes("expired") ||
    lower.includes("otp_expired") ||
    lower.includes("invalid") ||
    lower.includes("already") ||
    lower.includes("used") ||
    lower.includes("code verifier")
  ) {
    return "This password reset link is invalid, expired, or has already been used. Please request a new one.";
  }
  return rawMessage || "Could not verify password reset link. Please request a new one.";
}

/**
 * Processes a deep-link URL for password recovery.
 * Returns true if the URL was a recovery callback (whether it succeeded or errored).
 */
export async function processRecoveryUrl(rawUrl: string): Promise<boolean> {
  if (!isRecoveryCallbackUrl(rawUrl)) {
    return false;
  }

  if (processedUrls.has(rawUrl)) {
    return true;
  }

  const existing = inFlightUrls.get(rawUrl);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<boolean> => {
    const { params } = parseUrlParams(rawUrl);

    if (params.error || params.error_description || params.error_code) {
      processedUrls.add(rawUrl);
      emit({
        isRecoverySession: false,
        status: "error",
        error: formatRecoveryError(
          params.error_description || params.error || params.error_code,
        ),
      });
      return true;
    }

    const code = params.code;
    const accessToken = params.access_token;
    const refreshToken = params.refresh_token;
    const tokenHash = params.token_hash;
    const type = params.type;

    if (!code && !(accessToken && refreshToken) && !(tokenHash && type === "recovery")) {
      // Navigated directly to reset-password without callback credentials
      if (state.isRecoverySession && state.status === "ready") {
        return true;
      }
      return false;
    }

    // Mark recovery in-flight before establishing session so RootLayout
    // does not redirect to /(tabs) when onAuthStateChange fires.
    emit({
      isRecoverySession: true,
      status: "processing",
      error: null,
    });

    try {
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) throw error;
      } else if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) throw error;
      } else if (tokenHash && type === "recovery") {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: "recovery",
        });
        if (error) throw error;
      }

      processedUrls.add(rawUrl);
      emit({
        isRecoverySession: true,
        status: "ready",
        error: null,
      });
      return true;
    } catch (err) {
      processedUrls.add(rawUrl);
      const message = err instanceof Error ? err.message : undefined;
      emit({
        isRecoverySession: false,
        status: "error",
        error: formatRecoveryError(message),
      });
      return true;
    } finally {
      inFlightUrls.delete(rawUrl);
    }
  })();

  inFlightUrls.set(rawUrl, task);
  return task;
}
