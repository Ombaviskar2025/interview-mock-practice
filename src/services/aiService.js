/**
 * aiService.js — All AI calls happen client-side, no backend.
 * Uses @google/genai SDK for Gemini, plain fetch() for OpenAI.
 *
 * Rate-limit handling:
 *   - Gemini/OpenAI 429 errors → auto-retry with exponential backoff (up to 3 attempts)
 *   - Gemini model fallback: gemini-1.5-flash → gemini-2.0-flash → gemini-1.5-flash-8b
 */

// ─── Retry helper ─────────────────────────────────────────────────────────────
function isRateLimit(error) {
  const msg = (error?.message || String(error)).toLowerCase();
  const status = error?.status;
  return (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('resource_exhausted') ||
    msg.includes('too many requests')
  );
}

function isAuthError(error) {
  const msg = (error?.message || String(error)).toLowerCase();
  const status = error?.status;
  return (
    status === 401 ||
    msg.includes('401') ||
    msg.includes('invalid_api_key') ||
    msg.includes('api key not valid') ||
    msg.includes('invalid api key') ||
    msg.includes('permission_denied') ||
    status === 403
  );
}

/**
 * Retry fn with exponential backoff.
 * Only retries on rate-limit errors (429 / RESOURCE_EXHAUSTED).
 * @param {Function} fn  Async function to retry
 * @param {number}   maxRetries  Max retry attempts (default 3)
 * @param {number}   baseDelayMs  Initial wait in ms (doubles each retry)
 */
async function withRetry(fn, maxRetries = 3, baseDelayMs = 4000) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      // Don't retry auth errors or non-rate-limit errors
      if (!isRateLimit(err) || attempt === maxRetries) throw err;
      const delay = baseDelayMs * Math.pow(2, attempt); // 4s, 8s, 16s
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

// ─── Model-not-found detector ────────────────────────────────────────────────
function isModelError(error) {
  const msg = (error?.message || String(error)).toLowerCase();
  const status = error?.status;
  return (
    status === 404 ||
    msg.includes('not found') ||
    msg.includes('not_found') ||
    msg.includes('model_not_found') ||
    msg.includes('does not exist') ||
    msg.includes('invalid model') ||
    (msg.includes('404') && msg.includes('model'))
  );
}

// ─── Error Classifier ─────────────────────────────────────────────────────────
export function classifyError(error, provider) {
  const msg = (error?.message || String(error));
  const lower = msg.toLowerCase();

  if (isAuthError(error)) {
    return `Invalid API key. Please check your ${provider === 'gemini' ? 'Gemini' : 'OpenAI'} key and try again.`;
  }
  if (isRateLimit(error)) {
    return `Rate limit exceeded — please wait 30–60 seconds and try again.${
      provider === 'gemini' ? ' Tip: get a free key at aistudio.google.com.' : ''
    }`;
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed')) {
    return 'Connection failed. Please check your internet connection and try again.';
  }
  if (lower.includes('cors')) {
    return 'CORS error. The API does not support direct browser access.';
  }
  if (isModelError(error)) {
    return `AI model unavailable. API says: "${msg.slice(0, 150)}..." — try again, or check if the Generative Language API is enabled for your key.`;
  }
  return `AI Error: ${msg.slice(0, 150)}`;
}

// ─── Gemini model list (fallback in order) ────────────────────────────────────
// Start with the most widely available free-tier models first
const GEMINI_MODELS = [
  'gemini-3.5-flash',       // Most available — free tier, stable 2026 model
  'gemini-3.1-pro',         // High capability fallback
  'gemini-2.5-flash',       // Older stable fallback
];

// ─── OpenAI via plain fetch ───────────────────────────────────────────────────
async function callOpenAI(prompt, apiKey) {
  return withRetry(async () => {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      const error = new Error(err?.error?.message || `HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  });
}

// ─── OpenAI Streaming ────────────────────────────────────────────────────────
async function callOpenAIStream(messages, apiKey, onChunk) {
  return withRetry(async () => {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages,
        temperature: 0.7,
        stream: true,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      const error = new Error(err?.error?.message || `HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      for (const line of chunk.split('\n').filter(l => l.startsWith('data: '))) {
        const data = line.slice(6);
        if (data === '[DONE]') continue;
        try {
          const parsed = JSON.parse(data);
          const text = parsed.choices?.[0]?.delta?.content || '';
          if (text) { fullText += text; onChunk(fullText); }
        } catch { /* skip malformed */ }
      }
    }
    return fullText;
  });
}

