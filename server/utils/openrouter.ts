export const OPENROUTER_MODEL = "deepseek/deepseek-v3.2";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function callOpenRouter(
  messages: ChatMessage[],
  stream = false,
  model = OPENROUTER_MODEL,
): Promise<Response> {
  const config = useRuntimeConfig();
  const apiKey = config.openrouterApiKey;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY not configured");

  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "Essence - Feynman Learning",
      },
      body: JSON.stringify({
        model,
        messages,
        stream,
      }),
    },
  );

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenRouter error ${response.status}: ${err}`);
  }

  return response;
}

export async function callOpenRouterJSON(
  messages: ChatMessage[],
  model = OPENROUTER_MODEL,
): Promise<string> {
  const response = await callOpenRouter(messages, false, model);
  const data = (await response.json()) as {
    choices: { message: { content: string } }[];
  };
  return data.choices[0]?.message?.content ?? "";
}

