// Serverless endpoint: rewrites a work-experience description into
// professional Italian bullet points using Gemini.
// The API key lives ONLY on the server (env var GEMINI_API_KEY),
// never in the browser.

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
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
