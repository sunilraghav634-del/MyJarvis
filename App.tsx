/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";
import { Mic, MicOff, Volume2, VolumeX, Terminal, Cpu, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Define SpeechRecognition types for TypeScript
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: any) => void;
  onend: () => void;
}

declare global {
  interface Window {
    webkitSpeechRecognition: any;
    SpeechRecognition: any;
  }
}

export default function App() {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [response, setResponse] = useState("");
  const [history, setHistory] = useState<{ role: 'user' | 'jarvis', text: string }[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const synthesisRef = useRef<SpeechSynthesis | null>(null);
  const aiRef = useRef<any>(null);

  useEffect(() => {
    // Initialize Gemini AI
    if (process.env.GEMINI_API_KEY) {
      aiRef.current = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    }

    // Initialize Speech Recognition
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current!.continuous = false;
      recognitionRef.current!.interimResults = false;
      recognitionRef.current!.lang = 'en-US';

      recognitionRef.current!.onresult = (event: SpeechRecognitionEvent) => {
        const last = event.results.length - 1;
        const text = event.results[last][0].transcript;
        setTranscript(text);
        handleUserQuery(text);
      };

      recognitionRef.current!.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setError("Microphone access denied. Please enable it in your browser settings.");
        }
      };

      recognitionRef.current!.onend = () => {
        setIsListening(false);
      };
    } else {
      setError("Speech recognition is not supported in this browser.");
    }

    synthesisRef.current = window.speechSynthesis;

    return () => {
      if (recognitionRef.current) recognitionRef.current.stop();
      if (synthesisRef.current) synthesisRef.current.cancel();
    };
  }, []);

  const handleUserQuery = async (query: string) => {
    if (!query) return;

    setHistory(prev => [...prev, { role: 'user', text: query }]);
    
    try {
      if (!aiRef.current) throw new Error("AI not initialized");

      const response = await aiRef.current.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: query,
        config: {
          systemInstruction: "You are Jarvis, a highly intelligent, polite, and efficient AI assistant. Your tone is professional yet helpful, similar to Tony Stark's assistant. Keep your responses concise and direct for voice interaction.",
        },
      });

      const aiText = response.text;
      setResponse(aiText);
      setHistory(prev => [...prev, { role: 'jarvis', text: aiText }]);
      
      if (!isMuted) {
        speak(aiText);
      }
    } catch (err) {
      console.error("AI Error:", err);
      setError("Jarvis encountered an error processing your request.");
    }
  };

  const speak = (text: string) => {
    if (!synthesisRef.current) return;
    
    synthesisRef.current.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Try to find a good "Jarvis" voice (British male if possible)
    const voices = synthesisRef.current.getVoices();
    const jarvisVoice = voices.find(v => v.name.includes('Google UK English Male') || v.name.includes('British') || v.name.includes('Male'));
    if (jarvisVoice) utterance.voice = jarvisVoice;
    
    utterance.pitch = 0.9;
    utterance.rate = 1.0;
    
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    
    synthesisRef.current.speak(utterance);
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      setError(null);
      setTranscript("");
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-[#00f2ff] font-mono selection:bg-[#00f2ff]/30 flex flex-col items-center justify-center p-4 overflow-hidden">
      {/* Background Grid Effect */}
      <div className="fixed inset-0 bg-[linear-gradient(rgba(0,242,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(0,242,255,0.05)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,#050505_70%)] pointer-events-none" />

      {/* Header */}
      <motion.div 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="z-10 mb-8 flex items-center gap-3"
      >
        <div className="p-2 border border-[#00f2ff]/30 rounded-lg bg-[#00f2ff]/5">
          <Cpu className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-[0.2em] uppercase">Jarvis</h1>
          <p className="text-[10px] opacity-50 uppercase tracking-widest">System Online // v2.5.0</p>
        </div>
      </motion.div>

      {/* Main Interface */}
      <div className="relative z-10 w-full max-w-md flex flex-col items-center gap-12">
        
        {/* The Core / Visualizer */}
        <div className="relative group cursor-pointer" onClick={toggleListening}>
          {/* Outer Ring */}
          <motion.div 
            animate={{ 
              rotate: 360,
              scale: isSpeaking ? [1, 1.05, 1] : 1
            }}
            transition={{ 
              rotate: { duration: 10, repeat: Infinity, ease: "linear" },
              scale: { duration: 0.5, repeat: Infinity }
            }}
            className="w-64 h-64 rounded-full border border-[#00f2ff]/20 flex items-center justify-center"
          >
            {/* Middle Ring */}
            <motion.div 
              animate={{ rotate: -360 }}
              transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
              className="w-48 h-48 rounded-full border-2 border-dashed border-[#00f2ff]/40 flex items-center justify-center"
            />
          </motion.div>

          {/* Central Core */}
          <div className="absolute inset-0 flex items-center justify-center">
            <motion.div
              animate={{
                scale: isListening ? [1, 1.2, 1] : (isSpeaking ? [1, 1.1, 1] : 1),
                boxShadow: isListening 
                  ? "0 0 40px rgba(0,242,255,0.6)" 
                  : (isSpeaking ? "0 0 30px rgba(0,242,255,0.4)" : "0 0 20px rgba(0,242,255,0.2)")
              }}
              transition={{ duration: 0.8, repeat: Infinity }}
              className={`w-32 h-32 rounded-full flex items-center justify-center bg-gradient-to-br from-[#00f2ff]/20 to-[#00f2ff]/5 backdrop-blur-sm border border-[#00f2ff]/50`}
            >
              {isListening ? (
                <Mic className="w-12 h-12 animate-pulse" />
              ) : isSpeaking ? (
                <Volume2 className="w-12 h-12" />
              ) : (
                <Zap className="w-12 h-12 opacity-50 group-hover:opacity-100 transition-opacity" />
              )}
            </motion.div>
          </div>

          {/* Status Labels */}
          <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap">
            <AnimatePresence mode="wait">
              {isListening ? (
                <motion.span 
                  key="listening"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="text-xs uppercase tracking-[0.3em] text-[#00f2ff]"
                >
                  Listening...
                </motion.span>
              ) : isSpeaking ? (
                <motion.span 
                  key="speaking"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="text-xs uppercase tracking-[0.3em] text-[#00f2ff]"
                >
                  Speaking...
                </motion.span>
              ) : (
                <motion.span 
                  key="idle"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="text-xs uppercase tracking-[0.3em] opacity-40"
                >
                  System Idle
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Interaction Display */}
        <div className="w-full space-y-4 min-h-[120px]">
          <AnimatePresence mode="wait">
            {transcript && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-start gap-3"
              >
                <Terminal className="w-4 h-4 mt-1 opacity-50" />
                <p className="text-sm opacity-80 italic">"{transcript}"</p>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {response && (
              <motion.div 
                key={response}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 border border-[#00f2ff]/20 bg-[#00f2ff]/5 rounded-lg"
              >
                <p className="text-sm leading-relaxed">{response}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-6">
          <button 
            onClick={toggleListening}
            className={`p-4 rounded-full border transition-all duration-300 ${
              isListening 
                ? 'bg-red-500/20 border-red-500 text-red-500 shadow-[0_0_20px_rgba(239,68,68,0.4)]' 
                : 'bg-[#00f2ff]/10 border-[#00f2ff]/30 hover:bg-[#00f2ff]/20'
            }`}
          >
            {isListening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
          </button>

          <button 
            onClick={() => setIsMuted(!isMuted)}
            className="p-4 rounded-full border border-[#00f2ff]/30 bg-[#00f2ff]/10 hover:bg-[#00f2ff]/20 transition-all"
          >
            {isMuted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6" />}
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-red-500 text-[10px] uppercase tracking-widest text-center"
          >
            Error: {error}
          </motion.div>
        )}
      </div>

      {/* Footer Info */}
      <div className="fixed bottom-4 left-4 right-4 flex justify-between items-end z-10 opacity-30 text-[10px] uppercase tracking-widest">
        <div className="space-y-1">
          <p>Location: Classified</p>
          <p>Encryption: Active</p>
        </div>
        <div className="text-right space-y-1">
          <p>Network: Secure</p>
          <p>AI: Gemini 3 Flash</p>
        </div>
      </div>
    </div>
  );
}
