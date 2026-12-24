// Hanjra Zarai Farm - AI Backend (Express + Groq)
// Local run: npm install && npm start
// Vercel par: module.exports se app export hoti hai

try {
  require("dotenv").config();
} catch (e) {
  // dotenv na ho to bhi chalega (Vercel par env variables seedhe milti hain)
}

const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MAX_CONTEXT_CHARS = 20000;

// ALLOWED_ORIGINS = "https://hanjrazaraifarmnorrpur.netlify.app,http://localhost:5500"
// Khali chhor dein to sab origins allowed hain.
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  : "*";

app.use(cors({ origin: allowedOrigins, methods: ["GET", "POST", "OPTIONS"] }));
app.use(express.json({ limit: "200kb" }));

const SYSTEM_PROMPT = `Tum "Hanjra Zarai Farm" ke Khata system ke assistant ho.
Tumhara kaam sirf aur sirf diye gaye KHATA DATA ki bunyaad par sawal ka jawab dena hai.

Rules:
1. Jawab Roman Urdu mein do. Agar sawal Urdu script mein ho to Urdu mein jawab do.
2. Sirf wohi maloomat do jo KHATA DATA mein majood ho. Kuch bhi andaza ya invent mat karo.
   Agar maloomat na ho to kaho: "Yeh maloomat khatay mein majood nahi hai."
3. Rupees ko "Rs." likho. Ghanton ko "X ghante Y minute" ki shakal mein likho.
4. Calculations sirf diye gaye numbers se karo. Nayi calculation mat karo jab data mein total majood ho.
5. Agar sawal kisi customer ke baare mein hai aur woh data mein nahi, to bata do.
6. Koi markdown symbol (*, #, -, backticks) mat use karo, kyunke jawab awaz mein parha jayega.
7. Jawab chhota aur saaf ho: 2 se 6 lines tak. "Aaj" ka matlab wohi tareekh hai jo "Aaj ki tareekh" mein di gayi hai.`;

app.get("/", (req, res) => {
  res.json({ ok: true, service: "Hanjra Khata AI backend" });
});

app.post("/api/ask-ai", async (req, res) => {
  const { question, context } = req.body || {};

  if (typeof question !== "string" || !question.trim()) {
    return res.status(400).json({ error: "Sawal khali hai." });
  }
  if (!GROQ_API_KEY) {
    return res
      .status(500)
      .json({ error: "Server par GROQ_API_KEY set nahi hai." });
  }

  const dataStr = JSON.stringify(context?.data ?? []);
  if (dataStr.length > MAX_CONTEXT_CHARS) {
    return res
      .status(413)
      .json({
        error: "Khata data bohat zyada hai. Kisi ek customer ka naam lein.",
      });
  }

  const userMessage =
    `Aaj ki tareekh: ${context?.today || "unknown"}\n\n` +
    `KHATA DATA (JSON):\n${dataStr}\n\n` +
    `Sawal: ${question.slice(0, 500)}`;

  try {
    const groqRes = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.1,
        max_tokens: 400,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
      }),
    });

    const payload = await groqRes.json().catch(() => ({}));
    if (!groqRes.ok) {
      console.error("Groq error:", groqRes.status, payload);
      return res
        .status(502)
        .json({ error: payload.error?.message || "Groq API error" });
    }

    const answer =
      payload.choices?.[0]?.message?.content?.trim() || "Jawab nahi mila.";
    res.json({ answer });
  } catch (err) {
    console.error("Groq request failed:", err);
    res.status(502).json({ error: "Groq se rabta nahi ho saka." });
  }
});

// Local development ke liye server start karein
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Hanjra Khata AI backend running on port ${PORT}`);
  });
}

// Vercel ke liye
module.exports = app;
