
"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "./ui/button";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PreviewContent } from "@/lib/types";
import Image from "next/image";

interface PreviewPanelProps {
  content: PreviewContent;
  onClose: () => void;
  className?: string;
}

export default function PreviewPanel({ content, onClose, className }: PreviewPanelProps) {
  return (
    <Card className={cn("flex flex-col bg-card/50 backdrop-blur-lg", className)}>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="font-headline text-lg">Live Preview</CardTitle>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-5 w-5" />
        </Button>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden">
        {content.type === 'html' ? (
          <iframe
            srcDoc={content.content}
            title="Preview"
            sandbox="allow-scripts allow-modals"
            className="w-full h-full border rounded-md bg-white"
          />
        ) : (
          <div className="w-full h-full border rounded-md bg-muted flex items-center justify-center p-4 relative">
             <Image 
                src={content.content} 
                alt="AI Generated Image" 
                fill
                style={{ objectFit: "contain" }}
             />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
