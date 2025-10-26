
import { NextResponse, NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const provider = searchParams.get('provider');
  const authHeader = req.headers.get('Authorization');

  if (!authHeader) {
    return NextResponse.json({ error: 'Authorization header is missing' }, { status: 401 });
  }
  const apiKey = authHeader.split(' ')[1];

  try {
    if (provider === 'openrouter') {
      const response = await fetch('https://openrouter.ai/api/v1/models', {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.text();
        return NextResponse.json({ error: 'Failed to fetch models from OpenRouter', details: errorData }, { status: response.status });
      }

      const data = await response.json();
      return NextResponse.json(data);

    } else if (provider === 'gemini') {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);

        if (!response.ok) {
            const errorData = await response.text();
            return NextResponse.json({ error: 'Failed to fetch models from Google Gemini', details: errorData }, { status: response.status });
        }
        
        const data = await response.json();
        // Filter for models that support 'generateContent' (chat)
        const chatModels = data.models.filter((m: any) => 
            m.supportedGenerationMethods.includes('generateContent')
        );
        return NextResponse.json({ models: chatModels });
    } else if (provider === 'a4f') {
      const response = await fetch('https://api.a4f.co/v1/models', {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.text();
        if (response.status === 429) {
          return NextResponse.json({ error: 'A4F free limit reached.', details: errorData }, { status: response.status });
        }
        return NextResponse.json({ error: 'Failed to fetch models from A4F', details: errorData }, { status: response.status });
      }

      const data = await response.json();
      return NextResponse.json(data);
    } else if (provider === 'openai') {
      // OpenAI doesn't have a simple public endpoint to list models. We'll return a hardcoded list.
      const openAIModels = [
        { id: 'gpt-4o', name: 'GPT-4o', pricing: { prompt: '0.005', completion: '0.015' } },
        { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', pricing: { prompt: '0.01', completion: '0.03' } },
        { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', pricing: { prompt: '0.0005', completion: '0.0015' } },
      ];
      return NextResponse.json({ models: openAIModels });
    }
     else {
      return NextResponse.json({ error: 'Invalid provider specified' }, { status: 400 });
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return NextResponse.json({ error: 'Internal Server Error', details: errorMessage }, { status: 500 });
  }
}
