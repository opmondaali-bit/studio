
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { input, voice, language, ...rest } = body;
    const authHeader = req.headers.get('Authorization');

    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authorization header is missing' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }
    const apiKey = authHeader.split(' ')[1];

    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'Sarvam API key is missing' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    const response = await fetch('https://api.sarvam.ai/v1/voice/generation', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        input,
        voice,
        language,
        output_format: 'mp3',
        ...rest
      }),
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error('Sarvam API Error:', errorText);
        return new Response(JSON.stringify({ error: 'Sarvam API error', details: errorText }), { status: response.status, headers: { 'Content-Type': 'application/json' } });
    }
    
    // The API returns the audio file directly, stream it back.
    const audioBlob = await response.blob();
    
    return new Response(audioBlob, {
        headers: { 
            'Content-Type': 'audio/mpeg',
        },
    });

  } catch (error) {
    console.error('TTS Internal Server Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return new Response(JSON.stringify({ error: 'Internal Server Error', details: errorMessage }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
}
