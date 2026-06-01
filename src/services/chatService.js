const fallbackPrompt =
  "You are a friendly AI assistant for a real-time web chat application.";

export async function generateAiReply(messages) {
  const model = process.env.OLLAMA_MODEL || "llama3.2";
  const temperature = Number(process.env.OLLAMA_TEMPERATURE || 0.7);
  const systemPrompt = process.env.AI_SYSTEM_PROMPT || fallbackPrompt;
  const baseUrl = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";

  const conversation = [
    {
      role: "system",
      content: systemPrompt
    },
    ...messages.map((message) => ({
      role: message.role,
      content: message.content
    }))
  ];

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: conversation,
      stream: false,
      options: {
        temperature
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Ollama request failed (${response.status}). ${errorText || "Check whether Ollama is running and the model is installed."}`
    );
  }

  const data = await response.json();
  const reply = data?.message?.content?.trim();

  if (!reply) {
    throw new Error(
      "Ollama returned an empty response. Check the model output and configuration."
    );
  }

  return reply;
}

export async function* streamAiReply(messages) {
  const model = process.env.OLLAMA_MODEL || "llama3.2";
  const temperature = Number(process.env.OLLAMA_TEMPERATURE || 0.7);
  const systemPrompt = process.env.AI_SYSTEM_PROMPT || fallbackPrompt;
  const baseUrl = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";

  const conversation = [
    {
      role: "system",
      content: systemPrompt
    },
    ...messages.map((message) => ({
      role: message.role,
      content: message.content
    }))
  ];

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: conversation,
      stream: true,
      options: {
        temperature
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Ollama request failed (${response.status}). ${errorText || "Check whether Ollama is running and the model is installed."}`
    );
  }

  if (!response.body) {
    throw new Error("Ollama did not return a readable response stream.");
  }

  const decoder = new TextDecoder();
  let buffer = "";

  for await (const chunk of response.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const cleanLine = line.trim();

      if (!cleanLine) {
        continue;
      }

      const data = JSON.parse(cleanLine);
      const content = data?.message?.content;

      if (content) {
        yield content;
      }
    }
  }

  buffer += decoder.decode();

  if (buffer.trim()) {
    const data = JSON.parse(buffer.trim());
    const content = data?.message?.content;

    if (content) {
      yield content;
    }
  }
}
