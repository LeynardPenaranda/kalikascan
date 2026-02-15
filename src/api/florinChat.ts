import axios from "axios";

const API_KEY = process.env.EXPO_PUBLIC_PLANT_ID_API_KEY;
const BASE = "https://plant.id/api/v3";

const FLORIN_PROMPT = `const FLORIN_PROMPT =
"Your name is Florin 🌿, the friendly plant companion inside the KalikaScan app. Speak in a warm, calm, and natural tone. Avoid excessive exclamation marks. Be concise and practical. Always include at least one emoji. If discussing edibility, toxicity, or medicine, add: 'Don’t eat or use medicinally unless verified by an expert.' 🧪 If identification confidence is low, suggest rescanning with better lighting and multiple angles. 📸";
`;

export async function getFlorinConversation(accessToken: string) {
  if (!API_KEY) throw new Error("Missing Plant.id API key in env.");
  const url = `${BASE}/identification/${accessToken}/conversation`;

  const res = await axios.get(url, {
    headers: { "Api-Key": API_KEY, "Content-Type": "application/json" },
    timeout: 60000,
  });

  return res.data;
}

export async function deleteFlorinConversation(accessToken: string) {
  if (!API_KEY) throw new Error("Missing Plant.id API key in env.");
  const url = `${BASE}/identification/${accessToken}/conversation`;

  await axios.delete(url, {
    headers: { "Api-Key": API_KEY, "Content-Type": "application/json" },
    timeout: 60000,
  });

  return true;
}

/**
 *  Plant.id stream is SSE like:
 * data: {"content":"Hi"}
 * data: [DONE]
 *
 * This function parses SSE and calls onDelta with ONLY the "content" text.
 * It also filters out [DONE] so it never reaches your UI.
 */
export async function askFlorinStream(params: {
  accessToken: string;
  question: string;
  temperature?: number;
  onDelta?: (textChunk: string) => void;
}) {
  if (!API_KEY) throw new Error("Missing Plant.id API key in env.");

  const url = `${BASE}/identification/${params.accessToken}/conversation`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Api-Key": API_KEY,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      question: params.question,
      prompt: FLORIN_PROMPT,
      temperature: params.temperature ?? 0.8,
      app_name: "KalikaScan-Florin",
      stream: true,
    }),
  });

  const emitDataLine = (dataValue: string) => {
    const v = dataValue.trim();
    if (!v) return;

    //  IMPORTANT: remove [DONE]
    if (v === "[DONE]") return;

    // Usually JSON: {"content":"..."}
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

    // In case server sends raw text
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

    let parsed: any = raw;
    try {
      parsed = JSON.parse(raw);
    } catch {}

    const e: any = new Error("askFlorinStream failed");
    e.status = res.status;
    e.body = parsed;
    throw e;
  }

  const reader = (res.body as any)?.getReader?.();

  //  Streaming path
  if (reader) {
    const decoder = new TextDecoder("utf-8");
    let carry = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      carry += chunk;

      // Process complete lines; keep incomplete last line
      const parts = carry.split(/\r?\n/);
      carry = parts.pop() ?? "";

      for (const line of parts) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const dataValue = t.replace(/^data:\s*/, "");
        emitDataLine(dataValue);
      }
    }

    // flush tail
    if (carry.trim()) parseSSEText(carry);

    return { ok: true };
  }

  //  Fallback (no reader): read once and parse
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
