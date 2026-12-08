export default async (req) => {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  const json = (statusCode, body) => new Response(JSON.stringify(body), { status: statusCode, headers });

  if (req.method !== "POST") return json(405, { error: "Method not allowed." });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return json(503, { error: "The AI service is not configured yet. Add GEMINI_API_KEY in Netlify environment variables, then redeploy." });

  try {
    const body = await req.json();
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return json(400, { error: "Please send a message." });
    }
    const contents = body.messages.slice(-20).map((message) => ({
      role: message.role === "model" ? "model" : "user",
      parts: [{ text: String(message.parts?.[0]?.text || "").slice(0, 12000) }]
    })).filter(item => item.parts[0].text.trim());

    const apiResponse = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: "You are OUS AI, a helpful, accurate, multilingual assistant. Reply in the language used by the user unless they request another language. Always produce clean, polished Markdown that is easy to read on a phone. Use a short descriptive heading when useful, short paragraphs, and properly separated numbered or bulleted lists. Put each list item on its own line and leave a blank line before and after lists and headings. Use **bold** only for short labels or key phrases. Never output malformed Markdown, stray asterisks, duplicated punctuation, broken numbering, or long unbroken walls of text. Keep numbered lists sequential starting at 1 unless the user explicitly requests another numbering scheme. Use tables only when they genuinely improve comparison; otherwise use bullets. For Arabic, write natural, clear Arabic with correct right-to-left phrasing. Organize long answers into sections and finish with a concise useful conclusion when appropriate." }] },
          contents,
          generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
        })
      }
    );

    const result = await apiResponse.json();
    if (!apiResponse.ok) {
      const message = result.error?.message || "The Gemini API request failed.";
      return json(apiResponse.status === 429 ? 429 : 502, { error: message });
    }
    const reply = result.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
    if (!reply) return json(502, { error: "The AI returned an empty response. Please try again." });
    return json(200, { reply });
  } catch (error) {
    return json(500, { error: "Server error while contacting the AI service." });
  }
};

export const config = { path: "/.netlify/functions/chat" };
