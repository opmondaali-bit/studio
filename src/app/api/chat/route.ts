import { NextRequest } from 'next/server';

export const runtime = 'edge';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages, model, stream } = body;
    const authHeader = req.headers.get('Authorization');

    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authorization header is missing' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }

    const openRouterResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
      body: JSON.stringify({
        model,
        messages,
        stream,
      }),
    });
    
    if (!openRouterResponse.ok) {
        const errorText = await openRouterResponse.text();
        return new Response(JSON.stringify({ error: 'OpenRouter API error', details: errorText }), { status: openRouterResponse.status, headers: { 'Content-Type': 'application/json' } });
    }

    if (stream) {
      const readableStream = new ReadableStream({
        async start(controller) {
          if (!openRouterResponse.body) {
            controller.close();
            return;
          }
          const reader = openRouterResponse.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              break;
            }
            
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

      return new Response(readableStream, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' },
      });
    } else {
      const data = await openRouterResponse.json();
      return new Response(JSON.stringify(data), {
        headers: { 'Content-Type': 'application/json' },
      });
    }
  } catch (error) {
    console.error(error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return new Response(JSON.stringify({ error: 'Internal Server Error', details: errorMessage }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
}
