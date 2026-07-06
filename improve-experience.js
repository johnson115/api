// Serverless endpoint: rewrites a work-experience description into
// professional Italian bullet points using Gemini.
// The API key lives ONLY on the server (env var GEMINI_API_KEY),
// never in the browser.

// The frontend lives on a different origin than this API, so we must send
// CORS headers or the browser will block the request. Add every origin your
// frontend is served from (local dev + production domain).
const ALLOWED_ORIGINS = [
    'http://127.0.0.1:5500',
    'http://localhost:5500',
    'https://cvpresto.amennoomen.com',
    'https://www.cvpresto.amennoomen.com',
];

function applyCors(req, res) {
    const origin = req.headers.origin;
    if (origin && ALLOWED_ORIGINS.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
    } else {
        res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
}

export default async function handler(req, res) {
    // 1. Always apply CORS headers first
    applyCors(req, res);

    // 2. Handle Browser preflight OPTIONS request immediately
    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    // 3. Reject anything that isn't a POST request cleanly
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed. Please use a POST request from the application.' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return res.status(500).json({ error: 'GEMINI_API_KEY not configured' });
    }

    try {
        const { description = '', role = '', desiredJob = '' } = req.body || {};

        if (!description.trim()) {
            return res.status(400).json({ error: 'Missing description' });
        }

        const contextLine = desiredJob && desiredJob !== role
            ? `The user is seeking a job as: "${desiredJob}".`
            : '';

        const prompt = `
You are an expert Italian CV writer and HR recruiter. Your only task is to rewrite the work description provided below into professional Italian bullet points suitable for an ATS-friendly CV.

IMPORTANT RULES:
1. The job title / occupation is: "${role}". This is FINAL. Do NOT change it, do NOT invent a different profession.
2. Rewrite ONLY the description. Do NOT generate responsibilities unrelated to "${role}".
3. Stay 100% faithful to what the user actually described. Never add invented duties.
4. The output must be in professional Italian ONLY, regardless of the input language.
5. Write between 3 and 5 bullet points. Each must start with a strong Italian action phrase.
6. Avoid generic or vague sentences. Avoid AI-style writing. Sound like a real Italian recruiter.
${contextLine}

Work description to rewrite:
"""${description}"""

Return ONLY a JSON object with this exact schema:
{
  "bullets": [
    "string",
    "string"
  ]
}
No markdown. No explanations. Valid JSON only.
`;

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { responseMimeType: 'application/json' }
                })
            }
        );

        if (!response.ok) {
            throw new Error(`Gemini API error: ${response.status}`);
        }

        const data = await response.json();
        const raw = data.candidates[0].content.parts[0].text;
        const parsed = JSON.parse(raw);
        const bullets = (parsed.bullets || []).map(b =>
            b.trim().startsWith('\u2022') ? b.trim() : `\u2022 ${b.trim()}`
        );

        return res.status(200).json({ bullets: bullets.join('\n') });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
}