

"use client";

import { useState, useEffect, useCallback } from 'react';
import { useToast } from "@/hooks/use-toast";
import type { Model, ChatInstance, Provider } from "@/lib/types";
import { PlusCircle, MessageSquare, Settings, Trash2, Bot, Info, SlidersHorizontal, Check, ChevronDown, Rocket, Menu } from "lucide-react";
import ChatPanel from '@/components/ChatPanel';
import { ApiKeyDialog } from '@/components/ApiKeyDialog';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';

export default function App() {
  const [apiKeys, setApiKeys] = useState<{ openrouter?: string; gemini?: string; a4f?: string; openai?: string; }>({});
  const [isApiDialogOpen, setIsApiDialogOpen] = useState(false);
  
  const [models, setModels] = useState<{openrouter: Model[], gemini: Model[], a4f: Model[], openai: Model[]}>({ openrouter: [], gemini: [], a4f: [], openai: [] });
  const [isModelsLoading, setIsModelsLoading] = useState(false);
  
  const [chats, setChats] = useState<ChatInstance[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  const { toast } = useToast();

  const fetchModelsForProvider = useCallback((provider: Provider, forceApiKey?: string) => {
    const apiKey = forceApiKey || apiKeys[provider];
    if (!apiKey) {
      // Don't toast here, it can be annoying on first load
      return;
    }

    setIsModelsLoading(true);
    fetch(`/api/models?provider=${provider}`, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    })
    .then(res => {
      if (!res.ok) {
        if (res.status === 429) {
          throw new Error(`${provider.toUpperCase()} free limit reached. Please check your account.`);
        }
        throw new Error(`Failed to fetch ${provider} models.`);
      }
      return res.json();
    })
    .then(data => {
      let fetchedModels: Model[] = [];
      if (provider === 'openrouter' || provider === 'a4f' || provider === 'openai') {
        fetchedModels = data.data.map((m: any) => ({ ...m, name: m.id, provider }));
      } else if (provider === 'gemini') {
        fetchedModels = data.data.map((m: any) => ({
          id: m.name.replace('models/', ''), name: m.displayName, provider: 'gemini'
        }));
      }
      setModels(prev => ({ ...prev, [provider]: fetchedModels }));
    })
    .catch(error => toast({ variant: 'destructive', title: 'Error', description: error.message }))
    .finally(() => setIsModelsLoading(false));
  }, [apiKeys, toast]);


  // Load state from localStorage on initial render
  useEffect(() => {
    const openrouterKey = localStorage.getItem('openrouter_api_key');
    const geminiKey = localStorage.getItem('gemini_api_key');
    const a4fKey = localStorage.getItem('a4f_api_key');
    const openaiKey = localStorage.getItem('openai_api_key');

    const loadedKeys: { openrouter?: string; gemini?: string; a4f?: string, openai?: string } = {};
    if (openrouterKey) loadedKeys.openrouter = openrouterKey;
    if (geminiKey) loadedKeys.gemini = geminiKey;
    if (a4fKey) loadedKeys.a4f = a4fKey;
    if (openaiKey) loadedKeys.openai = openaiKey;
    
    setApiKeys(loadedKeys);
    
    const fetchInitialModels = (keys: typeof loadedKeys) => {
      if (keys.openrouter) fetchModelsForProvider('openrouter', keys.openrouter);
      if (keys.gemini) fetchModelsForProvider('gemini', keys.gemini);
      if (keys.a4f) fetchModelsForProvider('a4f', keys.a4f);
      if (keys.openai) fetchModelsForProvider('openai', keys.openai);
    }
    
    fetchInitialModels(loadedKeys);

    const savedChats = localStorage.getItem('chat_instances');
    if (savedChats) {
      try {
        const parsedChats: ChatInstance[] = JSON.parse(savedChats);
        if (Array.isArray(parsedChats) && parsedChats.length > 0) {
          setChats(parsedChats);
          const lastActiveChatId = localStorage.getItem('active_chat_id');
          if (lastActiveChatId && parsedChats.some(c => c.id === lastActiveChatId)) {
            setActiveChatId(lastActiveChatId);
          } else {
            setActiveChatId(parsedChats[0].id);
          }
        } else {
          addChat();
        }
      } catch {
        addChat();
      }
    } else {
      addChat();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (chats.length > 0) {
      localStorage.setItem('chat_instances', JSON.stringify(chats));
    } else {
      localStorage.removeItem('chat_instances');
    }
  }, [chats]);

  useEffect(() => {
    if(activeChatId) {
      localStorage.setItem('active_chat_id', activeChatId);
    }
  }, [activeChatId]);
  
  const handleApiKeySave = (provider: Provider, newApiKey: string) => {
    const trimmedKey = newApiKey.trim();
    const newKeys = { ...apiKeys, [provider]: trimmedKey };
    setApiKeys(newKeys);
    localStorage.setItem(`${provider}_api_key`, trimmedKey);
    if(trimmedKey) {
        fetchModelsForProvider(provider, trimmedKey);
        toast({ title: 'API Key Saved', description: `${provider} key has been updated.`});
    } else {
        localStorage.removeItem(`${provider}_api_key`);
        setModels(prev => ({ ...prev, [provider]: [] }));
        toast({ title: 'API Key Cleared', description: `${provider} key has been removed.`});
    }
    setIsApiDialogOpen(false);
  };

  const addChat = () => {
    const newChat: ChatInstance = {
      id: `chat_${Date.now()}`,
      name: `New Chat`,
      messages: [],
      provider: 'gemini',
      model: {
        id: 'gemini-2.5-flash',
        name: 'Gemini 2.5 Flash',
        provider: 'gemini',
      },
      isStreaming: true,
    };
    setChats(prev => [newChat, ...prev]);
    setActiveChatId(newChat.id);
  };

  const removeChat = (id: string) => {
    setChats(prev => prev.filter(chat => chat.id !== id));
    if (activeChatId === id) {
      const remainingChats = chats.filter(chat => chat.id !== id);
      setActiveChatId(remainingChats.length > 0 ? remainingChats[0].id : null);
    }
  };

  const updateChat = (id: string, updates: Partial<ChatInstance>) => {
    setChats(prev => prev.map(chat => chat.id === id ? { ...chat, ...updates } : chat));
  };
  
  const activeChat = chats.find(chat => chat.id === activeChatId);
  const availableProviders = Object.keys(models).filter(p => models[p as Provider].length > 0) as Provider[];

  return (
    <>
      <div className="flex h-full w-full gap-4">
        <LeftSidebar
          availableProviders={availableProviders}
          models={models}
          activeChat={activeChat}
          updateChat={updateChat}
        />
        
        <main className="flex-1 flex flex-col h-full relative glass-pane overflow-hidden">
         <MobileHeader>
            <LeftSidebarSheet
              availableProviders={availableProviders}
              models={models}
              activeChat={activeChat}
              updateChat={updateChat}
            />
          </MobileHeader>
          <AnimatePresence mode="wait">
            {activeChat ? (
              <motion.div
                key={activeChat.id}
                className="w-full h-full"
                initial={{ opacity: 0.5, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.5, scale: 0.98 }}
                transition={{ duration: 0.2 }}
              >
                <ChatPanel
                    instance={activeChat}
                    onUpdate={updateChat}
                    apiKeys={apiKeys}
                />
              </motion.div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-muted-foreground">
                 <motion.div 
                    className="text-center"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5, duration: 0.5}}
                  >
                  <Rocket className="w-24 h-24 mx-auto text-muted-foreground/50 mb-4 animate-[pulse_4s_ease-in-out_infinite]" />
                  <h2 className="text-3xl font-headline">Welcome to ChatWave</h2>
                  <p className="text-lg">Select a provider and model to begin your journey.</p>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </main>
        
        <RightSidebar
          activeChat={activeChat}
          chats={chats}
          activeChatId={activeChatId}
          setActiveChatId={setActiveChatId}
          addChat={addChat}
          removeChat={removeChat}
          updateChat={updateChat}
          onOpenSettings={() => setIsApiDialogOpen(true)}
        />
      </div>

      <ApiKeyDialog 
        open={isApiDialogOpen} 
        apiKeys={apiKeys}
        onApiKeySave={handleApiKeySave}
        onClose={() => setIsApiDialogOpen(false)}
      />
    </>
  );
}

const LeftSidebar = ({ activeChat, updateChat, models, availableProviders }: { activeChat?: ChatInstance, updateChat: (id: string, updates: Partial<ChatInstance>) => void, models: Record<Provider, Model[]>, availableProviders: Provider[] }) => {
  return (
    <motion.aside 
        className="w-64 h-full flex-col glass-pane p-2 hidden md:flex"
        initial={{ opacity: 0, x: -50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      <SidebarContent 
        activeChat={activeChat} 
        updateChat={updateChat} 
        models={models} 
        availableProviders={availableProviders}
      />
    </motion.aside>
  )
}

const LeftSidebarSheet = ({ activeChat, updateChat, models, availableProviders }: { activeChat?: ChatInstance, updateChat: (id: string, updates: Partial<ChatInstance>) => void, models: Record<Provider, Model[]>, availableProviders: Provider[] }) => {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden">
          <Menu className="h-6 w-6" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="glass-pane p-2 w-72">
        <SidebarContent 
          activeChat={activeChat} 
          updateChat={updateChat} 
          models={models} 
          availableProviders={availableProviders}
        />
      </SheetContent>
    </Sheet>
  )
}

const SidebarContent = ({ activeChat, updateChat, models, availableProviders }: { activeChat?: ChatInstance, updateChat: (id: string, updates: Partial<ChatInstance>) => void, models: Record<Provider, Model[]>, availableProviders: Provider[] }) => {
  const [open, setOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<Provider>('gemini');

  useEffect(() => {
    if (activeChat?.provider) {
      setSelectedProvider(activeChat.provider);
    }
  }, [activeChat?.provider]);

  const handleSelect = (model: Model) => {
    if (activeChat) {
      updateChat(activeChat.id, { model: model, provider: model.provider });
    }
    setOpen(false);
  }

  const getModelBadge = (model: Model) => {
    if (model.provider === 'openai') {
      return model.id.startsWith('gpt-4') ? 'PRO' : 'Free';
    }
    if (model.pricing?.prompt && parseFloat(model.pricing.prompt) === 0) {
      return 'Free';
    }
    return model.pricing?.prompt ? 'Pro' : null;
  }

  const providerNames: Record<Provider, string> = {
    openai: 'OpenAI',
    gemini: 'Gemini',
    openrouter: 'OpenRouter',
    a4f: 'A4F.co'
  }

  const currentModels = models[selectedProvider] || [];

  return (
    <>
      <h1 className="font-headline text-3xl font-bold text-center py-4 px-2 text-white flex items-center justify-center gap-2">
        <Rocket className="text-primary animate-[pulse_4s_ease-in-out_infinite]" /> ChatWave
      </h1>
      <div className="flex-1 overflow-y-auto pr-1">
        
        <div className="px-2 mb-4">
          <Label className="text-xs text-muted-foreground">Provider</Label>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {availableProviders.map(provider => (
              <Button 
                key={provider} 
                variant={selectedProvider === provider ? 'secondary' : 'ghost'} 
                size="sm"
                onClick={() => setSelectedProvider(provider)}
                className="glow-on-hover"
              >
                {providerNames[provider]}
              </Button>
            ))}
          </div>
        </div>

        <div className="px-2">
        <Label className="text-xs text-muted-foreground">Model</Label>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="w-full justify-between glass-pane border-primary/50 glow-on-hover mt-2">
              <span className="truncate">{activeChat?.model?.name || "Select a Model"}</span>
              <ChevronDown className="h-4 w-4 shrink-0" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[300px] p-0 glass-pane" side="right" align="start">
            <Command>
              <CommandInput placeholder="Search models..." />
              <CommandList>
                <CommandEmpty>No model found for {providerNames[selectedProvider]}.</CommandEmpty>
                <CommandGroup heading={providerNames[selectedProvider]}>
                  {currentModels.map((model) => {
                    const badgeText = getModelBadge(model);
                    return (
                      <CommandItem
                        key={model.id}
                        value={`${model.name} ${model.id}`}
                        onSelect={() => handleSelect(model)}
                        className="flex justify-between items-center"
                      >
                        <div className="flex items-center truncate">
                          <Check className={cn("mr-2 h-4 w-4", activeChat?.model?.id === model.id ? "opacity-100 text-primary" : "opacity-0")} />
                          <span className="truncate">{model.name}</span>
                        </div>
                        {badgeText && (
                           <Badge variant={badgeText === 'Free' ? 'secondary' : 'outline'} className={cn('ml-2', badgeText === 'Free' && 'text-green-400 border-green-400/50')}>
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

      </div>
      <div className="p-2 border-t border-white/5">
        <div
          role="button"
          onClick={() => {
            if (activeChat) updateChat(activeChat.id, { isStreaming: !activeChat.isStreaming });
          }}
          className="flex items-center w-full justify-start p-2 rounded-md transition-colors text-sm font-medium hover:bg-accent hover:text-accent-foreground cursor-pointer"
        >
          <SlidersHorizontal className="mr-2 h-4 w-4" /> Stream Response
          {activeChat && <Switch checked={activeChat.isStreaming} className="ml-auto pointer-events-none" />}
        </div>
      </div>
    </>
  )
}

const RightSidebar = ({ activeChat, chats, activeChatId, setActiveChatId, addChat, removeChat, updateChat, onOpenSettings }: any) => {
  
  const getChatName = (chat: ChatInstance) => {
    const firstMessage = chat.messages.find(m => m.role === 'user');
    if (firstMessage) {
        if (typeof firstMessage.content === 'string') {
            return firstMessage.content.substring(0, 30) + '...';
        } else {
            const textPart = firstMessage.content.find(p => p.type === 'text');
            if (textPart) {
                return (textPart as { text: string }).text.substring(0, 30) + '...';
            }
        }
    }
    return chat.name;
  }
  
  return (
    <motion.aside 
        className="w-64 h-full flex-col glass-pane p-2 hidden md:flex"
        initial={{ opacity: 0, x: 50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      <div className="p-2 border-b border-white/5 flex justify-between items-center">
        <h2 className="font-headline text-lg">Chat Info</h2>
        <Button variant="ghost" size="icon" className="glow-on-hover"><Info className="h-4 w-4" /></Button>
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        {activeChat ? (
          <div className="px-2 text-xs space-y-2">
            <div><strong className="text-muted-foreground">Provider:</strong> <Badge variant="secondary">{activeChat.provider}</Badge></div>
            <p><strong className="text-muted-foreground">Model:</strong> {activeChat.model?.name}</p>
            <p><strong className="text-muted-foreground">Messages:</strong> {activeChat.messages.length}</p>
          </div>
        ) : <p className="px-2 text-xs text-muted-foreground">No active chat</p>}

        <div className="mt-4 text-xs font-medium text-muted-foreground/80 px-2 mb-2">Recent Chats</div>
        <ul className="space-y-1">
          <li>
            <Button variant="ghost" onClick={addChat} className="w-full justify-start text-accent hover:text-white glow-accent-hover">
              <PlusCircle className="w-4 h-4 mr-2" /> New Chat
            </Button>
          </li>
          <AnimatePresence>
            {chats.map((chat: ChatInstance) => (
                <motion.li
                  key={chat.id}
                  layout
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 20, transition: { duration: 0.2 } }}
                >
                  <button
                    className={cn(
                      "w-full text-left flex items-center text-sm p-2 mx-2 rounded-md cursor-pointer transition-colors text-muted-foreground hover:text-white hover:bg-white/10 group",
                      activeChatId === chat.id && "bg-white/10 text-white"
                    )}
                    onClick={() => setActiveChatId(chat.id)}
                  >
                    <MessageSquare className="w-4 h-4 mr-2" />
                    <span className="truncate flex-1">{getChatName(chat)}</span>
                    <Trash2 
                      className="w-4 h-4 ml-2 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity hover:text-destructive"
                      onClick={(e) => { e.stopPropagation(); removeChat(chat.id); }}
                    />
                  </button>
                </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>

      <div className="p-2 border-t border-white/5">
        <Button variant="ghost" onClick={onOpenSettings} className="w-full justify-start glow-on-hover">
          <Settings className="w-4 h-4 mr-2" /> Settings
        </Button>
      </div>
    </motion.aside>
  )
}

const MobileHeader = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="md:hidden flex items-center justify-between p-2 border-b border-white/10">
      <h1 className="font-headline text-xl font-bold text-white flex items-center gap-2">
        <Rocket className="text-primary w-5 h-5" /> ChatWave
      </h1>
      {children}
    </div>
  )
}
