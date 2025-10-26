
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ApiKeyDialog({ open, onSave, providerName, onClose }: { open: boolean, onSave: (key: string) => void, providerName: string, onClose: () => void }) {
  const [key, setKey] = useState('');

  const handleSave = () => {
    onSave(key);
    setKey('');
  };
  
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-[425px] glass-card border-white/20">
        <DialogHeader>
          <DialogTitle className="font-headline text-primary">Enter your {providerName} API Key</DialogTitle>
          <DialogDescription>
            Your key is saved securely in your browser's local storage.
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
              className="col-span-3 glass-input"
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleSave} variant="secondary">Save & Fetch Models</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
