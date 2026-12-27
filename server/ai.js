const KEY = process.env.GEMINI_API_KEY || "";
const MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

function hasAI() { return !!KEY; }

function keywordParse(text) {
  const t = String(text || "").toLowerCase().trim();
  if (/^(approve|yes|ok|allow|paid)\b/.test(t)) return { action: "approve" };
  if (/^(reject|no|nope|deny|block|don'?t)\b/.test(t)) return { action: "reject" };
  return { action: "buy", keyword: t };
}

const PROMPT = [
  "You read one message from a hostel student to a shopping assistant.",
  "Answer only with JSON, no markdown:",
  '{"action":"buy"|"approve"|"reject"|"chat","keyword":"short words from the request","reply":"one short friendly sentence"}',
  "Use approve when the message says yes to a waiting buy, reject when it says no.",
  "Available items: study lamp, notebook set, kurta, wireless headphones, gaming keyboard, gaming mouse.",
  "Do not talk about money rules. The permit rules decide the money."
].join(" ");

async function askGemini(text, permit) {
  if (!KEY) return null;
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent?key=" + KEY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: PROMPT + "\nPermit owner: " + permit.student + ". Parent: " + permit.parent + ".\nMessage: " + text }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json", maxOutputTokens: 200 }
      })
    });
    if (!res.ok) return null;
    const data = await res.json();
    const raw = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
    if (!raw) return null;
    const j = JSON.parse(raw);
    if (!j || !j.action) return null;
    return { action: j.action, keyword: j.keyword || text, reply: j.reply || "" };
  } catch (e) {
    return null;
  }
}

module.exports = { askGemini, keywordParse, hasAI };
