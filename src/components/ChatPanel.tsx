"use client";

import { useState, useEffect, useRef, ChangeEvent, FormEvent } from 'react';
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import type { Message, Model, Provider } from "@/lib/types";
import { Bot, Loader2, Search, Send, Sparkles, Trash2, User } from "lucide-react";
import { cn } from '@/lib/utils';
import { Label } from './ui/label';

interface ChatPanelProps {
  panelId: 'left' | 'right';
  models: Model[];
  isModelsLoading: boolean;
  apiKeys: { openrouter?: string; gemini?: string };
}

export default function ChatPanel({ panelId, models, isModelsLoading, apiKeys }: ChatPanelProps) {
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [filteredModels, setFilteredModels] = useState<Model[]>([]);
  const [selectedModel, setSelectedModel] = useState<Model | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  
  const [isStreaming, setIsStreaming] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);
  
  useEffect(() => {
    const lowercasedQuery = searchQuery.toLowerCase();
    const filtered = models.filter(model =>
      model.name.toLowerCase().includes(lowercasedQuery) || model.id.toLowerCase().includes(lowercasedQuery)
    );
    setFilteredModels(filtered);
  }, [searchQuery, models]);

  useEffect(() => {
    // Persist and retrieve state from localStorage
    const savedState = localStorage.getItem(`chat_panel_${panelId}`);
    if (savedState) {
      const { selectedProvider, selectedModel, messages, isStreaming: savedIsStreaming } = JSON.parse(savedState);
      if(selectedProvider) setSelectedProvider(selectedProvider);
      if(selectedModel) setSelectedModel(selectedModel);
      if(messages) setMessages(messages);
      if(savedIsStreaming !== undefined) setIsStreaming(savedIsStreaming);
    }
  }, [panelId]);

  useEffect(() => {
    // Save state to localStorage on change
    const stateToSave = { selectedProvider, selectedModel, messages, isStreaming };
    localStorage.setItem(`chat_panel_${panelId}`, JSON.stringify(stateToSave));
  }, [selectedProvider, selectedModel, messages, isStreaming, panelId]);


  const handleModelSelect = (model: Model) => {
    setSelectedModel(model);
    // Infer provider from model ID
    if (model.id.includes('gemini') || model.id.includes('google')) {
        setSelectedProvider('gemini');
    } else {
        setSelectedProvider('openrouter');
    }
  }

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !selectedModel || isLoading || !selectedProvider) return;

    const apiKey = apiKeys[selectedProvider];
    if (!apiKey) {
      toast({
        variant: 'destructive',
        title: 'API Key Missing',
        description: `Please select a provider and set the API key for ${selectedProvider} first.`,
      });
      return;
    }
    
    const newMessages: Message[] = [...messages, { role: 'user', content: input }];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          provider: selectedProvider,
          model: selectedModel.id,
          messages: newMessages,
          stream: isStreaming,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'An unknown chat error occurred');
      }

      if (isStreaming && response.body) {
        setMessages(prev => [...prev, { role: 'assistant', content: '' }]);
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let assistantResponse = '';
        
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          // The backend now sends plain text chunks for both providers
          const chunk = decoder.decode(value);
          assistantResponse += chunk;
          setMessages(prev => {
            const updatedMessages = [...prev];
            updatedMessages[updatedMessages.length - 1].content = assistantResponse;
            return updatedMessages;
          });
        }
      } else {
        const data = await response.json();
        setMessages(prev => [...prev, { role: 'assistant', content: data.choices[0].message.content }]);
      }
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Chat Error',
        description: error.message,
      });
      setMessages(messages); // Revert to previous messages state
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <TooltipProvider>
      <div className="flex-1 flex flex-col md:flex-row gap-4 overflow-hidden">
        {/* Left Side of Panel: Model Selection */}
        <Card className="w-full md:w-2/5 lg:w-2/5 flex flex-col bg-card/50 backdrop-blur-lg">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              Models
              {isModelsLoading && <Loader2 className="h-5 w-5 animate-spin" />}
            </CardTitle>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search models..."
                className="pl-8"
                value={searchQuery}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              {filteredModels.map(model => (
                <Button
                  key={model.id}
                  variant="ghost"
                  className={cn(
                    "w-full justify-start mb-1 text-left h-auto",
                    selectedModel?.id === model.id && "bg-primary/20 text-primary-foreground"
                  )}
                  onClick={() => handleModelSelect(model)}
                >
                  <div className="flex flex-col items-start">
                    <span className="font-semibold text-sm">{model.name}</span>
                    <span className="text-xs text-muted-foreground">{model.id}</span>
                  </div>
                </Button>
              ))}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Right Side of Panel: Chat */}
        <Card className="flex-1 flex flex-col bg-card/50 backdrop-blur-lg">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className='flex-1 overflow-hidden'>
              <CardTitle className="font-headline truncate">{selectedModel?.name || 'No Model Selected'}</CardTitle>
              <p className="text-sm text-muted-foreground truncate">{selectedModel?.id}</p>
            </div>
             <div className="flex items-center gap-2">
                <div className="flex items-center space-x-2">
                    <Switch
                        id={`stream-mode-${panelId}`}
                        checked={isStreaming}
                        onCheckedChange={setIsStreaming}
                    />
                    <Label htmlFor={`stream-mode-${panelId}`} className="flex items-center gap-2 text-sm">
                        <Sparkles className="w-4 h-4" /> Stream
                    </Label>
                </div>
                <Tooltip>
                    <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" onClick={() => setMessages([])} disabled={messages.length === 0}>
                        <Trash2 className="h-5 w-5" />
                    </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                    <p>Clear Chat</p>
                    </TooltipContent>
                </Tooltip>
             </div>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col overflow-hidden">
            <ScrollArea className="flex-1 pr-4 -mr-4">
              <div className="space-y-6">
                {messages.map((message, index) => (
                  <div key={index} className={cn("flex items-start gap-3", message.role === 'user' && "justify-end")}>
                    {message.role === 'assistant' && (
                      <Avatar className="w-8 h-8 bg-muted"><AvatarFallback><Bot className="w-5 h-5"/></AvatarFallback></Avatar>
                    )}
                    <div className={cn(
                      "max-w-prose p-3 rounded-lg whitespace-pre-wrap",
                      message.role === 'user' ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    )}>
                      {message.content}
                    </div>
                    {message.role === 'user' && (
                       <Avatar className="w-8 h-8"><AvatarFallback><User className="w-5 h-5"/></AvatarFallback></Avatar>
                    )}
                  </div>
                ))}
                {isLoading && (
                  <div className="flex items-start gap-3">
                     <Avatar className="w-8 h-8 bg-muted"><AvatarFallback><Bot className="w-5 h-5"/></AvatarFallback></Avatar>
                    <div className="bg-muted p-3 rounded-lg flex items-center">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>
            
            <Separator className="my-4"/>

            <form onSubmit={handleSendMessage} className="flex items-center gap-2">
              <Textarea
                value={input}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setInput(e.target.value)}
                placeholder={`Message ${selectedModel?.name || ''}...`}
                className="flex-1 resize-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage(e);
                  }
                }}
                rows={1}
                disabled={!selectedModel}
              />
              <Button type="submit" size="icon" disabled={isLoading || !input.trim() || !selectedModel}>
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  );
}
