export type AiAssistTask =
  | 'headlines'
  | 'proofread'
  | 'summary'
  | 'seo'
  | 'translate';

export interface AiSeoResult {
  seoTitle?: string;
  seoDescription?: string;
  slug?: string;
  focusKeyword?: string;
  tags?: string[];
}

export interface AiAssistResponse {
  ok: boolean;
  unavailable?: boolean;
  task?: AiAssistTask;
  result?: string | AiSeoResult;
  error?: string;
}

const AI_UNAVAILABLE_MESSAGE =
  'AI न्यूज़ असिस्टेंट सेवा फिलहाल अस्थायी रूप से उपलब्ध नहीं है। Firebase Hosting (Spark प्लान) पर सुरक्षित सर्वर-साइड AI बैकएंड कॉन्फ़िगर नहीं है। भविष्य में सुरक्षित HTTPS AI बैकएंड (VITE_AI_ASSISTANT_ENDPOINT) जोड़ते ही यह सुविधा स्वतः सक्रिय हो जाएगी।';

function getConfiguredEndpoint(): string | null {
  const raw = (import.meta.env.VITE_AI_ASSISTANT_ENDPOINT as string | undefined)?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isAiAssistantConfigured(): boolean {
  return Boolean(getConfiguredEndpoint());
}

export function getAiUnavailableNotice(): string {
  return AI_UNAVAILABLE_MESSAGE;
}

/**
 * Pluggable AI News Assistant client.
 * Never embeds API keys in the browser and never returns fake responses.
 * Connects only to an explicitly configured external HTTPS backend endpoint (VITE_AI_ASSISTANT_ENDPOINT).
 */
export async function requestAiAssist(payload: {
  task: AiAssistTask;
  title?: string;
  text: string;
}): Promise<AiAssistResponse> {
  const endpoint = getConfiguredEndpoint();
  if (!endpoint) {
    return {
      ok: false,
      unavailable: true,
      error: AI_UNAVAILABLE_MESSAGE,
    };
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        unavailable: true,
        error: AI_UNAVAILABLE_MESSAGE,
      };
    }

    const data = (await res.json()) as AiAssistResponse;
    if (!res.ok) {
      return {
        ok: false,
        error: data.error || 'AI बैकएंड सेवा से उत्तर प्राप्त नहीं हो सका।',
      };
    }
    return {
      ok: true,
      task: payload.task,
      result: data.result,
    };
  } catch {
    return {
      ok: false,
      unavailable: true,
      error:
        'AI बैकएंड सेवा से संपर्क नहीं हो सका। कृपया बाद में प्रयास करें या बैकएंड कॉन्फ़िगरेशन जांचें।',
    };
  }
}
