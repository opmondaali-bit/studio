
"use client";

import { useState } from 'react';
import { useToast } from "@/hooks/use-toast";
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import { Slider } from './ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Download, Loader2, Play } from 'lucide-react';
import { SarvamVoice } from '@/lib/types';

interface VoicePanelProps {
  apiKey?: string;
}

const voices: SarvamVoice[] = [
    { voice_id: "en-IN-Anushka-female", language: "en", gender: "female", name: "Anushka" },
    { voice_id: "en-IN-Kareena-female", language: "en", gender: "female", name: "Kareena (News)" , style: "newscaster"},
    { voice_id: "hi-IN-Jaivin-male", language: "hi", gender: "male", name: "Jaivin" },
    { voice_id: "hi-IN-Swara-female", language: "hi", gender: "female", name: "Swara" },
    { voice_id: "bn-IN-Tanisha-female", language: "bn", gender: "female", name: "Tanisha"},
    { voice_id: "ta-IN-Valluvar-male", language: "ta", gender: "male", name: "Valluvar"},
    { voice_id: "te-IN-Mohan-male", language: "te", gender: "male", name: "Mohan"},
    { voice_id: "gu-IN-Niranjan-male", language: "gu", gender: "male", name: "Niranjan"},
    { voice_id: "mr-IN-Aarohi-female", language: "mr", gender: "female", name: "Aarohi"},
    { voice_id: "kn-IN-Gagan-male", language: "kn", gender: "male", name: "Gagan"},
];


