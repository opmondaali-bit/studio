
"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import type { Provider, SarvamApiKey } from "@/lib/types";

interface ApiKeyInputProps {
  provider: Provider | SarvamApiKey;
  providerName: string;
  initialKey?: string;
  onSave: (provider: Provider | SarvamApiKey, key: string) => void;
}

function ApiKeyInput({ provider, providerName, initialKey = '' }: ApiKeyInputProps) {
  const [key, setKey] = useState(initialKey);
  const [showKey, setShowKey] = useState(false);
  const { onApiKeySave, onClose } = useDialogContext();

  useEffect(() => {
    setKey(initialKey);
  }, [initialKey]);

  const handleSave = () => {
    onApiKeySave(provider, key);
  }
  const handleClear = () => {
    setKey('');
    onApiKeySave(provider, '');
  };

  return (
    <div className="grid grid-cols-1 gap-2">
      <Label htmlFor={`${provider}-api-key`} className="text-sm font-medium flex items-center">
        <KeyRound className="w-4 h-4 mr-2 text-accent" />
        {providerName} API Key
      </Label>
      <div className="relative">
        <Input
          id={`${provider}-api-key`}
          type={showKey ? 'text' : 'password'}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          className="col-span-3 glass-input pr-10"
          placeholder={`Enter your ${providerName} key...`}
          onKeyDown={(e) => e.key === 'Enter' && handleSave()}
        />
        <button
          type="button"
          onClick={() => setShowKey(!showKey)}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-primary"
        >
          {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <div className="flex justify-end gap-2 mt-2">
        <Button onClick={handleClear} variant="ghost" size="sm">Clear</Button>
        <Button onClick={handleSave} variant="secondary" size="sm">Save</Button>
      </div>
    </div>
  );
}

const DialogContext = React.createContext<{
  onApiKeySave: (provider: Provider | SarvamApiKey, key: string) => void;
  onClose: () => void;
}>({
  onApiKeySave: () => {},
  onClose: () => {},
});

const useDialogContext = () => React.useContext(DialogContext);


export function ApiKeyDialog({ open, apiKeys, onApiKeySave, onClose }: { open: boolean, apiKeys: { openrouter?: string; gemini?: string; a4f?: string; sarvam?: string }, onApiKeySave: (provider: Provider | SarvamApiKey, key: string) => void, onClose: () => void }) {
  
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md glass-card border-white/20">
        <DialogHeader>
          <DialogTitle className="font-headline text-primary">API Key Settings</DialogTitle>
          <DialogDescription>
            Your keys are stored securely in your browser's local storage and are never exposed.
          </DialogDescription>
        </DialogHeader>
        <DialogContext.Provider value={{ onApiKeySave, onClose }}>
          <div className="grid gap-6 py-4">
            <ApiKeyInput
              provider="openrouter"
              providerName="OpenRouter.ai"
              initialKey={apiKeys.openrouter}
            />
            <ApiKeyInput
              provider="gemini"
              providerName="Google Gemini"
              initialKey={apiKeys.gemini}
            />
            <ApiKeyInput
              provider="a4f"
              providerName="A4F.co"
              initialKey={apiKeys.a4f}
            />
             <ApiKeyInput
              provider="sarvam"
              providerName="Sarvam AI"
              initialKey={apiKeys.sarvam}
            />
          </div>
        </DialogContext.Provider>
        <DialogFooter>
          <Button onClick={onClose} variant="outline">Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