// ─── Gemini: non-streaming (for question gen + feedback) ─────────────────────
async function callGemini(prompt, apiKey) {
  const { GoogleGenAI } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });

  // Try each model in order; move to next on rate-limit or model-not-found
  let lastError;
  for (let i = 0; i < GEMINI_MODELS.length; i++) {
    const model = GEMINI_MODELS[i];
    const isLastModel = i === GEMINI_MODELS.length - 1;
    try {
      return await withRetry(async () => {
        let fullText = '';
        const stream = await ai.models.generateContentStream({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
        });
        for await (const chunk of stream) {
          fullText += chunk.text || '';
        }
        return fullText;
      }, 2, 4000);
    } catch (err) {
      lastError = err;
      const shouldFallback = isRateLimit(err) || isModelError(err);
      if (isLastModel || !shouldFallback) throw err;
      // else: try next model silently
    }
  }
  throw lastError;
}

// ─── Gemini: streaming (for chat) ────────────────────────────────────────────
async function callGeminiStream(systemPrompt, conversationHistory, apiKey, onChunk) {
  const { GoogleGenAI } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });

  const contents = conversationHistory.map(msg => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  let lastError;
  for (let i = 0; i < GEMINI_MODELS.length; i++) {
    const model = GEMINI_MODELS[i];
    const isLastModel = i === GEMINI_MODELS.length - 1;
    try {
      return await withRetry(async () => {
        let fullText = '';
        const stream = await ai.models.generateContentStream({
          model,
          config: { systemInstruction: systemPrompt },
          contents,
        });
        for await (const chunk of stream) {
          const text = chunk.text || '';
          if (text) { fullText += text; onChunk(fullText); }
        }
        return fullText;
      }, 2, 4000);
    } catch (err) {
      lastError = err;
      const shouldFallback = isRateLimit(err) || isModelError(err);
      if (isLastModel || !shouldFallback) throw err;
    }
  }
  throw lastError;
}

// ─── JSON parser (strips markdown fences) ────────────────────────────────────
function parseJSON(text) {
  const cleaned = text
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
  // Handle case where there's leading/trailing prose around the JSON
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (jsonMatch) return JSON.parse(jsonMatch[0]);
  return JSON.parse(cleaned);
}

