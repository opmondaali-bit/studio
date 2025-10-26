

export type MessagePart = 
  | { type: 'text', text: string }
  | { type: 'image', source: { mediaType: string, data: string } };

export interface Message {
  role: 'user' | 'assistant';
  content: string | MessagePart[];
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

export type Provider = 'openrouter' | 'gemini' | 'a4f' | 'openai';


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
    
