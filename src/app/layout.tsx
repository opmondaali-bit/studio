import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: 'GlassAI Studio',
  description: 'A modern, premium, and glassy AI chat interface.',
};

const Aurora = () => (
  <div className="aurora">
    <div className="absolute top-[-10%] left-[10%] w-[40%] h-[50%] bg-primary/40 rounded-full animate-[pulse_8s_ease-in-out_infinite]" />
    <div className="absolute bottom-[-10%] right-[5%] w-[30%] h-[50%] bg-accent/30 rounded-full animate-[pulse_10s_ease-in-out_infinite_2s]" />
    <div className="absolute top-[20%] right-[15%] w-[25%] h-[40%] bg-secondary/50 rounded-full animate-[pulse_12s_ease-in-out_infinite_4s]" />
  </div>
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
        <Aurora />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
