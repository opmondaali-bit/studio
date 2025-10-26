"use client";

import { useState, useEffect, useRef, useMemo } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import type { Message, Model } from "@/lib/types";
import { Bot, KeyRound, Loader2, Search, Send, Sparkles, Trash2, User } from "lucide-react";
import { cn } from '@/lib/utils';

export default function ChatPage() {
  const [apiKey, setApiKey] = useState<string>('');
  const [isApiDialogOpen, setIsApiDialogOpen] = useState(false);
  
  const [models, setModels] = useState<Model[]>([]);
  const [filteredModels, setFilteredModels] = useState<Model[]>([]);
  const [selectedModel, setSelectedModel] = useState<Model | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  
  const [isStreaming, setIsStreaming] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isModelsLoading, setIsModelsLoading] = useState(false);

  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const storedApiKey = localStorage.getItem('openrouter_api_key');
    if (storedApiKey) {
      setApiKey(storedApiKey);
    } else {
      setIsApiDialogOpen(true);
    }
  }, []);

  useEffect(() => {
    if (apiKey) {
      setIsModelsLoading(true);
      fetch('/api/models', {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      })
      .then(res => {
        if (!res.ok) {
          throw new Error('Failed to fetch models. Please check your API key.');
        }
        return res.json();
      })
      .then(data => {
        const uniqueModels = Array.from(new Map(data.data.map((model: any) => [model.id, model])).values()) as Model[];
        setModels(uniqueModels);
        setFilteredModels(uniqueModels);
        if (uniqueModels.length > 0) {
          const defaultModel = uniqueModels.find(m => m.id === "openai/gpt-3.5-turbo") || uniqueModels[0];
          setSelectedModel(defaultModel);
        }
      })
      .catch(error => {
        toast({
          variant: 'destructive',
          title: 'Error',
          description: error.message,
        });
        setIsApiDialogOpen(true);
      })
      .finally(() => setIsModelsLoading(false));
    }
  }, [apiKey, toast]);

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

  const handleApiKeySave = (newApiKey: string) => {
    if (newApiKey.trim()) {
      setApiKey(newApiKey.trim());
      localStorage.setItem('openrouter_api_key', newApiKey.trim());
      setIsApiDialogOpen(false);
    }
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !selectedModel || isLoading) return;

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
          model: selectedModel.id,
          messages: newMessages,
          stream: isStreaming,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || 'An error occurred');
      }

      if (isStreaming && response.body) {
        setMessages(prev => [...prev, { role: 'assistant', content: '' }]);
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let assistantResponse = '';
        
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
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
      <main className="h-dvh flex flex-col p-2 md:p-4 gap-4">
        <header className="flex items-center justify-between p-2 rounded-lg bg-card/30 backdrop-blur-sm border">
          <h1 className="text-xl font-headline font-bold text-primary">OpenRouter ChatWave</h1>
          <div className="flex items-center gap-4">
            <div className="flex items-center space-x-2">
              <Switch
                id="stream-mode"
                checked={isStreaming}
                onCheckedChange={setIsStreaming}
              />
              <Label htmlFor="stream-mode" className="flex items-center gap-2 text-sm">
                <Sparkles className="w-4 h-4" /> Stream
              </Label>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setIsApiDialogOpen(true)}>
              <KeyRound />
            </Button>
          </div>
        </header>

        <div className="flex-1 flex flex-col md:flex-row gap-4 overflow-hidden">
          {/* Left Panel: Model Selection */}
          <Card className="w-full md:w-1/3 lg:w-1/4 flex flex-col bg-card/50 backdrop-blur-lg">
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
                    onClick={() => setSelectedModel(model)}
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

          {/* Right Panel: Chat */}
          <Card className="flex-1 flex flex-col bg-card/50 backdrop-blur-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="font-headline">{selectedModel?.name || 'No Model Selected'}</CardTitle>
                <p className="text-sm text-muted-foreground">{selectedModel?.id}</p>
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
            </CardHeader>

            <CardContent className="flex-1 flex flex-col overflow-hidden">
              <ScrollArea className="flex-1 pr-4 -mr-4">
                <div className="space-y-6">
                  {messages.map((message, index) => (
                    <div key={index} className={cn("flex items-start gap-3", message.role === 'user' && "justify-end")}>
                      {message.role === 'assistant' && (
                        <Avatar className="w-8 h-8">
                          <AvatarFallback><Bot className="w-5 h-5"/></AvatarFallback>
                        </Avatar>
                      )}
                      <div className={cn(
                        "max-w-prose p-3 rounded-lg whitespace-pre-wrap",
                        message.role === 'user' ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      )}>
                        {message.content}
                      </div>
                      {message.role === 'user' && (
                        <Avatar className="w-8 h-8">
                          <AvatarFallback><User className="w-5 h-5"/></AvatarFallback>
                        </Avatar>
                      )}
                    </div>
                  ))}
                  {isLoading && messages[messages.length - 1]?.role === 'user' && (
                    <div className="flex items-start gap-3">
                       <Avatar className="w-8 h-8">
                          <AvatarFallback><Bot className="w-5 h-5"/></AvatarFallback>
                        </Avatar>
                      <div className="bg-muted p-3 rounded-lg flex items-center">
                        <Loader2 className="h-5 w-5 animate-spin" />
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
                />
                <Button type="submit" size="icon" disabled={isLoading || !input.trim()}>
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>

      <ApiKeyDialog open={isApiDialogOpen} onSave={handleApiKeySave} />
    </TooltipProvider>
  );
}

function ApiKeyDialog({ open, onSave }: { open: boolean, onSave: (key: string) => void }) {
  const [key, setKey] = useState('');

  return (
    <Dialog open={open}>
      <DialogContent className="sm:max-w-[425px] bg-card/80 backdrop-blur-xl">
        <DialogHeader>
          <DialogTitle className="font-headline">Enter your API Key</DialogTitle>
          <DialogDescription>
            You need an OpenRouter.ai API key to use this app. Your key is saved in your browser's local storage and not shared with anyone else.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="api-key" className="text-right">
              API Key
            </Label>
            <Input
              id="api-key"
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              className="col-span-3"
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => onSave(key)}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
