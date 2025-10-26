
import { NextRequest, NextResponse } from 'next/server';
import type { MessagePart } from '@/lib/types';

export const runtime = 'edge';

// Converts our MessagePart[] to Gemini's content format
const transformToGemini = (messages: {role: 'user' | 'assistant', content: MessagePart[]}[]) => {
  const geminiMessages: any[] = [];
  let lastRole: string | null = null;
  
  messages.forEach(msg => {
    const currentRole = msg.role === 'assistant' ? 'model' : 'user';

    // Gemini requires alternating user/model roles. If the role is the same as the last,
    // merge the content. This is a simplification and might not be perfect for all cases.
    if (currentRole === lastRole && geminiMessages.length > 0) {
       const lastMessage = geminiMessages[geminiMessages.length - 1];
       msg.content.forEach(part => {
          if (part.type === 'text') {
            const existingTextPart = lastMessage.parts.find((p: any) => 'text' in p);
            if (existingTextPart) {
              existingTextPart.text += `\n${part.text}`;
            } else {
              lastMessage.parts.push({ text: part.text });
            }
          } else if (part.type === 'image') {
            lastMessage.parts.push({
              inline_data: { mime_type: part.source.mediaType, data: part.source.data }
            });
          }
       });
    } else {
        const parts = msg.content.map(part => {
            if (part.type === 'text') {
                return { text: part.text };
            }
            if (part.type === 'image') {
                return {
                    inline_data: {
                        mime_type: part.source.mediaType,
                        data: part.source.data,
                    },
                };
            }
            return null;
        }).filter(Boolean);

        if (parts.length > 0) {
            geminiMessages.push({ role: currentRole, parts });
            lastRole = currentRole;
        }
    }
  });
  return geminiMessages;
};

// Converts our MessagePart[] to the standard OpenAI/OpenRouter format
const transformToStandard = (messages: {role: 'user' | 'assistant', content: MessagePart[]}[]) => {
  return messages.map(msg => {
    // Standard API only supports a single string content for now.
    // We'll concatenate text parts and ignore images for non-vision models.
    const content = msg.content
      .filter(part => part.type === 'text')
      .map(part => (part as { type: 'text', text: string }).text)
      .join('\n');
    return {
      role: msg.role,
      content: content,
    };
  }).filter(msg => msg.content); // filter out messages that became empty (e.g. image-only messages)
}

const streamGeminiResponse = () => {
  return new TransformStream({
    async transform(chunk, controller) {
      const chunkStr = new TextDecoder().decode(chunk);
      // Gemini's streaming API (streamGenerateContent with alt=sse) sends SSE-like chunks.
      // They look like: data: {"candidates": [{"content": {"parts": [{"text": "some text"}]...}}
      const lines = chunkStr.split('\n');
      for (const line of lines) {
        if (line.trim().startsWith('data:')) {
          const jsonStr = line.trim().substring(5);
          try {
            const parsed = JSON.parse(jsonStr);
            const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) {
              controller.enqueue(new TextEncoder().encode(text));
            }
          } catch (e) {
            // Ignore parsing errors for partial chunks
          }
        }
      }
    },
  });
};

const streamGenericSSE = (controller: ReadableStreamDefaultController, line: string) => {
    if (line.trim().startsWith('data: ')) {
        const dataStr = line.trim().substring(6);
        if (dataStr.trim() === '[DONE]') {
            controller.close();
            return;
        }
        try {
            const parsed = JSON.parse(dataStr);
            const content = parsed.choices[0]?.delta?.content;
            if (content) {
                // For generic SSE, we need to encode the string content back to a Uint8Array
                controller.enqueue(new TextEncoder().encode(content));
            }
        } catch (e) {
            console.error("Error parsing stream chunk:", dataStr, e);
        }
    }
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages, model, stream, provider } = body;
    const authHeader = req.headers.get('Authorization');

    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authorization header is missing' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }
    const apiKey = authHeader.split(' ')[1];

    let apiUrl: string;
    let apiProvider: string = provider;
    
    switch (provider) {
        case 'openrouter':
            apiUrl = "https://openrouter.ai/api/v1/chat/completions";
            break;
        case 'a4f':
            apiUrl = "https://api.a4f.co/v1/chat/completions";
            break;
        case 'openai':
            apiUrl = "https://api.openai.com/v1/chat/completions";
            break;
        case 'gemini':
            // Gemini is handled separately
            break;
        default:
            return new Response(JSON.stringify({ error: 'Invalid provider' }), { status: 400 });
    }

    if (provider === 'gemini') {
        const endpoint = stream ? 'streamGenerateContent' : 'generateContent';
        const streamQuery = stream ? 'alt=sse' : '';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:${endpoint}?key=${apiKey}&${streamQuery}`;
        
        const geminiResponse = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: transformToGemini(messages) }),
        });

        if (!geminiResponse.ok) {
            const errorText = await geminiResponse.text();
            return new Response(JSON.stringify({ error: 'Gemini API error', details: errorText }), { status: geminiResponse.status, headers: { 'Content-Type': 'application/json' } });
        }
        
        if (stream && geminiResponse.body) {
            return new Response(geminiResponse.body.pipeThrough(streamGeminiResponse()), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        } else {
            const data = await geminiResponse.json();
            const content = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
            // Shape this like the OpenRouter response for client consistency
            const formattedResponse = { choices: [{ message: { content } }] };
            return new Response(JSON.stringify(formattedResponse), { headers: { 'Content-Type': 'application/json' } });
        }
    } else { // Handle OpenRouter, OpenAI, and A4F
        // These providers generally don't support multimodal inputs in the standard chat completions API
        // So we transform the message format to be string-based.
        const standardMessages = transformToStandard(messages);

        const response = await fetch(apiUrl!, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${apiKey}`,
            },
            body: JSON.stringify({ model, messages: standardMessages, stream }),
        });
          
        if (!response.ok) {
            const errorText = await response.text();
            return new Response(JSON.stringify({ error: `${apiProvider} API error`, details: errorText }), { status: response.status, headers: { 'Content-Type': 'application/json' } });
        }
    
        if (stream && response.body) {
            const readableStream = new ReadableStream({
              async start(controller) {
                const reader = response.body!.getReader();
                const decoder = new TextDecoder();
                let buffer = '';
    
                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  
                  buffer += decoder.decode(value, { stream: true });
                  const lines = buffer.split('\n');
                  buffer = lines.pop() || '';
    
                  for (const line of lines) {
                    if (line.trim().startsWith('data:')) {
                       streamGenericSSE(controller, line);
                    }
                  }
                }
                controller.close();
              },
            });
            return new Response(readableStream, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        } else {
            const data = await response.json();
            return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
        }
    }

  } catch (error) {
    console.error(error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return new Response(JSON.stringify({ error: 'Internal Server Error', details: errorMessage }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
}
