import { File } from "expo-file-system";
import { FileSystemUploadType, uploadAsync } from "expo-file-system/legacy";

export const TRANSCRIBE_MODEL = "gemini-3.5-transcribe";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com";
const REQUEST_TIMEOUT_MS = 45_000;
const RETRY_503_DELAY_MS = 1_500;

if (__DEV__) console.warn("[gemini] key present:", Boolean(process.env.EXPO_PUBLIC_GEMINI_KEY)); // TEMP-DIAG

export class GeminiBusyError extends Error {
  constructor(message = "Gemini is busy right now") {
    super(message);
    this.name = "GeminiBusyError";
  }
}

export class GeminiQuotaError extends Error {
  constructor(message = "Voice limit reached, try again in a minute") {
    super(message);
    this.name = "GeminiQuotaError";
  }
}

export class GeminiAuthError extends Error {
  constructor(message = "Voice isn't configured correctly") {
    super(message);
    this.name = "GeminiAuthError";
  }
}

export class GeminiRequestError extends Error {
  constructor(message = "Couldn't process that recording, try again") {
    super(message);
    this.name = "GeminiRequestError";
  }
}

export class GeminiEmptyError extends Error {
  constructor(message = "Couldn't hear anything") {
    super(message);
    this.name = "GeminiEmptyError";
  }
}

export class GeminiNetworkError extends Error {
  constructor(message = "No connection") {
    super(message);
    this.name = "GeminiNetworkError";
  }
}

function getApiKey(): string {
  const key = process.env.EXPO_PUBLIC_GEMINI_KEY;
  if (!key) {
    throw new GeminiAuthError();
  }
  return key;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function throwForStatus(status: number): never {
  if (status === 503) {
    throw new GeminiBusyError();
  }
  if (status === 429) {
    throw new GeminiQuotaError();
  }
  if (status === 400) {
    throw new GeminiRequestError();
  }
  if (status === 401 || status === 403) {
    throw new GeminiAuthError();
  }
  throw new GeminiNetworkError(`Request failed with status ${status}`);
}

function logNonOkBodyText(stepName: string, status: number, bodyText: string): void { // TEMP-DIAG
  if (!__DEV__) return; // TEMP-DIAG
  let detail = bodyText.slice(0, 200); // TEMP-DIAG
  try { // TEMP-DIAG
    const parsed = JSON.parse(bodyText) as { error?: { message?: unknown } }; // TEMP-DIAG
    if (typeof parsed?.error?.message === "string") { // TEMP-DIAG
      detail = parsed.error.message; // TEMP-DIAG
    } // TEMP-DIAG
  } catch { // TEMP-DIAG
    // Non-JSON body; keep first 200 chars // TEMP-DIAG
  } // TEMP-DIAG
  console.warn("[gemini]", stepName, status, detail); // TEMP-DIAG
} // TEMP-DIAG

async function logNonOkResponse(stepName: string, response: Response): Promise<void> { // TEMP-DIAG
  if (!__DEV__) return; // TEMP-DIAG
  const bodyText = await response.text().catch(() => ""); // TEMP-DIAG
  logNonOkBodyText(stepName, response.status, bodyText); // TEMP-DIAG
} // TEMP-DIAG

async function fetchWithTimeoutAnd503Retry(
  stepName: "upload-start" | "upload-bytes" | "interactions", // TEMP-DIAG
  url: string,
  init: RequestInit,
): Promise<Response> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });

      if (response.status === 503) {
        if (attempt === 0) {
          await sleep(RETRY_503_DELAY_MS);
          continue;
        }
        await logNonOkResponse(stepName, response); // TEMP-DIAG
        throw new GeminiBusyError();
      }

      if (!response.ok) {
        await logNonOkResponse(stepName, response); // TEMP-DIAG
        throwForStatus(response.status);
      }

      return response;
    } catch (err) {
      if (
        err instanceof GeminiBusyError ||
        err instanceof GeminiQuotaError ||
        err instanceof GeminiRequestError ||
        err instanceof GeminiAuthError ||
        err instanceof GeminiNetworkError
      ) {
        throw err;
      }
      throw new GeminiNetworkError();
    } finally {
      clearTimeout(timer);
    }
  }

  throw new GeminiBusyError();
}

interface UploadedFileResponse {
  file?: {
    name?: string;
    uri?: string;
    mimeType?: string;
  };
}

interface InteractionContentItem {
  type?: string;
  text?: string;
}

interface InteractionStep {
  type?: string;
  content?: InteractionContentItem[];
}

interface InteractionResponse {
  output_text?: string;
  steps?: InteractionStep[];
}

function extractTranscript(data: InteractionResponse): string {
  if (typeof data.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }

  if (Array.isArray(data.steps)) {
    const parts: string[] = [];
    for (const step of data.steps) {
      if (step?.type === "model_output" && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item?.type === "text" && typeof item.text === "string") {
            parts.push(item.text);
          }
        }
      }
    }
    const combined = parts.join("").trim();
    if (combined) {
      return combined;
    }
  }

  return "";
}

