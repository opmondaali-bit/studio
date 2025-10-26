
"use client";

import { useState, useEffect, useRef, FormEvent, useMemo, useCallback } from 'react';
import type { Message, Model, Provider, ChatInstance } from "@/lib/types";
import { Bot, Check, ChevronDown, Loader2, Send } from "lucide-react";
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import { AnimatePresence, motion } from 'framer-motion';
import { Badge } from "@/components/ui/badge";

import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import MessageBubble from './MessageBubble';
import { Switch } from './ui/switch';
import { Label } from './ui/label';

interface ChatPanelProps {
  instance: ChatInstance;
  onUpdate: (id: string, updates: Partial<ChatInstance>) => void;
  models: Model[];
  isModelsLoading: boolean;
  apiKeys: { openrouter?: string; gemini?: string; a4f?: string; openai?: string };
  onModelsNeedUpdate: (provider: Provider) => void;
}

export default function ChatPanel({
  instance,
  onUpdate,
  models,
  isModelsLoading,
  apiKeys,
  onModelsNeedUpdate
}: ChatPanelProps) {
  const {
    id,
    provider: selectedProvider = 'openrouter',
    model: selectedModel,
    messages = [],
    isStreaming = true
  } = instance;
  
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);
  
  const memoizedOnModelsNeedUpdate = useCallback(onModelsNeedUpdate, []);

  useEffect(() => {
    if (apiKeys[selectedProvider] && models.filter(m => m.provider === selectedProvider).length === 0) {
      memoizedOnModelsNeedUpdate(selectedProvider);
    }
  }, [selectedProvider, apiKeys, models, memoizedOnModelsNeedUpdate]);
  
  const filteredModels = useMemo(() => {
    return models
      .filter(m => m.provider === selectedProvider)
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [models, selectedProvider]);
  
  const handleModelSelect = (model: Model) => {
    onUpdate(id, { model });
  };

  const handleProviderSelect = (provider: Provider) => {
    onUpdate(id, { provider, model: undefined });
  }

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !selectedModel || isLoading) return;

    const apiKey = apiKeys[selectedProvider];
    if (!apiKey) {
      toast({
        variant: 'destructive',
        title: 'API Key Missing',
        description: `Please configure the ${selectedProvider} API key first.`,
      });
      return;
    }
    
    const newMessages: Message[] = [...messages, { role: 'user', content: input }];
    onUpdate(id, { messages: newMessages });
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({
          provider: selectedProvider, model: selectedModel.id, messages: newMessages, stream: isStreaming,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'An unknown chat error occurred');
      }

      if ((selectedProvider === 'openrouter' || selectedProvider === 'gemini' || selectedProvider === 'openai') && isStreaming && response.body) {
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

  const getModelBadge = (model: Model) => {
    if (model.provider === 'openai') {
      return model.id.startsWith('gpt-4') ? 'PRO' : 'Free';
    }
    if (model.pricing?.prompt && parseFloat(model.pricing.prompt) === 0) {
      return 'Free';
    }
    return model.pricing?.prompt ? 'Pro' : null;
  }

  return (
    <div className="flex flex-col h-full w-full">
      <header className="flex-shrink-0 flex items-center justify-center p-4 border-b border-white/10">
        <ModelSelector
          selectedProvider={selectedProvider}
          onProviderChange={handleProviderSelect}
          selectedModel={selectedModel}
          onModelChange={handleModelSelect}
          models={filteredModels}
          isLoading={isModelsLoading}
          getModelBadge={getModelBadge}
        />
      </header>

      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <AnimatePresence>
            {messages.map((message, index) => (
              <motion.div
                key={index}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <MessageBubble message={message} />
              </motion.div>
            ))}
          </AnimatePresence>
          {isLoading && (
            <motion.div layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <MessageBubble isLoading />
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <footer className="flex-shrink-0 p-4 md:p-6">
        <div className="max-w-4xl mx-auto">
          <form onSubmit={handleSendMessage} className="relative">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message ${selectedModel?.name || ''}...`}
              className="glass-input rounded-xl text-base w-full p-4 pr-32 min-h-[56px] resize-none"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage(e);
                }
              }}
              rows={1}
              disabled={!selectedModel || isLoading}
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
              <div className="flex items-center space-x-2">
                <Switch
                  id={`stream-mode-${id}`}
                  checked={isStreaming}
                  onCheckedChange={(checked) => onUpdate(id, { isStreaming: checked })}
                  className="data-[state=checked]:bg-accent data-[state=unchecked]:bg-muted"
                  disabled={selectedProvider === 'a4f'}
                />
                <Label htmlFor={`stream-mode-${id}`} className="text-xs text-muted-foreground hidden sm:inline">Stream</Label>
              </div>
              <Button type="submit" size="icon" disabled={isLoading || !input.trim() || !selectedModel} className="rounded-lg w-10 h-10 bg-primary hover:bg-primary/90 text-primary-foreground">
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              </Button>
            </div>
          </form>
        </div>
      </footer>
    </div>
  );
}

function ModelSelector({ selectedProvider, onProviderChange, selectedModel, onModelChange, models, isLoading, getModelBadge }: any) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center gap-1 p-1 rounded-lg glass-card border-none">
       <Button 
          variant={selectedProvider === 'openai' ? "secondary" : "ghost"}
          className="rounded-md"
          onClick={() => onProviderChange('openai')}
       >
         ChatGPT
       </Button>
       <Button 
          variant={selectedProvider === 'openrouter' ? "secondary" : "ghost"}
          className="rounded-md"
          onClick={() => onProviderChange('openrouter')}
       >
         OpenRouter
       </Button>
       <Button 
          variant={selectedProvider === 'gemini' ? "secondary" : "ghost"}
          className="rounded-md"
          onClick={() => onProviderChange('gemini')}
        >
          Google Gemini
        </Button>
        <Button 
          variant={selectedProvider === 'a4f' ? "secondary" : "ghost"}
          className="rounded-md"
          onClick={() => onProviderChange('a4f')}
        >
          A4F.co
        </Button>
       <div className="w-[1px] h-6 bg-white/10 mx-2" />
       
       <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            role="combobox"
            aria-expanded={open}
            className="w-[250px] justify-between truncate"
          >
            {selectedModel ? (
                <span className="truncate">{selectedModel.name}</span>
            ) : (
                "Select a model..."
            )}
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[350px] p-0 glass-card border-white/20">
          <Command>
            <CommandInput placeholder="Search models..." />
            <CommandList>
                {isLoading && <div className="p-4 text-center text-sm">Loading models...</div>}
                <CommandEmpty>No model found.</CommandEmpty>
                <CommandGroup>
                {models.map((model: Model) => {
                    const badgeText = getModelBadge(model);
                    return (
                        <CommandItem
                          key={model.id}
                          value={model.id}
                          onSelect={() => {
                            onModelChange(model);
                            setOpen(false);
                          }}
                          className="flex justify-between"
                        >
                          <div className="flex items-center">
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                selectedModel?.id === model.id ? "opacity-100" : "opacity-0"
                              )}
                            />
                            <span className="truncate">{model.name}</span>
                          </div>
                          {badgeText && (
                            <Badge variant={badgeText === 'Free' ? 'secondary' : 'outline'} className={cn(
                                badgeText === 'Free' && 'text-green-400 border-green-400/50'
                            )}>
                              {badgeText}
                            </Badge>
                          )}
                        </CommandItem>
                    )
                })}
                </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
