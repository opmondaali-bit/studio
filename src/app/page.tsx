"use client";

import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import type { Model } from "@/lib/types";
import { Bot, BrainCircuit } from "lucide-react";
import ChatPanel from '@/components/ChatPanel';
import { Toaster } from "@/components/ui/toaster";

type Provider = 'openrouter' | 'gemini';

export default function ChatPage() {
  const [apiKeys, setApiKeys] = useState<{ openrouter?: string; gemini?: string }>({});
  const [isApiDialogOpen, setIsApiDialogOpen] = useState(false);
  const [currentProvider, setCurrentProvider] = useState<Provider | null>(null);

  const [models, setModels] = useState<Model[]>([]);
  const [isModelsLoading, setIsModelsLoading] = useState(false);

  const { toast } = useToast();

  useEffect(() => {
    const openrouterKey = localStorage.getItem('openrouter_api_key');
    const geminiKey = localStorage.getItem('gemini_api_key');
    const keys: { openrouter?: string; gemini?: string } = {};
    if (openrouterKey) keys.openrouter = openrouterKey;
    if (geminiKey) keys.gemini = geminiKey;
    setApiKeys(keys);
  }, []);

  const handleProviderSelect = (provider: Provider) => {
    if (!apiKeys[provider]) {
      setCurrentProvider(provider);
      setIsApiDialogOpen(true);
    } else {
      fetchModels(provider, apiKeys[provider]!);
    }
  };

  const fetchModels = (provider: Provider, apiKey: string) => {
    setIsModelsLoading(true);
    fetch(`/api/models?provider=${provider}`, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    })
    .then(res => {
      if (!res.ok) {
        throw new Error(`Failed to fetch ${provider} models. Please check your API key.`);
      }
      return res.json();
    })
    .then(data => {
      let fetchedModels: Model[] = [];
      if (provider === 'openrouter') {
        fetchedModels = Array.from(new Map(data.data.map((model: any) => [model.id, model])).values()) as Model[];
      } else if (provider === 'gemini') {
        // The gemini route returns a different structure
        fetchedModels = data.models.map((model: any) => ({
          id: model.name.replace('models/', ''), // a bit of cleaning
          name: model.displayName,
        }));
      }
      setModels(fetchedModels);
    })
    .catch(error => {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message,
      });
      setCurrentProvider(provider);
      setIsApiDialogOpen(true);
    })
    .finally(() => setIsModelsLoading(false));
  };
  
  const handleApiKeySave = (newApiKey: string) => {
    if (currentProvider && newApiKey.trim()) {
      const trimmedKey = newApiKey.trim();
      const newKeys = { ...apiKeys, [currentProvider]: trimmedKey };
      setApiKeys(newKeys);
      localStorage.setItem(`${currentProvider}_api_key`, trimmedKey);
      setIsApiDialogOpen(false);
      fetchModels(currentProvider, trimmedKey);
      setCurrentProvider(null);
    }
  };


  return (
    <>
      <main className="h-dvh flex flex-col p-2 md:p-4 gap-4">
        <header className="flex items-center justify-between p-2 rounded-lg bg-card/30 backdrop-blur-sm border">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-8 h-8 text-accent"/>
            <h1 className="text-xl font-headline font-bold text-primary">Multi-Model Chat</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => handleProviderSelect('openrouter')}>
                <Bot className="mr-2"/> OpenRouter Models
            </Button>
            <Button variant="outline" onClick={() => handleProviderSelect('gemini')}>
                <Bot className="mr-2"/> Google Gemini Models
            </Button>
          </div>
        </header>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-hidden">
          <ChatPanel 
            panelId="left"
            models={models}
            isModelsLoading={isModelsLoading}
            apiKeys={apiKeys}
          />
          <ChatPanel 
            panelId="right"
            models={models}
            isModelsLoading={isModelsLoading}
            apiKeys={apiKeys}
          />
        </div>
      </main>

      <ApiKeyDialog 
        open={isApiDialogOpen} 
        onSave={handleApiKeySave}
        providerName={currentProvider === 'openrouter' ? 'OpenRouter.ai' : 'Google Gemini'}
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
            Your key is saved in your browser's local storage and not shared with anyone else.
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
          <Button onClick={handleSave}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}