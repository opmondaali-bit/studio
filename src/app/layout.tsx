import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: 'GlassAI Studio',
  description: 'A modern, premium, and glassy AI chat interface.',
};

const SpaceBackground = () => (
  <>
    <div id="stars1"></div>
    <div id="stars2"></div>
    <div id="stars3"></div>
    <div className="aurora">
      <div className="absolute top-[-15%] left-[5%] w-[40%] h-[60%] bg-primary/30 rounded-full animate-[pulse_12s_ease-in-out_infinite]" />
      <div className="absolute bottom-[-20%] right-[-5%] w-[35%] h-[60%] bg-accent/20 rounded-full animate-[pulse_15s_ease-in-out_infinite_3s]" />
      <div className="absolute top-[10%] right-[10%] w-[30%] h-[50%] bg-secondary/60 rounded-full animate-[pulse_18s_ease-in-out_infinite_6s]" />
    </div>
  </>
);

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased overflow-hidden">
        <div className="animated-background" />
        <SpaceBackground />
        <main className="h-dvh w-dvw p-4">
          <AnimatePresence>
            {children}
          </AnimatePresence>
        </main>
        <Toaster />
      </body>
    </html>
  );
}

// Add AnimatePresence to the imports
import { AnimatePresence } from 'framer-motion';
