
"use client";

import { useState, useEffect, useRef, ChangeEvent, FormEvent, useMemo } from 'react';
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import type { Message, Model, Provider, ChatInstance, PreviewContent } from "@/lib/types";
import { Bot, Code, Download, Image as ImageIcon, Loader2, Search, Send, Sparkles, X, User } from "lucide-react";
import { cn } from '@/lib/utils';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

interface ChatPanelProps {
  instance: ChatInstance;
  onUpdate: (id: string, updates: Partial<ChatInstance>) => void;
  onRemove: (id: string) => void;
  onShowPreview: (chatId: string, content: PreviewContent) => void;
  models: Model[];
  isModelsLoading: boolean;
  apiKeys: { openrouter?: string; gemini?: string };
  className?: string;
}

const getPreviewContent = (text: string): PreviewContent | null => {
    const htmlMatch = text.match(/```html\n([\s\S]*?)```/);
    if (htmlMatch) return { type: 'html', content: htmlMatch[1] };
    
    const plainHtmlMatch = text.match(/^(<!DOCTYPE html>|<html>)/i);
    if(plainHtmlMatch) return { type: 'html', content: text };

    const imageMatch = text.match(/(https?:\/\/[^\s]+(\.png|\.jpg|\.jpeg|\.gif|\.webp)[^\s]*)/);
    if (imageMatch) return { type: 'image', content: imageMatch[0] };
    
    const dataUrlMatch = text.match(/data:image\/[a-zA-Z]+;base64,[^\s`]+/);
    if(dataUrlMatch) return { type: 'image', content: dataUrlMatch[0] };

    return null;
}

const downloadFile = (content: string, fileName: string, mimeType: string) => {
    const isDataUrl = content.startsWith('data:');
    if (isDataUrl) {
      const link = document.createElement('a');
      link.href = content;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
};

export default function ChatPanel({
  instance,
  onUpdate,
  onRemove,
  onShowPreview,
  models,
  isModelsLoading,
  apiKeys,
  className
}: ChatPanelProps) {
  const {
    id,
    provider: selectedProvider = 'openrouter',
    model: selectedModel,
    messages = [],
    isStreaming = true
  } = instance;
  
  const [searchQuery, setSearchQuery] = useState('');
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const filteredModels = useMemo(() => {
    const lowercasedQuery = searchQuery.toLowerCase();
    const providerModels = models.filter(m => {
        if (selectedProvider === 'gemini') return m.id.includes('gemini') || m.id.includes('google');
        return !m.id.includes('gemini') && !m.id.includes('google');
    });

    return providerModels.filter(model =>
      model.name.toLowerCase().includes(lowercasedQuery) || model.id.toLowerCase().includes(lowercasedQuery)
    );
  }, [searchQuery, models, selectedProvider]);
  
  const handleModelSelect = (modelId: string) => {
    const model = models.find(m => m.id === modelId);
    if (model) {
      onUpdate(id, { model });
    }
  };

  const handleProviderSelect = (provider: Provider) => {
    onUpdate(id, { provider, model: undefined }); // Reset model when provider changes
  }

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !selectedModel || isLoading) return;

    const apiKey = apiKeys[selectedProvider];
    if (!apiKey) {
      toast({
        variant: 'destructive',
        title: 'API Key Missing',
        description: `Please select and configure the ${selectedProvider} provider first.`,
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
      onUpdate(id, { messages }); // Revert to previous messages state
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = (messageContent: string) => {
    const preview = getPreviewContent(messageContent);
    if (preview) {
        if (preview.type === 'html') {
            downloadFile(preview.content, 'creative-sandbox.html', 'text/html');
        } else if (preview.type === 'image') {
            // For images, the content is the URL itself (data or http)
            const fileName = `creative-sandbox-image.${preview.content.includes('jpeg') ? 'jpg' : 'png'}`;
            downloadFile(preview.content, fileName, 'image/png'); // MIME type will be ignored for data URLs
        }
    } else {
        downloadFile(messageContent, 'creative-sandbox.txt', 'text/plain');
    }
  };


  return (
    <TooltipProvider>
      <Card className={cn("flex flex-col bg-card/50 backdrop-blur-lg overflow-hidden", className)}>
        <CardHeader className="relative">
            <Button variant="ghost" size="icon" className="absolute top-2 right-2 w-7 h-7" onClick={() => onRemove(id)}>
                <X className="w-4 h-4"/>
            </Button>

            <div className="grid grid-cols-2 gap-2 mb-2">
                <Select value={selectedProvider} onValueChange={(p: Provider) => handleProviderSelect(p)}>
                    <SelectTrigger><SelectValue placeholder="Select Provider..." /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="openrouter">OpenRouter</SelectItem>
                        <SelectItem value="gemini">Google Gemini</SelectItem>
                    </SelectContent>
                </Select>

                <Select value={selectedModel?.id} onValueChange={handleModelSelect} disabled={!selectedProvider}>
                    <SelectTrigger className="truncate">
                        <SelectValue placeholder="Select Model..." />
                    </SelectTrigger>
                    <SelectContent>
                        <div className="p-2">
                            <div className="relative">
                                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search models..."
                                    className="pl-8"
                                    value={searchQuery}
                                    onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                                />
                            </div>
                        </div>
                        <ScrollArea className="h-[300px]">
                            {isModelsLoading ? <Loader2 className="mx-auto my-4 h-6 w-6 animate-spin"/> : (
                                filteredModels.map(model => (
                                    <SelectItem key={model.id} value={model.id} className="text-xs">
                                       <p className="font-semibold truncate">{model.name}</p>
                                    </SelectItem>
                                ))
                            )}
                        </ScrollArea>
                    </SelectContent>
                </Select>
            </div>
          
            <div className="flex items-center justify-end gap-2">
              <div className="flex items-center space-x-2">
                <Switch
                  id={`stream-mode-${id}`}
                  checked={isStreaming}
                  onCheckedChange={(checked) => onUpdate(id, { isStreaming: checked })}
                />
                <Label htmlFor={`stream-mode-${id}`} className="flex items-center gap-1 text-sm font-normal">
                  <Sparkles className="w-4 h-4" /> Stream
                </Label>
              </div>
            </div>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col overflow-hidden">
          <ScrollArea className="flex-1 pr-4 -mr-4">
            <div className="space-y-4">
              {messages.map((message, index) => {
                const previewContent = message.role === 'assistant' ? getPreviewContent(message.content) : null;
                return (
                    <div key={index}>
                        <div className={cn("flex items-start gap-3", message.role === 'user' && "justify-end")}>
                            {message.role === 'assistant' && <Avatar className="w-8 h-8 bg-muted"><AvatarFallback><Bot className="w-5 h-5"/></AvatarFallback></Avatar>}
                            <div className={cn(
                                "max-w-prose p-3 rounded-lg whitespace-pre-wrap",
                                message.role === 'user' ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                            )}>
                                {message.content}
                            </div>
                            {message.role === 'user' && <Avatar className="w-8 h-8"><AvatarFallback><User className="w-5 h-5"/></AvatarFallback></Avatar>}
                        </div>
                         {message.role === 'assistant' && (
                            <div className={cn("flex items-start gap-3 mt-2", message.role === 'user' && "justify-end")}>
                                {message.role === 'assistant' && <div className="w-8 h-8" />}
                                <div className="flex gap-2">
                                    {previewContent && (
                                        <Button variant="outline" size="sm" onClick={() => onShowPreview(id, previewContent)}>
                                            {previewContent.type === 'html' ? <Code className="mr-2 h-4 w-4" /> : <ImageIcon className="mr-2 h-4 w-4" />}
                                            Show Preview
                                        </Button>
                                    )}
                                    <Button variant="outline" size="sm" onClick={() => handleDownload(message.content)}>
                                        <Download className="mr-2 h-4 w-4" /> Download
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                )
              })}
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
              disabled={!selectedModel || isLoading}
            />
            <Button type="submit" size="icon" disabled={isLoading || !input.trim() || !selectedModel}>
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </form>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
