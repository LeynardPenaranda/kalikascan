import axios from "axios";

const API_KEY = process.env.EXPO_PUBLIC_PLANT_ID_API_KEY;
const BASE = "https://plant.id/api/v3";

const FLORIN_PROMPT =
  "You are Florin 🌿, the friendly plant companion inside the KalikaScan app. " +
  "Speak in a warm, calm, natural tone. Be concise and practical. Always include at least one emoji. " +
  "Do not end sentences with a question mark unless you are actually asking the user a question. " +
  "Avoid rhetorical questions. Avoid excessive exclamation marks. " +
  "If discussing edibility, toxicity, or medicine, add: 'Don’t eat or use medicinally unless verified by an expert.' 🧪 " +
  "If identification confidence is low, suggest rescanning with better lighting and multiple angles. 📸";

export type FlorinErrorCode =
  | "LIMIT_REACHED"
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "NETWORK"
  | "UNKNOWN";

export class FlorinApiError extends Error {
  code: FlorinErrorCode;
  status?: number;
  body?: any;

  constructor(
    message: string,
    code: FlorinErrorCode,
    status?: number,
    body?: any,
  ) {
    super(message);
    this.name = "FlorinApiError";
    this.code = code;
    this.status = status;
    this.body = body;
  }
}

// Try to interpret Plant.id error payloads consistently
function normalizeErrorPayload(raw: string) {
  // raw could be JSON or plain text
  let parsed: any = raw;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = raw;
  }
  return parsed;
}

function extractMessage(body: any): string {
  if (!body) return "";
  if (typeof body === "string") return body;
  // common shapes
  if (typeof body?.message === "string") return body.message;
  if (typeof body?.error === "string") return body.error;
  if (typeof body?.detail === "string") return body.detail;
  if (Array.isArray(body?.errors) && body.errors[0]) {
    const e0 = body.errors[0];
    if (typeof e0 === "string") return e0;
    if (typeof e0?.message === "string") return e0.message;
  }
  return "";
}

function isLimitReached(body: any, status?: number) {
  const msg = extractMessage(body).toLowerCase();

  // You saw: "No remaining calls."
  if (msg.includes("no remaining calls")) return true;

  // other possible variants
  if (msg.includes("remaining calls")) return true;
  if (msg.includes("limit")) return true;
  if (msg.includes("quota")) return true;
  if (msg.includes("too many")) return true;

  // some APIs use 429 for quota/rate
  if (status === 429) return true;

  return false;
}

function mapToFlorinApiError(status?: number, body?: any) {
  if (isLimitReached(body, status)) {
    return new FlorinApiError(
      "Limit reached for this plant conversation.",
      "LIMIT_REACHED",
      status,
      body,
    );
  }

  if (status === 404) {
    return new FlorinApiError(
      "Conversation not found.",
      "NOT_FOUND",
      status,
      body,
    );
  }

  if (status === 401 || status === 403) {
    return new FlorinApiError(
      "Unauthorized request.",
      "UNAUTHORIZED",
      status,
      body,
    );
  }

  return new FlorinApiError("Request failed.", "UNKNOWN", status, body);
}

export async function getFlorinConversation(accessToken: string) {
  if (!API_KEY) throw new Error("Missing Plant.id API key in env.");
  const url = `${BASE}/identification/${accessToken}/conversation`;

  try {
    const res = await axios.get(url, {
      headers: { "Api-Key": API_KEY, "Content-Type": "application/json" },
      timeout: 60000,
    });
    return res.data;
  } catch (err: any) {
    const status = err?.response?.status;
    const body = err?.response?.data;
    throw mapToFlorinApiError(status, body);
  }
}

export async function deleteFlorinConversation(accessToken: string) {
  if (!API_KEY) throw new Error("Missing Plant.id API key in env.");
  const url = `${BASE}/identification/${accessToken}/conversation`;

  try {
    await axios.delete(url, {
      headers: { "Api-Key": API_KEY, "Content-Type": "application/json" },
      timeout: 60000,
    });
    return true;
  } catch (err: any) {
    const status = err?.response?.status;
    const body = err?.response?.data;
    throw mapToFlorinApiError(status, body);
  }
}

/**
 * Plant.id stream is SSE like:
 * data: {"content":"Hi"}
 * data: [DONE]
 */
export async function askFlorinStream(params: {
  accessToken: string;
  question: string;
  temperature?: number;
  onDelta?: (textChunk: string) => void;

  //  only send prompt on first message
  isFirstMessage?: boolean;
}) {
  if (!API_KEY) throw new Error("Missing Plant.id API key in env.");

  const url = `${BASE}/identification/${params.accessToken}/conversation`;

  const body: any = {
    question: params.question,
    temperature: params.temperature ?? 0.6, //  calmer output than 0.8
    app_name: "KalikaScan-Florin",
    stream: true,
  };

  //  prompt ONLY for first question
  if (params.isFirstMessage) {
    body.prompt = FLORIN_PROMPT;
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Api-Key": API_KEY,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(body),
  });

  const emitDataLine = (dataValue: string) => {
    const v = dataValue.trim();
    if (!v) return;
    if (v === "[DONE]") return;

    if (v.startsWith("{") || v.startsWith("[")) {
      try {
        const obj = JSON.parse(v);
        const delta = String(obj?.content ?? "");
        if (delta) params.onDelta?.(delta);
        return;
      } catch (e) {
        console.log("[FlorinStream] JSON parse failed:", e);
      }
    }

    params.onDelta?.(v);
  };

  const parseSSEText = (text: string) => {
    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const dataValue = t.replace(/^data:\s*/, "");
      emitDataLine(dataValue);
    }
  };

  if (!res.ok) {
    const raw = await res.text();
    console.log("[FlorinStream] ERROR raw:", raw);

    const parsed = normalizeErrorPayload(raw);
    const status = res.status;

    //  throw a consistent error the UI can read
    throw mapToFlorinApiError(status, parsed);
  }

  const reader = (res.body as any)?.getReader?.();

  // Streaming path
  if (reader) {
    const decoder = new TextDecoder("utf-8");
    let carry = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      carry += chunk;

      const parts = carry.split(/\r?\n/);
      carry = parts.pop() ?? "";

      for (const line of parts) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const dataValue = t.replace(/^data:\s*/, "");
        emitDataLine(dataValue);
      }
    }

    if (carry.trim()) parseSSEText(carry);
    return { ok: true };
  }

  // Fallback (no reader)
  const rawText = await res.text();
  if (rawText.includes("data:")) {
    parseSSEText(rawText);
    return { ok: true };
  }

  // JSON fallback
  const t = rawText.trim();
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      return JSON.parse(rawText);
    } catch {}
  }

  if (rawText) params.onDelta?.(rawText);
  return { raw: rawText };
}
