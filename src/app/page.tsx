
"use client";

import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import type { Model, ChatInstance, Provider, PreviewContent } from "@/lib/types";
import { Bot, BrainCircuit, PlusCircle, Trash2 } from "lucide-react";
import ChatPanel from '@/components/ChatPanel';
import { Toaster } from "@/components/ui/toaster";
import PreviewPanel from '@/components/PreviewPanel';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';


export default function ChatPage() {
  const [apiKeys, setApiKeys] = useState<{ openrouter?: string; gemini?: string }>({});
  const [isApiDialogOpen, setIsApiDialogOpen] = useState(false);
  const [providerForApiKey, setProviderForApiKey] = useState<Provider | null>(null);

  const [models, setModels] = useState<Model[]>([]);
  const [isModelsLoading, setIsModelsLoading] = useState(false);
  
  const [chats, setChats] = useState<ChatInstance[]>([]);
  const [activePreview, setActivePreview] = useState<{chatId: string; content: PreviewContent} | null>(null);

  const { toast } = useToast();

  useEffect(() => {
    // Load API keys from localStorage
    const openrouterKey = localStorage.getItem('openrouter_api_key');
    const geminiKey = localStorage.getItem('gemini_api_key');
    const keys: { openrouter?: string; gemini?: string } = {};
    if (openrouterKey) keys.openrouter = openrouterKey;
    if (geminiKey) keys.gemini = geminiKey;
    setApiKeys(keys);

    // Load chat instances from localStorage
    const savedChats = localStorage.getItem('chat_instances');
    if (savedChats) {
      try {
        const parsedChats = JSON.parse(savedChats);
        if (Array.isArray(parsedChats) && parsedChats.length > 0) {
          setChats(parsedChats);
        } else {
          addChat(); // Add one default chat if storage is empty/invalid
        }
      } catch {
        addChat();
      }
    } else {
      addChat(); // Add first chat if nothing is saved
    }
  }, []);

  useEffect(() => {
    // Save chats to localStorage whenever they change
    if (chats.length > 0) {
      localStorage.setItem('chat_instances', JSON.stringify(chats));
    } else {
      localStorage.removeItem('chat_instances');
    }
  }, [chats]);
  
  const fetchModelsForProvider = (provider: Provider) => {
    const apiKey = apiKeys[provider];
     if (!apiKey) {
      setProviderForApiKey(provider);
      setIsApiDialogOpen(true);
      return;
    }
    
    // Avoid refetching if models for this provider are already loaded
    // A simple check to see if some models with the provider name in ID exist
    if (models.some(m => m.id.includes(provider) || (provider === 'gemini' && m.id.includes('google')))) return;

    setIsModelsLoading(true);
    fetch(`/api/models?provider=${provider}`, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    })
    .then(res => {
      if (!res.ok) {
        return res.json().then(err => {
          throw new Error(`Failed to fetch ${provider} models: ${err.details || 'Check API key'}`);
        });
      }
      return res.json();
    })
    .then(data => {
      let fetchedModels: Model[] = [];
      if (provider === 'openrouter') {
        fetchedModels = Array.from(new Map(data.data.map((model: any) => [model.id, model])).values()) as Model[];
      } else if (provider === 'gemini') {
        fetchedModels = data.models.map((model: any) => ({
          id: model.name.replace('models/', ''),
          name: model.displayName,
          provider: 'gemini'
        })).filter((m: Model) => m.id.includes('generateContent'));
      }
      
      // Merge with existing models, preventing duplicates
      setModels(prevModels => {
        const modelMap = new Map(prevModels.map(m => [m.id, m]));
        fetchedModels.forEach(m => modelMap.set(m.id, m));
        return Array.from(modelMap.values());
      });
    })
    .catch(error => {
      toast({
        variant: 'destructive',
        title: 'Error Fetching Models',
        description: error.message,
      });
      setProviderForApiKey(provider);
      setIsApiDialogOpen(true);
    })
    .finally(() => setIsModelsLoading(false));
  };
  
  const handleApiKeySave = (newApiKey: string) => {
    if (providerForApiKey && newApiKey.trim()) {
      const trimmedKey = newApiKey.trim();
      const newKeys = { ...apiKeys, [providerForApiKey]: trimmedKey };
      setApiKeys(newKeys);
      localStorage.setItem(`${providerForApiKey}_api_key`, trimmedKey);
      setIsApiDialogOpen(false);
      fetchModelsForProvider(providerForApiKey); // Fetch models right after saving the key
      setProviderForApiKey(null);
    }
  };

  const addChat = () => {
    setChats(prev => [...prev, { id: `chat_${Date.now()}` }]);
  };

  const removeChat = (id: string) => {
    setChats(prev => prev.filter(chat => chat.id !== id));
    if(activePreview?.chatId === id) {
      setActivePreview(null);
    }
  };

  const removeAllChats = () => {
    setChats([]);
    setActivePreview(null);
  };

  const updateChat = (id: string, updates: Partial<ChatInstance>) => {
    setChats(prev => prev.map(chat => chat.id === id ? { ...chat, ...updates } : chat));
  };

  const handleShowPreview = (chatId: string, content: PreviewContent) => {
    setActivePreview({chatId, content});
  };

  return (
    <>
      <main className="h-dvh flex flex-col p-2 md:p-4 gap-4">
        <header className="flex-shrink-0 flex items-center justify-between p-2 rounded-lg bg-card/30 backdrop-blur-sm border">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-8 h-8 text-accent"/>
            <h1 className="text-xl font-headline font-bold text-primary">Multi-Chat Wave</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => fetchModelsForProvider('openrouter')}>
                <Bot className="mr-2"/> OpenRouter
            </Button>
            <Button variant="outline" onClick={() => fetchModelsForProvider('gemini')}>
                <Bot className="mr-2"/> Google Gemini
            </Button>
            <Button variant="ghost" size="icon" onClick={addChat}><PlusCircle/></Button>
            <Button variant="ghost" size="icon" onClick={removeAllChats} disabled={chats.length === 0}><Trash2/></Button>
          </div>
        </header>

        <div className="flex-1 flex gap-4 overflow-hidden">
            <ScrollArea className="flex-1 whitespace-nowrap">
                <div className="flex h-full gap-4 pb-4">
                    {chats.map((chat) => (
                        <ChatPanel 
                            key={chat.id}
                            instance={chat}
                            onUpdate={updateChat}
                            onRemove={removeChat}
                            onShowPreview={handleShowPreview}
                            models={models}
                            isModelsLoading={isModelsLoading}
                            apiKeys={apiKeys}
                            className="w-[450px] flex-shrink-0"
                        />
                    ))}
                </div>
                <ScrollBar orientation="horizontal" />
            </ScrollArea>
           
           {activePreview && (
             <PreviewPanel 
                content={activePreview.content}
                onClose={() => setActivePreview(null)}
                className="w-1/2 lg:w-2/5 flex-shrink-0"
             />
           )}
        </div>
      </main>

      <ApiKeyDialog 
        open={isApiDialogOpen} 
        onSave={handleApiKeySave}
        providerName={providerForApiKey === 'openrouter' ? 'OpenRouter.ai' : 'Google Gemini'}
        onClose={() => setIsApiDialogOpen(false)}
      />
      <Toaster />
    </>
  );
}

function ApiKeyDialog({ open, onSave, providerName, onClose }: { open: boolean, onSave: (key: string) => void, providerName: string, onClose: () => void }) {
  const [key, setKey] = useState('');

  const handleSave = () => {
    onSave(key);
    setKey('');
  };
  
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-[425px] bg-card/80 backdrop-blur-xl">
        <DialogHeader>
          <DialogTitle className="font-headline">Enter your {providerName} API Key</DialogTitle>
          <DialogDescription>
            Your key is saved in your browser's local storage and used via a secure backend proxy.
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
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleSave}>Save & Fetch Models</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
