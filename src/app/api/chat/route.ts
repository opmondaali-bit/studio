import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';

// Helper to transform Gemini messages to a compatible format if needed
const transformGeminiMessages = (messages: any[]) => {
    return messages.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));
};

const streamGeminiResponse = (geminiStream: ReadableStream<Uint8Array>) => {
  return new ReadableStream({
    async start(controller) {
      const reader = geminiStream.getReader();
      const decoder = new TextDecoder();
      
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          const chunk = decoder.decode(value, { stream: true });
          // Gemini streaming format is different, it sends chunks of JSON-like data.
          // We need to parse it to extract the text.
          const lines = chunk.split('\n');
          for (const line of lines) {
            if (line.trim().startsWith('"text":')) {
              try {
                const textPart = line.substring(line.indexOf(':') + 1).replace(/"/g, '').replace(/,/g, '');
                if (textPart.trim()) {
                  controller.enqueue(textPart);
                }
              } catch (e) {
                 // Ignore parsing errors, it might be a partial chunk
              }
            }
          }
        }
      } catch (error) {
        controller.error(error);
      } finally {
        controller.close();
      }
    }
  });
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

    if (provider === 'openrouter') {
      const openRouterResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model, messages, stream }),
      });
      
      if (!openRouterResponse.ok) {
          const errorText = await openRouterResponse.text();
          return new Response(JSON.stringify({ error: 'OpenRouter API error', details: errorText }), { status: openRouterResponse.status, headers: { 'Content-Type': 'application/json' } });
      }

      if (stream && openRouterResponse.body) {
        const readableStream = new ReadableStream({
          async start(controller) {
            const reader = openRouterResponse.body!.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';

              for (const line of lines) {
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
                      controller.enqueue(content);
                    }
                  } catch (e) {
                    console.error("Error parsing stream chunk:", dataStr, e);
                  }
                }
              }
            }
            controller.close();
          },
        });
        return new Response(readableStream, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      } else {
        const data = await openRouterResponse.json();
        return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
      }
    } else if (provider === 'gemini') {
        const streamQuery = stream ? 'alt=sse' : '';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?key=${apiKey}&${streamQuery}`;
        
        const geminiResponse = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: transformGeminiMessages(messages) }),
        });

        if (!geminiResponse.ok) {
            const errorText = await geminiResponse.text();
            return new Response(JSON.stringify({ error: 'Gemini API error', details: errorText }), { status: geminiResponse.status, headers: { 'Content-Type': 'application/json' } });
        }
        
        if (stream && geminiResponse.body) {
            return new Response(streamGeminiResponse(geminiResponse.body), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        } else {
            const data = await geminiResponse.json();
            const content = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
            // We need to shape this like the OpenRouter response for consistency on the client
            const formattedResponse = { choices: [{ message: { content } }] };
            return new Response(JSON.stringify(formattedResponse), { headers: { 'Content-Type': 'application/json' } });
        }
    } else {
      return new Response(JSON.stringify({ error: 'Invalid provider' }), { status: 400 });
    }

  } catch (error) {
    console.error(error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return new Response(JSON.stringify({ error: 'Internal Server Error', details: errorMessage }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
}