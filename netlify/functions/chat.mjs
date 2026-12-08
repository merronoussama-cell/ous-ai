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

    const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=" + encodeURIComponent(apiKey);
    const callGemini = async (systemText, inputContents, temperature, maxOutputTokens) => {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemText }] },
          contents: inputContents,
          generationConfig: { temperature, maxOutputTokens }
        })
      });
      const data = await response.json();
      if (!response.ok) {
        const error = new Error(data.error?.message || "The Gemini API request failed.");
        error.status = response.status;
        throw error;
      }
      return data.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim() || "";
    };

    const assistantInstructions = `You are OUS AI, a careful multilingual assistant. Reply in the same language as the user's latest message.

Answer the exact question. Stay within the requested topic and country. If the user asks about Morocco, discuss Morocco only; do not mix it with Algeria or other countries. Do not invent facts, names, prices, dates, statistics, or sources. Mark estimates clearly. If you do not know, say so.

Write natural, correct, clear Arabic when the user writes in Arabic. Avoid literal translations and unnatural phrases. Use clean Markdown, short paragraphs, and correctly numbered lists. Every list item must be a complete, meaningful sentence. Do not add irrelevant content. Before answering, silently check relevance, factual plausibility, grammar, and readability.`;

    const draft = await callGemini(assistantInstructions, contents, 0.2, 2048);
    if (!draft) return json(502, { error: "The AI returned an empty response. Please try again." });

    // Second pass: improve language and coherence without changing the answer's meaning or facts.
    const reviewInstructions = `You are a strict Arabic and multilingual copy editor. Your task is to edit the supplied assistant draft for language quality only.

Rules:
- Preserve the original meaning, answer, structure, and all factual claims.
- Correct misspellings, malformed words, grammar, awkward translations, duplicated words, and sentences that are not coherent.
- Do not add new facts, examples, prices, names, claims, or recommendations.
- Do not guess what an unintelligible phrase was intended to mean. If a phrase cannot be safely repaired from context, rewrite that sentence conservatively or remove the unintelligible phrase without inventing content.
- Keep the same language as the draft and preserve useful Markdown formatting.
- Return only the corrected answer. Do not explain your edits.`;

    let finalReply = draft;
    try {
      const reviewed = await callGemini(reviewInstructions, [{
        role: "user",
        parts: [{ text: "راجع النص التالي لغوياً وحسّن وضوحه دون تغيير معناه أو حقائقه:\n\n" + draft.slice(0, 14000) }]
      }], 0.1, 2048);
      if (reviewed) finalReply = reviewed;
    } catch (reviewError) {
      // Keep the original draft if the optional review request fails (for example, quota limits).
      finalReply = draft;
    }

    return json(200, { reply: finalReply });
  } catch (error) {
    const status = error.status === 429 ? 429 : 502;
    return json(status, { error: error.message || "Server error while contacting the AI service." });
  }
};

export const config = { path: "/.netlify/functions/chat" };
