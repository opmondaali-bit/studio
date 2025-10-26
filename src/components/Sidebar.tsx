
"use client";

import { createContext, useContext, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { PanelLeft } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";

interface SidebarContextProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  isMobile: boolean;
}

const SidebarContext = createContext<SidebarContextProps | undefined>(undefined);

export function useSidebar() {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider");
  }
  return context;
}

export function Sidebar({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(true);
  const isMobile = useIsMobile();
  
  const finalIsOpen = isMobile ? isOpen : true;

  return (
    <SidebarContext.Provider value={{ isOpen: finalIsOpen, setIsOpen, isMobile }}>
       <AnimatePresence>
        {(isMobile && isOpen) && (
            <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsOpen(false)}
                className="fixed inset-0 bg-black/60 z-40 md:hidden"
            />
        )}
       </AnimatePresence>
       
      <motion.aside
        initial={false}
        animate={isMobile ? { x: isOpen ? 0 : '-100%' } : { width: isOpen ? '260px' : '0px' }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        className={cn(
            "bg-black/30 backdrop-blur-xl border-r border-white/10 flex flex-col z-50",
            isMobile ? "fixed top-0 left-0 h-full w-64" : "relative h-dvh shrink-0"
        )}
      >
        {children}
      </motion.aside>
    </SidebarContext.Provider>
  );
}

export function SidebarHeader({ children, className }: { children: React.ReactNode, className?: string }) {
    return <div className={cn("p-4 border-b border-white/10 flex-shrink-0", className)}>{children}</div>;
}

export function SidebarContent({ children, className }: { children: React.ReactNode, className?: string }) {
    return <div className={cn("flex-1 overflow-y-auto", className)}>{children}</div>;
}

export function SidebarFooter({ children, className }: { children: React.ReactNode, className?: string }) {
    return <div className={cn("p-2 border-t border-white/10 flex-shrink-0", className)}>{children}</div>;
}

export function SidebarList({ children, className }: { children: React.ReactNode, className?: string }) {
    return <ul className={cn("space-y-1", className)}>{children}</ul>;
}

export function SidebarItem({ children, className, isActive, ...props }: React.ComponentProps<'li'> & { isActive?: boolean }) {
    return (
        <li 
            className={cn(
                "flex items-center text-sm p-2 mx-2 rounded-md cursor-pointer transition-colors text-muted-foreground hover:text-white hover:bg-white/10",
                isActive && "bg-white/10 text-white",
                className
            )}
            {...props}
        >
            {children}
        </li>
    );
}

export function SidebarToggle() {
    const { setIsOpen } = useSidebar();
    return (
        <button onClick={() => setIsOpen(true)} className="fixed top-4 left-4 z-50 md:hidden p-2 rounded-md bg-black/50 backdrop-blur-sm">
            <PanelLeft className="w-5 h-5"/>
        </button>
    )
}
