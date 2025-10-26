
"use client";

import { Bot, Download, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Message, PreviewContent, MessagePart } from "@/lib/types";
import PreviewPanel from "./PreviewPanel";
import { Button } from "./ui/button";
import { motion } from "framer-motion";
import Image from "next/image";

interface MessageBubbleProps {
  message?: Message;
  isLoading?: boolean;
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

const renderContent = (content: string | MessagePart[]) => {
  if (typeof content === 'string') {
    return { text: content, images: [] };
  }
  
  const textParts = content.filter(p => p.type === 'text').map(p => (p as { type: 'text', text: string }).text).join('\n');
  const imageParts = content.filter(p => p.type === 'image').map(p => {
    const part = p as { type: 'image', source: { mediaType: string, data: string } };
    return `data:${part.source.mediaType};base64,${part.source.data}`;
  });

  return { text: textParts, images: imageParts };
}


export default function MessageBubble({ message, isLoading }: MessageBubbleProps) {
  if (isLoading) {
    return (
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
            <Bot className="w-5 h-5 text-primary" />
        </div>
        <div className="bg-secondary/50 backdrop-blur-sm px-4 py-3 rounded-xl flex items-center border border-white/5">
          <motion.div
            className="w-2 h-2 bg-primary rounded-full"
            animate={{ scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
          />
           <motion.div
            className="w-2 h-2 bg-primary rounded-full mx-1"
            animate={{ scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
          />
           <motion.div
            className="w-2 h-2 bg-primary rounded-full"
            animate={{ scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
          />
        </div>
      </div>
    );
  }

  if (!message) return null;

  const isUser = message.role === 'user';
  const { text, images } = renderContent(message.content);
  const previewContent = !isUser ? getPreviewContent(text) : null;
  
  const handleDownload = () => {
    if (previewContent) {
        if (previewContent.type === 'html') {
            downloadFile(previewContent.content, 'source.html', 'text/html');
        } else if (previewContent.type === 'image') {
            const fileName = `image.${previewContent.content.includes('jpeg') ? 'jpg' : 'png'}`;
            downloadFile(previewContent.content, fileName, 'image/png');
        }
    } else {
        downloadFile(text, 'response.txt', 'text/plain');
    }
  };

  return (
    <div className={cn("flex items-start gap-4", isUser && "justify-end")}>
      {!isUser && (
        <motion.div 
            className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center ring-1 ring-white/5 shadow-lg shadow-black/20"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1 }}
        >
          <Bot className="w-5 h-5 text-primary" />
        </motion.div>
      )}
      <div className={cn("max-w-2xl flex flex-col group", isUser && "items-end")}>
        <motion.div
          className={cn(
            "bg-secondary/30 backdrop-blur-sm px-4 py-3 rounded-xl whitespace-pre-wrap border border-white/5 shadow-lg shadow-black/20 transition-shadow duration-300",
            isUser ? "bg-primary/20 text-white rounded-br-none hover:shadow-primary/20" : "rounded-bl-none hover:shadow-accent/10",
          )}
          whileHover={{ y: -2, boxShadow: isUser ? '0 0 15px hsl(var(--primary) / 0.3)' : '0 0 15px hsl(var(--accent) / 0.2)' }}
        >
          {images.map((img, i) => (
            <div key={i} className="relative w-full aspect-video rounded-md overflow-hidden mb-2 border border-white/10">
              <Image src={img} alt="User attachment" layout="fill" objectFit="contain" />
            </div>
          ))}
          {text && <p>{text}</p>}
        </motion.div>
        {previewContent && (
            <PreviewPanel type={previewContent.type} content={previewContent.content} />
        )}
        {!isUser && text && (
             <div className="flex gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button variant="ghost" size="sm" className="text-muted-foreground h-auto py-1 px-2 text-xs hover:bg-white/5 hover:text-white" onClick={handleDownload}>
                    <Download className="mr-1 h-3 w-3" /> Download
                </Button>
            </div>
        )}
      </div>
      {isUser && (
        <motion.div 
            className="flex-shrink-0 w-8 h-8 rounded-full bg-accent flex items-center justify-center ring-1 ring-white/5 shadow-lg shadow-accent/20"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1 }}
        >
          <User className="w-5 h-5 text-white" />
        </motion.div>
      )}
    </div>
  );
}