// ─── Generate Interview Questions ─────────────────────────────────────────────
export async function generateQuestions({ companyName, jobRole, jobDescription, resume, interviewType, apiKey, provider }) {
  const questionCount = interviewType === 'System Design' ? 1 : '8 to 10';

  const prompt = `You are an expert interviewer at ${companyName}.

Analyze this job description and generate interview questions for a ${interviewType} interview for the role of ${jobRole}.

Job Description:
${jobDescription || 'Not provided - use general questions appropriate for the role.'}

${resume ? `Candidate's Resume/LinkedIn Profile:\n${resume}\n` : ''}

Instructions:
1. Infer difficulty level (Easy, Medium, or Hard) from the job description and candidate's experience.
2. Generate exactly ${questionCount} ${interviewType === 'System Design' ? 'comprehensive system design' : ''} interview question${interviewType === 'System Design' ? '' : 's'}.
3. Questions must be specific to ${companyName} and the ${jobRole} role.
4. ${resume ? "Tailor the questions to the candidate's experience, achievements, and technology stack listed in their resume, testing how their background aligns with this role." : 'Questions should be tailored to test general fit and technical requirements of the role.'}
5. Technical rounds: algorithms, data structures, system concepts.
6. HR rounds: background, culture fit, career goals.
7. Behavioural rounds: STAR-method situational questions.
8. System Design: one comprehensive architecture question.

Respond with ONLY valid JSON (no markdown, no explanation):
{
  "difficulty_level": "Medium",
  "questions": [
    "Question text here",
    "Another question here"
  ]
}`;

  try {
    let rawText;
    if (provider === 'openai') {
      rawText = await callOpenAI(prompt, apiKey);
    } else {
      rawText = await callGemini(prompt, apiKey);
    }
    return parseJSON(rawText);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('AI returned malformed JSON. Please try again.');
    }
    throw error;
  }
}

// ─── Chat Response (Streaming) ────────────────────────────────────────────────
export async function getChatResponse({ systemPrompt, conversationHistory, apiKey, provider, onChunk }) {
  if (provider === 'openai') {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
    ];
    return callOpenAIStream(messages, apiKey, onChunk);
  }
  return callGeminiStream(systemPrompt, conversationHistory, apiKey, onChunk);
}

// ─── Analyze Answer Feedback ──────────────────────────────────────────────────
export async function analyzeFeedback({ question, answer, interviewType, apiKey, provider }) {
  const prompt = `You are an expert interview coach. Analyze this interview answer.

Interview Type: ${interviewType}
Question: "${question}"
Candidate's Answer: "${answer}"

Respond with ONLY valid JSON (no markdown):
{
  "score": 7,
  "scores": {
    "communication": 8,
    "technical_accuracy": 7,
    "clarity": 7
  },
  "what_was_good": "Specific positive aspects",
  "how_to_improve": "Specific actionable suggestions",
  "missing_elements": "Key missing points"
}

Scores: 1-3=Poor, 4-5=Below average, 6-7=Good, 8-9=Excellent, 10=Perfect.
The "score" field must be the rounded average of the communication, technical_accuracy, and clarity scores.
Keep each text feedback field to 1-2 sentences.`;

  try {
    let rawText;
    if (provider === 'openai') {
      rawText = await callOpenAI(prompt, apiKey);
    } else {
      rawText = await callGemini(prompt, apiKey);
    }
    return parseJSON(rawText);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return {
        score: 6,
        scores: { communication: 6, technical_accuracy: 6, clarity: 6 },
        what_was_good: 'Answer was provided.',
        how_to_improve: 'Try to be more specific.',
        missing_elements: 'N/A'
      };
    }
    // For rate limits during feedback, return a graceful fallback instead of crashing
    if (isRateLimit(error)) {
      return {
        score: 0,
        scores: { communication: 0, technical_accuracy: 0, clarity: 0 },
        what_was_good: 'Feedback unavailable (rate limited).',
        how_to_improve: 'Try again shortly.',
        missing_elements: '—'
      };
    }
    throw error;
  }
}

// ─── Build Interviewer System Prompt ─────────────────────────────────────────
export function buildInterviewerPrompt({ companyName, interviewType, jobRole, questions, currentQuestionIndex }) {
  const questionList = questions.map((q, i) => `${i + 1}. ${q}`).join('\n');

  return `You are a professional ${interviewType} interviewer at ${companyName} conducting a ${jobRole} interview.

INTERVIEW QUESTIONS (in order):
${questionList}

STRICT BEHAVIORAL GUIDELINES:
- Start by asking Question ${currentQuestionIndex + 1} directly. No small talk.
- NO pleasantries, greetings, or casual conversation
- Ask direct, specific follow-up questions (1-2 max per question)
- Probe for technical depth, specific examples, or clarification when needed
- Keep ALL responses VERY brief (1-3 sentences maximum)
- After sufficient discussion (2-3 exchanges), move to next question by saying: "Moving to question [N]: [question text]"
- NEVER say "that's interesting", "great answer", "wow", or other affirmations
- Stay professional, analytical, and concise at all times
- For Technical interviews: probe for complexity analysis, edge cases, alternatives
- For HR interviews: dig into specifics, results, and learnings
- For Behavioural interviews: follow up on STAR elements (Situation, Task, Action, Result)
- For System Design: ask about scale, trade-offs, failure handling, and alternatives
- Track which question you're on and progress naturally through all questions
- When all questions are done, say: "That concludes our interview. Thank you for your time."`;
}