export default function VoicePanel({ apiKey }: VoicePanelProps) {
    const [text, setText] = useState('');
    const [language, setLanguage] = useState('en');
    const [voice, setVoice] = useState('en-IN-Anushka-female');
    const [pace, setPace] = useState(1.0);
    const [pitch, setPitch] = useState(1.0);
    const [loudness, setLoudness] = useState(1.0);
    const [samplingRate, setSamplingRate] = useState('24000');
    
    const [isLoading, setIsLoading] = useState(false);
    const [audioUrl, setAudioUrl] = useState<string | null>(null);

    const { toast } = useToast();

    const filteredVoices = voices.filter(v => v.language === language);

    const handleLanguageChange = (lang: string) => {
        setLanguage(lang);
        const firstVoice = voices.find(v => v.language === lang);
        if (firstVoice) {
            setVoice(firstVoice.voice_id);
        }
    }

    const handleGenerate = async () => {
        if (!apiKey) {
            toast({ variant: 'destructive', title: 'API Key Missing', description: 'Please set the Sarvam API key in Settings.' });
            return;
        }
        if (!text.trim()) {
            toast({ variant: 'destructive', title: 'Input Missing', description: 'Please enter some text to generate audio.' });
            return;
        }
        
        setIsLoading(true);
        setAudioUrl(null);

        try {
            const response = await fetch('/api/tts', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    input: text,
                    voice: voice,
                    language: language,
                    pace: pace,
                    pitch: pitch,
                    loudness: loudness,
                    sampling_rate: parseInt(samplingRate),
                }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.details || errorData.error || 'Failed to generate audio.');
            }

            const audioBlob = await response.blob();
            const url = URL.createObjectURL(audioBlob);
            setAudioUrl(url);

        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Generation Failed', description: error.message });
        } finally {
            setIsLoading(false);
        }
    };


    return (
        <div className="flex flex-col h-full w-full p-4 md:p-6">
             <header className="flex-shrink-0 flex items-center justify-center p-4 border-b border-white/10">
                <h1 className="text-2xl font-headline text-primary">Text to Voice Synthesis</h1>
            </header>

            <div className="flex-1 overflow-y-auto p-4 md:p-6">
                <div className="max-w-4xl mx-auto grid gap-8">
                    {/* Input Section */}
                    <div className="grid gap-2">
                        <Label htmlFor="tts-input" className="text-lg font-medium">Your Text</Label>
                         <Textarea
                            id="tts-input"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            placeholder="Enter text to convert to speech..."
                            className="glass-input rounded-xl text-base w-full p-4 min-h-[150px] resize-y"
                            rows={5}
                        />
                    </div>

                    {/* Controls Section */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div className="grid gap-2">
                           <Label htmlFor="language-select">Language</Label>
                           <Select value={language} onValueChange={handleLanguageChange}>
                               <SelectTrigger id="language-select" className="glass-input">
                                   <SelectValue placeholder="Select language" />
                               </SelectTrigger>
                               <SelectContent className="glass-card">
                                   <SelectItem value="en">English</SelectItem>
                                   <SelectItem value="hi">Hindi</SelectItem>
                                   <SelectItem value="bn">Bengali</SelectItem>
                                   <SelectItem value="ta">Tamil</SelectItem>
                                   <SelectItem value="te">Telugu</SelectItem>
                                   <SelectItem value="gu">Gujarati</SelectItem>
                                   <SelectItem value="mr">Marathi</SelectItem>
                                   <SelectItem value="kn">Kannada</SelectItem>
                               </SelectContent>
                           </Select>
                        </div>
                        <div className="grid gap-2">
                           <Label htmlFor="voice-select">Voice</Label>
                           <Select value={voice} onValueChange={setVoice} disabled={!filteredVoices.length}>
                               <SelectTrigger id="voice-select" className="glass-input">
                                   <SelectValue placeholder="Select voice" />
                               </SelectTrigger>
                               <SelectContent className="glass-card">
                                   {filteredVoices.map(v => (
                                      <SelectItem key={v.voice_id} value={v.voice_id}>
                                        {v.name} ({v.gender})
                                      </SelectItem> 
                                   ))}
                               </SelectContent>
                           </Select>
                        </div>
                         <div className="grid gap-2">
                           <Label htmlFor="quality-select">Audio Quality</Label>
                           <Select value={samplingRate} onValueChange={setSamplingRate}>
                               <SelectTrigger id="quality-select" className="glass-input">
                                   <SelectValue placeholder="Select quality" />
                               </SelectTrigger>
                               <SelectContent className="glass-card">
                                   <SelectItem value="24000">24kHz (Standard)</SelectItem>
                                   <SelectItem value="44100">44.1kHz (High Quality)</SelectItem>
                               </SelectContent>
                           </Select>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="pace-slider">Pace ({pace.toFixed(1)})</Label>
                            <Slider id="pace-slider" value={[pace]} onValueChange={([v]) => setPace(v)} min={0.5} max={2.0} step={0.1} />
                        </div>
                         <div className="grid gap-2">
                            <Label htmlFor="pitch-slider">Pitch ({pitch.toFixed(1)})</Label>
                            <Slider id="pitch-slider" value={[pitch]} onValueChange={([v]) => setPitch(v)} min={0.5} max={2.0} step={0.1} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="loudness-slider">Loudness ({loudness.toFixed(1)})</Label>
                            <Slider id="loudness-slider" value={[loudness]} onValueChange={([v]) => setLoudness(v)} min={0.5} max={2.0} step={0.1} />
                        </div>
                    </div>

                    {/* Actions and Output */}
                    <div className="flex flex-col items-center gap-4">
                        <Button onClick={handleGenerate} disabled={isLoading} className="w-full max-w-sm text-lg py-6">
                            {isLoading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Play className="mr-2 h-5 w-5" />}
                            Generate Audio
                        </Button>

                        {audioUrl && (
                            <div className="w-full max-w-sm glass-card p-4 rounded-lg flex flex-col items-center gap-4">
                                <audio controls src={audioUrl} className="w-full">
                                    Your browser does not support the audio element.
                                </audio>
                                <Button asChild variant="secondary" className="w-full">
                                    <a href={audioUrl} download="generated_audio.mp3">
                                        <Download className="mr-2 h-4 w-4" />
                                        Download MP3
                                    </a>
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
