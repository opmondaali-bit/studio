
"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface PreviewPanelProps {
  type: 'html' | 'image';
  content: string;
  className?: string;
}

export default function PreviewPanel({ type, content, className }: PreviewPanelProps) {
  return (
    <motion.div 
      layout
      initial={{ opacity: 0, height: 0, marginTop: 0 }}
      animate={{ opacity: 1, height: 'auto', marginTop: '1rem' }}
      exit={{ opacity: 0, height: 0, marginTop: 0 }}
      className={cn("w-full h-96 relative overflow-hidden rounded-lg border border-white/10 shadow-md", className)}
    >
      {type === 'html' ? (
        <iframe
          srcDoc={content}
          title="Preview"
          sandbox="allow-scripts allow-modals"
          className="w-full h-full bg-white"
        />
      ) : (
        <div className="w-full h-full bg-black/30 flex items-center justify-center p-2">
           <Image 
              src={content} 
              alt="AI Generated Image" 
              fill
              className="object-contain"
           />
        </div>
      )}
    </motion.div>
  );
}
