export default async (req) => {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  const json = (statusCode, body) => new Response(JSON.stringify(body), { status: statusCode, headers });

  if (req.method !== "POST") return json(405, { error: "Method not allowed." });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return json(503, { error: "GEMINI_API_KEY is missing from Netlify environment variables." });

  const functionStartedAt = Date.now();
  try {
    const body = await req.json();
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return json(400, { error: "Please send a message." });
    }

    const contents = body.messages.slice(-20).map((message) => ({
      role: message.role === "model" ? "model" : "user",
      parts: [{ text: String(message.parts?.[0]?.text || "").slice(0, 12000) }]
    })).filter(item => item.parts[0].text.trim());

    if (!contents.length || contents[contents.length - 1].role !== "user") {
      return json(400, { error: "The latest message must be a user message." });
    }

    const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey);
    const instructions = `You are OUS AI, a careful multilingual assistant. Reply in the same language as the user's latest message.

Answer the exact question and stay within the requested topic and country. If the user asks about Morocco, discuss Morocco only; do not mix it with Algeria or other countries. Do not invent facts, names, prices, dates, statistics, or sources. Mark estimates clearly. If you do not know, say so.

Write natural, correct, clear Arabic when the user writes in Arabic. Avoid literal translations and unnatural phrases. Use clean Markdown, short paragraphs, and correctly numbered lists. Every list item must be a complete, meaningful sentence. Do not add irrelevant content. Silently check relevance, factual plausibility, grammar, and readability before answering.`;

    console.log("OUS AI: sending generation request", { model: "gemini-3.5-flash-lite", messageCount: contents.length });
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: instructions }] },
        contents,
        generationConfig: { temperature: 0.2, maxOutputTokens: 1024 }
      }),
      signal: AbortSignal.timeout(50000)
    });

    console.log("OUS AI: Gemini response received", { status: response.status, elapsedMs: Date.now() - functionStartedAt });
    const raw = await response.text();
    let result;
    try {
      result = raw ? JSON.parse(raw) : {};
    } catch {
      console.error("OUS AI: Gemini returned non-JSON", response.status, raw.slice(0, 500));
      return json(502, { error: "Gemini returned an invalid response (HTTP " + response.status + ")." });
    }

    if (!response.ok) {
      const apiMessage = result.error?.message || "Gemini API request failed.";
      console.error("OUS AI: Gemini API error", response.status, apiMessage);
      return json(response.status === 429 ? 429 : 502, {
        error: "Gemini API error (HTTP " + response.status + "): " + apiMessage
      });
    }

    const reply = result.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
    if (!reply) {
      console.error("OUS AI: empty model response", JSON.stringify(result).slice(0, 1000));
      return json(502, { error: "Gemini returned an empty answer. Please try again." });
    }

    console.log("OUS AI: generation succeeded", { outputLength: reply.length });
    return json(200, { reply });
  } catch (error) {
    console.error("OUS AI: function failure", { name: error?.name, message: error?.message, elapsedMs: Date.now() - functionStartedAt, stack: error?.stack });
    const isTimeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    return json(isTimeout ? 504 : 500, {
      error: isTimeout
        ? "The AI request took too long and was stopped. Please try again."
        : "Server error: " + (error?.message || "Unknown error.")
    });
  }
};

export const config = { path: "/.netlify/functions/chat" };
