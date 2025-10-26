
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useToast } from "@/hooks/use-toast";
import type { Model, ChatInstance, Provider, SarvamApiKey } from "@/lib/types";
import { PlusCircle, MessageSquare, Settings, Trash2, Music } from "lucide-react";
import ChatPanel from '@/components/ChatPanel';
import VoicePanel from '@/components/VoicePanel';
import { ApiKeyDialog } from '@/components/ApiKeyDialog';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarItem, SidebarList } from '@/components/Sidebar';
import { AnimatePresence, motion } from 'framer-motion';

type ActiveTab = 'chat' | 'voice';

export default function App() {
  const [apiKeys, setApiKeys] = useState<{ openrouter?: string; gemini?: string; a4f?: string; sarvam?: string; }>({});
  const [isApiDialogOpen, setIsApiDialogOpen] = useState(false);
  
  const [models, setModels] = useState<{openrouter: Model[], gemini: Model[], a4f: Model[]}>({ openrouter: [], gemini: [], a4f: [] });
  const [isModelsLoading, setIsModelsLoading] = useState(false);
  
  const [chats, setChats] = useState<ChatInstance[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('chat');

  const { toast } = useToast();

  const fetchModelsForProvider = useCallback((provider: Provider, forceApiKey?: string) => {
    const apiKey = forceApiKey || apiKeys[provider];
    if (!apiKey) {
      toast({ variant: 'destructive', title: 'API Key Missing', description: `Please set the ${provider} API key in Settings.`})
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
      if (provider === 'openrouter' || provider === 'a4f') {
        fetchedModels = data.data.map((m: any) => ({ ...m, provider }));
      } else if (provider === 'gemini') {
        fetchedModels = data.models.map((m: any) => ({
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
    const sarvamKey = localStorage.getItem('sarvam_api_key');

    const loadedKeys: { openrouter?: string; gemini?: string; a4f?: string, sarvam?: string } = {};
    if (openrouterKey) loadedKeys.openrouter = openrouterKey;
    if (geminiKey) loadedKeys.gemini = geminiKey;
    if (a4fKey) loadedKeys.a4f = a4fKey;
    if (sarvamKey) loadedKeys.sarvam = sarvamKey;
    setApiKeys(loadedKeys);
    
    if (openrouterKey) fetchModelsForProvider('openrouter', openrouterKey);
    if (geminiKey) fetchModelsForProvider('gemini', geminiKey);
    if (a4fKey) fetchModelsForProvider('a4f', a4fKey);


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

  // Persist state to localStorage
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
  
  const handleApiKeySave = (provider: Provider | SarvamApiKey, newApiKey: string) => {
    const trimmedKey = newApiKey.trim();
    const newKeys = { ...apiKeys, [provider]: trimmedKey };
    setApiKeys(newKeys);
    localStorage.setItem(`${provider}_api_key`, trimmedKey);
    if(trimmedKey) {
        if (provider !== 'sarvam') {
          fetchModelsForProvider(provider, trimmedKey);
        }
        toast({ title: 'API Key Saved', description: `${provider} key has been updated.`});
    } else {
        localStorage.removeItem(`${provider}_api_key`);
        if (provider !== 'sarvam') {
          setModels(prev => ({ ...prev, [provider]: [] }));
        }
        toast({ title: 'API Key Cleared', description: `${provider} key has been removed.`});
    }
    setIsApiDialogOpen(false);
  };

  const addChat = () => {
    const newChat: ChatInstance = { 
      id: `chat_${Date.now()}`,
      name: `New Chat`,
      messages: [],
      provider: 'openrouter',
      isStreaming: true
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

  const getChatName = (chat: ChatInstance) => {
    if(chat.messages && chat.messages.length > 0 && chat.messages[0].content) {
      return chat.messages[0].content.substring(0, 30);
    }
    return chat.name;
  }

  return (
    <>
      <div className="flex h-dvh w-dvw text-sm">
        <Sidebar>
            <SidebarHeader>
                <h2 className="text-xl font-headline font-semibold text-white">GlassAI Studio</h2>
            </SidebarHeader>
            <SidebarContent className="p-2">
                <SidebarList>
                    <SidebarItem isActive={activeTab === 'chat'} onClick={() => setActiveTab('chat')}>
                        <MessageSquare className="w-4 h-4 mr-2" /> Chat
                    </SidebarItem>
                     <SidebarItem isActive={activeTab === 'voice'} onClick={() => setActiveTab('voice')}>
                        <Music className="w-4 h-4 mr-2" /> Text to Voice
                    </SidebarItem>
                </SidebarList>

                {activeTab === 'chat' && (
                  <>
                    <div className="mt-4 text-xs font-medium text-muted-foreground/80 px-2 mb-2">Recent Chats</div>
                    <SidebarList>
                      <SidebarItem onClick={addChat} className="text-accent hover:text-white">
                          <PlusCircle className="w-4 h-4 mr-2" /> New Chat
                      </SidebarItem>
                      <AnimatePresence>
                        {chats.map(chat => (
                            <motion.div
                              key={chat.id}
                              layout
                              initial={{ opacity: 0, y: -10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, x: -20, transition: { duration: 0.2 } }}
                            >
                              <SidebarItem 
                                  isActive={activeChatId === chat.id}
                                  onClick={() => setActiveChatId(chat.id)}
                                  className="group"
                              >
                                <MessageSquare className="w-4 h-4 mr-2" />
                                <span className="truncate flex-1">{getChatName(chat)}</span>
                                <Trash2 
                                    className="w-4 h-4 ml-2 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={(e) => { e.stopPropagation(); removeChat(chat.id); }}
                                />
                              </SidebarItem>
                            </motion.div>
                        ))}
                      </AnimatePresence>
                    </SidebarList>
                  </>
                )}
            </SidebarContent>
            <SidebarFooter>
                <SidebarList>
                    <SidebarItem onClick={() => setIsApiDialogOpen(true)}>
                        <Settings className="w-4 h-4 mr-2" /> Settings
                    </SidebarItem>
                </SidebarList>
            </SidebarFooter>
        </Sidebar>
        
        <main className="flex-1 flex flex-col h-dvh relative">
          <AnimatePresence mode="wait">
            {activeTab === 'chat' && activeChat && (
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
                    models={[...models.openrouter, ...models.gemini, ...models.a4f]}
                    isModelsLoading={isModelsLoading}
                    apiKeys={apiKeys}
                    onModelsNeedUpdate={fetchModelsForProvider}
                />
              </motion.div>
            )}
             {activeTab === 'chat' && !activeChat && (
              <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <h2 className="text-2xl font-headline">Welcome to GlassAI Studio</h2>
                  <p>Start a new chat from the sidebar.</p>
                </div>
              </div>
            )}
            {activeTab === 'voice' && (
               <motion.div
                key="voice-panel"
                className="w-full h-full"
                initial={{ opacity: 0.5, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.5, scale: 0.98 }}
                transition={{ duration: 0.2 }}
              >
                <VoicePanel apiKey={apiKeys.sarvam} />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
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
