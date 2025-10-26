

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export interface Model {
  id: string;
  name:string;
  provider: Provider;
  pricing?: {
    prompt: string;
    completion: string;
  }
}

export type Provider = 'openrouter' | 'gemini' | 'a4f';
export type SarvamApiKey = 'sarvam';


export interface ChatInstance {
    id: string;
    name: string;
    provider: Provider;
    model?: Model;
    messages: Message[];
    isStreaming: boolean;
}

export interface PreviewContent {
    type: 'html' | 'image';
    content: string;
}

export interface SarvamVoice {
    voice_id: string;
    language: string;
    gender: 'female' | 'male';
    name: string;
    style?: string;
}
    