async function deleteRemoteFileBestEffort(
  fileName: string,
  apiKey: string,
): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    await fetch(`${GEMINI_BASE_URL}/v1beta/${fileName}`, {
      method: "DELETE",
      headers: {
        "x-goog-api-key": apiKey,
      },
      signal: controller.signal,
    });
  } catch {
    // Best-effort cleanup; ignore errors
  } finally {
    clearTimeout(timer);
  }
}

async function uploadBinaryWithTimeoutAnd503Retry(
  uploadUrl: string,
  fileUri: string,
  apiKey: string,
): Promise<UploadedFileResponse> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new GeminiNetworkError()), REQUEST_TIMEOUT_MS);
      });

      const result = await Promise.race([
        uploadAsync(uploadUrl, fileUri, {
          httpMethod: "POST",
          uploadType: FileSystemUploadType.BINARY_CONTENT,
          headers: {
            "X-Goog-Upload-Offset": "0",
            "X-Goog-Upload-Command": "upload, finalize",
            "x-goog-api-key": apiKey,
          },
        }),
        timeoutPromise,
      ]);

      if (result.status === 503) {
        if (attempt === 0) {
          await sleep(RETRY_503_DELAY_MS);
          continue;
        }
        logNonOkBodyText("upload-bytes", result.status, result.body ?? ""); // TEMP-DIAG
        throw new GeminiBusyError();
      }

      if (result.status !== 200) {
        logNonOkBodyText("upload-bytes", result.status, result.body ?? ""); // TEMP-DIAG
        throwForStatus(result.status);
      }

      return JSON.parse(result.body) as UploadedFileResponse;
    } catch (err) {
      if (
        err instanceof GeminiBusyError ||
        err instanceof GeminiQuotaError ||
        err instanceof GeminiRequestError ||
        err instanceof GeminiAuthError ||
        err instanceof GeminiNetworkError
      ) {
        throw err;
      }
      throw new GeminiNetworkError();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  throw new GeminiBusyError();
}

export async function transcribeAudio(
  fileUri: string,
  mimeType: string,
): Promise<string> {
  const apiKey = getApiKey();
  const localFile = new File(fileUri);
  const byteLength = localFile.size;

  if (!byteLength || byteLength <= 0) {
    throw new GeminiEmptyError();
  }

  let uploadedFileName: string | undefined;

  try {
    // 1a. Start resumable upload
    const startRes = await fetchWithTimeoutAnd503Retry(
      "upload-start", // TEMP-DIAG
      `${GEMINI_BASE_URL}/upload/v1beta/files`,
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "X-Goog-Upload-Protocol": "resumable",
          "X-Goog-Upload-Command": "start",
          "X-Goog-Upload-Header-Content-Length": String(byteLength),
          "X-Goog-Upload-Header-Content-Type": mimeType,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ file: { display_name: "memorae-voice" } }),
      },
    );

    const uploadUrl = startRes.headers.get("x-goog-upload-url");
    if (!uploadUrl) {
      throw new GeminiNetworkError("Missing upload URL");
    }

    // 1b. Upload raw audio bytes natively from disk
    const uploadJson = await uploadBinaryWithTimeoutAnd503Retry(
      uploadUrl,
      fileUri,
      apiKey,
    );
    const remoteUri = uploadJson.file?.uri;
    const remoteMime = uploadJson.file?.mimeType ?? mimeType;
    uploadedFileName = uploadJson.file?.name;

    if (!remoteUri) {
      throw new GeminiNetworkError("Missing uploaded file URI");
    }

    // 2. Transcribe via Interactions API
    const interactionRes = await fetchWithTimeoutAnd503Retry(
      "interactions", // TEMP-DIAG
      `${GEMINI_BASE_URL}/v1beta/interactions`,
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: TRANSCRIBE_MODEL,
          input: [
            {
              type: "audio",
              uri: remoteUri,
              mime_type: remoteMime,
            },
          ],
          generation_config: {
            transcription_config: {
              language_codes: [],
              mode: "smart",
            },
          },
        }),
      },
    );

    const interactionJson =
      (await interactionRes.json()) as InteractionResponse;
    const transcript = extractTranscript(interactionJson);

    if (!transcript) {
      throw new GeminiEmptyError();
    }

    // 3a. Delete local recording file only after successful transcription
    try {
      if (localFile.exists) {
        localFile.delete();
      }
    } catch {
      // Ignore local file cleanup failure
    }

    return transcript;
  } finally {
    // 3b. Best-effort cleanup of remote Gemini file
    if (uploadedFileName) {
      void deleteRemoteFileBestEffort(uploadedFileName, apiKey);
    }
  }
}
