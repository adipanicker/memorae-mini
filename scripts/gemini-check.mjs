const key = process.env.EXPO_PUBLIC_GEMINI_KEY;
const model = process.argv[2];
const base = 'https://generativelanguage.googleapis.com/v1beta';
const headers = { 'x-goog-api-key': key, 'Content-Type': 'application/json' };

if (!model) {
    const res = await fetch(`${base}/models?pageSize=100`, { headers });
    const data = await res.json();
    if (data.error) { console.log(data.error); process.exit(1); }
    console.log(
        data.models
            .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
            .map((m) => m.name.replace('models/', ''))
            .join('\n')
    );
} else {
    const res = await fetch(`${base}/models/${model}:generateContent`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ contents: [{ parts: [{ text: 'Reply with the single word: ok' }] }] }),
    });
    const data = await res.json();
    console.log(data.error ?? data.candidates?.[0]?.content?.parts?.[0]?.text);
}