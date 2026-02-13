// Provider models configuration
export const PROVIDERS = {
  GEMINI: "gemini",
  GROQ: "groq",
} as const;

export type Provider = (typeof PROVIDERS)[keyof typeof PROVIDERS];

export const PROVIDER_MODELS: Record<Provider, string[]> = {
  [PROVIDERS.GEMINI]: [
    "gemini-2.0-flash",
    "gemini-3-flash-preview",
    "gemini-1.5-flash",
    "gemini-1.0-pro",
  ],
  [PROVIDERS.GROQ]: [
    "mixtral-8x7b-32768",
    "llama-3.1-70b-versatile",
    "llama-3.1-8b-instant",
    "gemma-7b-it",
  ],
};

export interface ApiKeyConfig {
  provider: Provider | "";
  model: string;
  apiKey: string;
}

export interface TestResponse {
  valid: boolean;
  message: string;
  error?: string;
}

function extractErrorMessage(payload: unknown): string {
  if (!payload) return "Unknown error";
  if (typeof payload === "string") return payload;

  if (Array.isArray(payload)) {
    return payload
      .map((item) => extractErrorMessage(item))
      .filter(Boolean)
      .join("; ");
  }

  if (typeof payload === "object") {
    const obj = payload as Record<string, unknown>;

    if (typeof obj.detail === "string") return obj.detail;
    if (Array.isArray(obj.detail)) {
      return obj.detail
        .map((item) => {
          if (typeof item === "string") return item;
          if (item && typeof item === "object") {
            const detailObj = item as Record<string, unknown>;
            if (typeof detailObj.msg === "string") return detailObj.msg;
            return JSON.stringify(detailObj);
          }
          return String(item);
        })
        .join("; ");
    }

    if (typeof obj.error === "string") return obj.error;
    if (typeof obj.message === "string") return obj.message;

    return JSON.stringify(obj);
  }

  return String(payload);
}

// Test API key by making request to FastAPI backend
export async function testApiKey(
  provider: Provider,
  model: string,
  apiKey: string
): Promise<TestResponse> {
  try {
    const response = await fetch("http://127.0.0.1:8000/test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        provider,
        model_name: model,
        api_key: apiKey,
        prompt: "Hello, world!",
      }),
    });

    const rawText = await response.text();
    let data: unknown = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = rawText;
    }

    if (response.ok) {
      return {
        valid: true,
        message:
          (data && typeof data === "object" &&
            typeof (data as Record<string, unknown>).message === "string"
            ? ((data as Record<string, unknown>).message as string)
            : "API key is valid!"),
      };
    } else {
      return {
        valid: false,
        message: "API key validation failed",
        error: extractErrorMessage(
          data && typeof data === "object"
            ? (data as Record<string, unknown>).detail ??
                (data as Record<string, unknown>).error ??
                data
            : data
        ),
      };
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return {
      valid: false,
      message: "Failed to test API key",
      error: errorMessage,
    };
  }
}
