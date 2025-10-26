
"use client";

import { useState, useEffect, useRef, FormEvent, useCallback, ChangeEvent } from 'react';
import type { Message, ChatInstance, Provider, MessagePart } from "@/lib/types";
import { Loader2, Send, Sparkles, Paperclip, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { AnimatePresence, motion } from 'framer-motion';

import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import MessageBubble from './MessageBubble';
import Image from 'next/image';

interface ChatPanelProps {
  instance: ChatInstance;
  onUpdate: (id: string, updates: Partial<ChatInstance>) => void;
  apiKeys: { openrouter?: string; gemini?: string; a4f?: string; openai?: string };
}

export default function ChatPanel({
  instance,
  onUpdate,
  apiKeys,
}: ChatPanelProps) {
  const {
    id,
    provider: selectedProvider,
    model: selectedModel,
    messages = [],
    isStreaming = true
  } = instance;
  
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attachment, setAttachment] = useState<string | null>(null);
  const [attachmentType, setAttachmentType] = useState<string | null>(null);

  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [input]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (loadEvent) => {
        const dataUrl = loadEvent.target?.result as string;
        setAttachment(dataUrl);
        setAttachmentType(file.type);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !attachment) || !selectedModel || isLoading) return;

    const apiKey = apiKeys[selectedProvider];
    if (!apiKey) {
      toast({
        variant: 'destructive',
        title: 'API Key Missing',
        description: `Please configure the ${selectedProvider} API key in Settings.`,
      });
      return;
    }
    
    const userMessageContent: MessagePart[] = [];
    if (input.trim()) {
      userMessageContent.push({ type: 'text', text: input.trim() });
    }
    if (attachment && attachmentType) {
      userMessageContent.push({ 
        type: 'image', 
        source: {
          mediaType: attachmentType,
          data: attachment.split(',')[1] // Send only base64 part
        }
      });
    }

    const newMessages: Message[] = [...messages, { role: 'user', content: userMessageContent }];
    onUpdate(id, { messages: newMessages });
    setInput('');
    setAttachment(null);
    setAttachmentType(null);
    setIsLoading(true);
    
    // Legacy messages might be strings, so we convert them before sending
    const apiMessages = newMessages.map(msg => {
      if (typeof msg.content === 'string') {
        return { role: msg.role, content: [{ type: 'text', text: msg.content }] };
      }
      return msg;
    });

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({
          provider: selectedProvider, model: selectedModel.id, messages: apiMessages, stream: isStreaming,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'An unknown chat error occurred');
      }

      if ((isStreaming && response.body)) {
        const initialAssistantMessage = { role: 'assistant' as const, content: '' };
        onUpdate(id, { messages: [...newMessages, initialAssistantMessage] });
        
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let assistantResponse = '';
        
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value);
          assistantResponse += chunk;
          onUpdate(id, { messages: [...newMessages, { role: 'assistant', content: assistantResponse }]});
        }
      } else {
        const data = await response.json();
        const newAssistantMessage = { role: 'assistant' as const, content: data.choices[0].message.content };
        onUpdate(id, { messages: [...newMessages, newAssistantMessage] });
      }
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Chat Error',
        description: error.message,
      });
      onUpdate(id, { messages }); // Revert messages on error
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full w-full">
      <motion.header 
        className="flex-shrink-0 flex items-center justify-center p-4 border-b border-white/5"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <h2 className="font-headline text-xl text-white/90 flex items-center gap-2">
          <Sparkles className="text-primary w-5 h-5 animate-[pulse_4s_ease-in-out_infinite]" />
          {selectedModel?.name || "No Model Selected"}
        </h2>
      </motion.header>

      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <AnimatePresence initial={false}>
            {messages.map((message, index) => (
              <motion.div
                key={`${id}-${index}`}
                layout
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
              >
                <MessageBubble message={message} />
              </motion.div>
            ))}
          </AnimatePresence>
          {isLoading && (
            <motion.div 
              layout 
              initial={{ opacity: 0, y: 20 }} 
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <MessageBubble isLoading />
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <footer className="flex-shrink-0 p-4 md:p-6 border-t border-white/5">
        <div className="max-w-4xl mx-auto">
          <motion.form 
            onSubmit={handleSendMessage} 
            className="relative"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.2 }}
          >
             {attachment && (
                <div className="relative w-24 h-24 mb-2 border border-primary/50 rounded-md overflow-hidden shadow-md">
                    <Image src={attachment} alt="Attachment preview" layout="fill" objectFit="cover" />
                    <Button 
                        size="icon" 
                        variant="ghost" 
                        className="absolute top-0 right-0 w-6 h-6 text-white/80 hover:text-white bg-black/50 hover:bg-black/70"
                        onClick={() => { setAttachment(null); setAttachmentType(null); if(fileInputRef.current) fileInputRef.current.value = ''; }}
                    >
                        <XCircle className="w-4 h-4"/>
                    </Button>
                </div>
            )}
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message ${selectedModel?.name || '... Click a model to start'}`}
              className="bg-background/50 backdrop-blur-sm border-2 border-white/10 rounded-xl text-base w-full p-4 pr-24 min-h-[56px] max-h-48 resize-none no-scrollbar focus:border-primary/50 focus:ring-primary/20 focus:ring-4 transition-all duration-300"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage(e);
                }
              }}
              rows={1}
              disabled={!selectedModel || isLoading}
            />
             <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
              <Button type="button" size="icon" variant="ghost" className="rounded-full w-10 h-10 text-white/70 hover:text-primary hover:bg-primary/20" onClick={() => fileInputRef.current?.click()} disabled={isLoading}>
                <Paperclip className="h-5 w-5" />
              </Button>
              <Button type="submit" size="icon" disabled={isLoading || (!input.trim() && !attachment) || !selectedModel} className="rounded-full w-10 h-10 bg-primary/20 text-primary border border-primary/50 glow-on-hover hover:bg-primary/40">
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              </Button>
            </div>
          </motion.form>
        </div>
      </footer>
    </div>
  );
}
