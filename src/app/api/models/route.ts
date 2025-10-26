
import { NextResponse, NextRequest } from 'next/server';

// List of model ID prefixes that are generally compatible with the Chat Completions API
const CHAT_COMPLETION_MODELS = [
  'gpt-4',
  'gpt-3.5-turbo',
];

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
        return NextResponse.json({ data: chatModels }); // Return as { data: ... } for consistency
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
      const response = await fetch('https://api.openai.com/v1/models', {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.text();
        return NextResponse.json({ error: 'Failed to fetch models from OpenAI', details: errorData }, { status: response.status });
      }
      
      const data = await response.json();

      // Filter for GPT chat models and sort them
      const chatModels = data.data
        .filter((model: any) => CHAT_COMPLETION_MODELS.some(prefix => model.id.startsWith(prefix)))
        .sort((a: any, b: any) => a.id.localeCompare(b.id));

      return NextResponse.json({ data: chatModels });
    }
     else {
      return NextResponse.json({ error: 'Invalid provider specified' }, { status: 400 });
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return NextResponse.json({ error: 'Internal Server Error', details: errorMessage }, { status: 500 });
  }
}
