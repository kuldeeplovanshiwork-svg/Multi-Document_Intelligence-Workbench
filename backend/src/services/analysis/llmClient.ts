import { ActiveAiProvider, env } from '../../config/env';
import { AppError } from '../../utils/errors';

export interface LlmJsonResponse {
  parsedJson: unknown;
  provider: Exclude<ActiveAiProvider, 'mock'>;
  model: string;
}

function stripJsonFences(rawText: string): string {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  // If a model adds brief prose around a JSON object, extract the outermost JSON object
  if (!cleaned.startsWith('{') && cleaned.includes('{') && cleaned.includes('}')) {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (end > start) {
      return cleaned.slice(start, end + 1);
    }
  }

  return cleaned;
}

async function fetchWithTransientRetry(
  url: string,
  init: RequestInit,
  label: string,
  maxRetries = 3
): Promise<Response> {
  let attempt = 0;
  while (true) {
    const start = Date.now();
    const response = await fetch(url, init);
    console.log(
      `[LLM] ${label} attempt=${attempt + 1} status=${response.status} (${Date.now() - start}ms)`
    );
    if ((response.status === 429 || response.status === 503) && attempt < maxRetries) {
      attempt += 1;
      const retryAfterSec = Number(response.headers.get('retry-after'));
      const waitMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? Math.min(Math.ceil(retryAfterSec * 1000) + 250, 12_000)
          : 1500 * attempt;
      console.warn(
        `[LLM] ${label} received HTTP ${response.status}; retrying in ${waitMs}ms...`
      );
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      continue;
    }
    return response;
  }
}

interface ChatCompletionOptions {
  provider: 'groq' | 'openai';
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
}

async function callOpenAiCompatibleChat(
  options: ChatCompletionOptions
): Promise<LlmJsonResponse> {
  const { provider, baseUrl, apiKey, model, systemPrompt, userPrompt } = options;
  const endpoint = `${baseUrl}/chat/completions`;
  const label = `${provider}:${model}`;

  console.log(
    `[LLM] Calling ${provider.toUpperCase()} model="${model}" (promptChars=${systemPrompt.length + userPrompt.length})`
  );

  const buildRequestInit = (useJsonResponseFormat: boolean): RequestInit => ({
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      ...(useJsonResponseFormat ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  let response = await fetchWithTransientRetry(
    endpoint,
    buildRequestInit(true),
    label
  );

  // Some models reject response_format=json_object with HTTP 400; retry once without it
  if (response.status === 400) {
    const errText = await response.text();
    if (/response_format|json_object/i.test(errText)) {
      console.warn(
        `[LLM] ${label} rejected response_format=json_object; retrying with prompt-only JSON`
      );
      response = await fetchWithTransientRetry(
        endpoint,
        buildRequestInit(false),
        `${label}:plain`
      );
    } else {
      throw new AppError(
        502,
        `${provider.toUpperCase()} API request failed (400): ${errText.slice(0, 300)}`
      );
    }
  }

  if (!response.ok) {
    const errBody = await response.text();
    throw new AppError(
      502,
      `${provider.toUpperCase()} API request failed (${response.status}): ${errBody.slice(0, 300)}`
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const text = data.choices?.[0]?.message?.content?.trim() ?? '';
  if (!text) {
    throw new AppError(502, `${provider.toUpperCase()} API returned an empty response.`);
  }

  try {
    return {
      parsedJson: JSON.parse(stripJsonFences(text)),
      provider,
      model,
    };
  } catch {
    console.error(
      `[LLM] ${label} returned invalid JSON. Raw preview: ${text.slice(0, 300)}`
    );
    throw new AppError(
      502,
      `${provider.toUpperCase()} API returned invalid JSON.`
    );
  }
}

export async function callStructuredLlm(
  provider: Exclude<ActiveAiProvider, 'mock'>,
  systemPrompt: string,
  userPrompt: string
): Promise<LlmJsonResponse> {
  if (provider === 'groq') {
    return callOpenAiCompatibleChat({
      provider: 'groq',
      baseUrl: env.groqBaseUrl,
      apiKey: env.groqApiKey,
      model: env.groqModel,
      systemPrompt,
      userPrompt,
    });
  }

  if (provider === 'openai') {
    return callOpenAiCompatibleChat({
      provider: 'openai',
      baseUrl: env.openaiBaseUrl,
      apiKey: env.openaiApiKey,
      model: env.openaiModel,
      systemPrompt,
      userPrompt,
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent`;

  console.log(
    `[LLM] Calling Gemini model="${env.geminiModel}" (promptChars=${systemPrompt.length + userPrompt.length})`
  );
  const response = await fetchWithTransientRetry(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.geminiApiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    },
    `gemini:${env.geminiModel}`
  );

  if (!response.ok) {
    const errBody = await response.text();
    throw new AppError(
      502,
      `Gemini API request failed (${response.status}): ${errBody.slice(0, 300)}`
    );
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim() ?? '';

  if (!text) {
    throw new AppError(502, 'Gemini API returned an empty response.');
  }

  try {
    return {
      parsedJson: JSON.parse(stripJsonFences(text)),
      provider: 'gemini',
      model: env.geminiModel,
    };
  } catch {
    throw new AppError(502, 'Gemini API returned invalid JSON.');
  }
}
