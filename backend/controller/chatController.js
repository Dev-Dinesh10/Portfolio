const SYSTEM_PROMPT = require("./resumePrompt");

const LANGUAGES = ["English", "Hindi", "Spanish", "French", "German", "Japanese", "Chinese", "Arabic"];
const MAX_QUESTION = 500; // characters in the visitor's question
const MAX_HISTORY_ITEM = 1500; // characters kept from each older message
const MAX_MESSAGES = 7;

const fail = (res, status, message) => res.status(status).json({ success: false, message });

const chat = async (req, res) => {
  const { messages, language } = req.body || {};

  if (!LANGUAGES.includes(language) || !Array.isArray(messages) || messages.length === 0) {
    return fail(res, 400, "Invalid chat request.");
  }

  const recent = messages.slice(-MAX_MESSAGES);
  const valid = recent.every(
    (m) => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string"
  );
  const last = recent[recent.length - 1];

  if (!valid || last.role !== "user" || !last.content.trim()) {
    return fail(res, 400, "Invalid chat request.");
  }
  if (last.content.length > MAX_QUESTION) {
    return fail(res, 400, `Please keep your question under ${MAX_QUESTION} characters.`);
  }
  if (!process.env.GROQ_API_KEY) {
    console.error("GROQ_API_KEY is not set");
    return fail(res, 500, "The assistant is not configured yet.");
  }

  const history = recent.map((m, i) => ({
    role: m.role,
    content:
      i === recent.length - 1
        ? `[LANGUAGE: ${language}]\n${m.content}`
        : m.content.slice(0, MAX_HISTORY_ITEM),
  }));

  // Stop the Groq request if the visitor leaves
  const controller = new AbortController();
  res.on("close", () => controller.abort());

  try {
    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        stream: true,
        reasoning_effort: "low",
        max_completion_tokens: 1024,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...history],
      }),
      signal: controller.signal,
    });

    if (!groqRes.ok) {
      console.error("Groq error:", groqRes.status, await groqRes.text());
      return groqRes.status === 429
        ? fail(res, 429, "The assistant is busy. Please try again shortly.")
        : fail(res, 502, "The assistant is unavailable. Please try again later.");
    }

    // Pass Groq's streamed reply straight to the browser
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    for await (const chunk of groqRes.body) res.write(chunk);
    res.end();
  } catch (err) {
    if (err.name === "AbortError") return;
    console.error("Chat error:", err);
    if (res.headersSent) return res.end();
    return fail(res, 500, "Something went wrong. Please try again.");
  }
};

module.exports = { chat };