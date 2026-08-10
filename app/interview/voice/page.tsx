"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "framer-motion";
import { 
  ArrowLeft, 
  Mic, 
  BrainCircuit, 
  Activity, 
  CheckCircle2, 
  Loader2, 
  Play, 
  StopCircle, 
  
  Sparkles,
  Bot,
  User,
  Quote
} from "lucide-react";

type Message = {
  role: "assistant" | "user";
  content: string;
};

// ============================================
// INTERACTIVE BACKGROUND CANVAS
// ============================================
function NeuralCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const particles: Array<{ x: number; y: number; vx: number; vy: number; size: number; color: string }> = [];
    // Purple, Fuchsia, Indigo theme for Voice AI
    const colors = ["#8b5cf6", "#d946ef", "#6366f1"]; 
    const particleCount = Math.min(Math.floor((width * height) / 18000), 50);

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        size: Math.random() * 2 + 0.5,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i++) {
        const p1 = particles[i];
        p1.x += p1.vx;
        p1.y += p1.vy;

        if (p1.x < 0 || p1.x > width) p1.vx *= -1;
        if (p1.y < 0 || p1.y > height) p1.vy *= -1;

        ctx.beginPath();
        ctx.arc(p1.x, p1.y, p1.size, 0, Math.PI * 2);
        ctx.fillStyle = p1.color;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 180) {
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = p1.color;
            ctx.globalAlpha = (1 - dist / 180) * 0.15;
            ctx.lineWidth = 0.6;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
      }
      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none z-0 opacity-40" />;
}

// ============================================
// MAIN COMPONENT
// ============================================
export default function VoiceInterviewPage() {
  const router = useRouter();

  // -------------------------
  // REFS (Interview Engine)
  // -------------------------
  const recognitionRef = useRef<any>(null);
  const interviewFinishedRef = useRef(false);
  const questionNumberRef = useRef(1);
  const historyRef = useRef("");

  // -------------------------
  // UI STATE
  // -------------------------
  const [resume, setResume] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [interviewFinished, setInterviewFinished] = useState(false);
  const [finalReport, setFinalReport] = useState("");

  // Spotlight Effect State
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { damping: 25, stiffness: 150 });
  const smoothY = useSpring(mouseY, { damping: 25, stiffness: 150 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [mouseX, mouseY]);

  // -------------------------
  // AI SPEAK
  // -------------------------
  function speak(text: string) {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onstart = () => {
      setIsAiSpeaking(true);
    };

    utterance.onend = () => {
      setIsAiSpeaking(false);
      if (interviewFinishedRef.current) return;
      setTimeout(() => {
        try {
          recognitionRef.current?.start();
        } catch (e) {
          // Handle potential already-started errors gracefully
          console.warn("Recognition start intercepted:", e);
        }
      }, 700);
    };

    window.speechSynthesis.speak(utterance);
  }

  // -------------------------
  // GEMINI
  // -------------------------
  async function askGemini(answer: string, question: number) {
    setLoading(true);
    try {
      const response = await fetch("/api/interview-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume,
          history: historyRef.current,
          answer,
          questionNumber: question,
        }),
      });

      const data = await response.json();

      // ===========================
      // INTERVIEW FINISHED
      // ===========================
      if (question > 5) {
        interviewFinishedRef.current = true;
        setInterviewFinished(true);
        setFinalReport(data.reply);
        
        setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
        
        if (typeof window !== "undefined" && window.speechSynthesis) {
          window.speechSynthesis.cancel();
          const endSpeech = new SpeechSynthesisUtterance("Interview completed. Processing your final report.");
          endSpeech.lang = "en-US";
          window.speechSynthesis.speak(endSpeech);
        }
        
        setLoading(false);
        return;
      }

      const aiMessage: Message = { role: "assistant", content: data.reply };
      setMessages((prev) => [...prev, aiMessage]);
      speak(data.reply);

    } catch (err) {
      console.error(err);
      setMessages((prev) => [...prev, { role: "assistant", content: "I encountered a neural synchronization error. Let's try again." }]);
    }
    setLoading(false);
  }

  // -------------------------
  // INITIALIZE
  // -------------------------
  useEffect(() => {
    const savedResume = localStorage.getItem("resume");
    if (!savedResume) {
      router.push("/resume-ai");
      return;
    }
    setResume(savedResume);

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech Recognition is not supported in this browser. Please use Chrome/Edge.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onstart = () => setRecording(true);
    recognition.onend = () => setRecording(false);
    recognition.onerror = (event: any) => {
      console.error(event);
      setRecording(false);
    };

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      const userMessage: Message = { role: "user", content: transcript };
      
      setMessages((prev) => [...prev, userMessage]);
      
      historyRef.current += `\nQuestion ${questionNumberRef.current}\nAnswer\n${transcript}\n`;

      if (questionNumberRef.current === 5) {
        await askGemini(transcript, 6);
        return;
      }

      questionNumberRef.current++;
      setQuestionNumber(questionNumberRef.current);
      await askGemini(transcript, questionNumberRef.current);
    };

    recognitionRef.current = recognition;
    
    // Cleanup synthesis on unmount
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [router]);

  async function startInterview() {
    if (interviewStarted) return;

    interviewFinishedRef.current = false;
    questionNumberRef.current = 1;
    historyRef.current = "";

    setQuestionNumber(1);
    setInterviewFinished(false);
    setFinalReport("");
    setInterviewStarted(true);

    setMessages([{ role: "assistant", content: "Initializing neural voice protocols... Let's begin the interview." }]);
    
    await askGemini("", 1);
  }

  // Helper to safely get the current status message
  const getCurrentStatusText = () => {
    if (loading) return "Processing neural input...";
    if (isAiSpeaking) return "Alpha Core is speaking...";
    if (recording) return "Listening to your response...";
    if (interviewFinished) return "Interview successfully concluded.";
    if (interviewStarted) return "Awaiting voice input...";
    return "System ready for deployment.";
  };

  return (
    <div className="min-h-screen bg-[#030712] text-slate-200 flex flex-col font-sans overflow-hidden selection:bg-fuchsia-500/30 selection:text-fuchsia-200 relative">
      <NeuralCanvas />

      {/* Ambient Deep Glows */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-fuchsia-600/10 blur-[150px]" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-600/10 blur-[150px]" />
      </div>

      {/* Grid Pattern Overlay */}
      <div className="absolute inset-0 -z-10 opacity-[0.03] bg-[linear-gradient(to_right,#808080_1px,transparent_1px),linear-gradient(to_bottom,#808080_1px,transparent_1px)] bg-[size:24px_24px]" />

      {/* ================= HEADER ================= */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-20 flex-shrink-0 border-b border-white/5 bg-slate-950/50 backdrop-blur-2xl px-6 py-4 shadow-2xl"
      >
        <div className="max-w-[1600px] mx-auto flex items-center justify-between w-full">
          <div className="flex items-center gap-6">
            <button
              onClick={() => router.push("/resume-ai")}
              className="group flex items-center gap-2 text-slate-400 hover:text-fuchsia-400 transition-colors text-sm font-semibold"
            >
              <div className="p-2 rounded-full bg-slate-900 border border-slate-800 group-hover:border-fuchsia-500/50 transition-colors">
                <ArrowLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
              </div>
              <span className="hidden sm:block">Back to Analyzer</span>
            </button>
            
            <div className="h-6 w-px bg-slate-800 hidden sm:block" />
            
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-gradient-to-br from-fuchsia-500 to-indigo-600 shadow-[0_0_15px_rgba(217,70,239,0.3)]">
                <Mic className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black tracking-tight bg-gradient-to-r from-fuchsia-400 to-indigo-400 bg-clip-text text-transparent">
                  Alpha Voice Protocol
                </h1>
                <p className="text-xs text-slate-400 font-medium tracking-wide">Neural Interview Engine</p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800">
              <Activity className="w-3.5 h-3.5 text-slate-400" />
              <div className={`w-2 h-2 rounded-full ${interviewStarted && !interviewFinished ? "bg-emerald-500 animate-pulse" : "bg-slate-600"}`} />
              <span className="text-xs font-semibold text-slate-300">
                {interviewStarted ? "Session Active" : "Standby"}
              </span>
            </div>
          </div>
        </div>
      </motion.header>

      {/* ================= MAIN LAYOUT ================= */}
      <div className="relative z-10 flex-1 flex w-full max-w-[1600px] mx-auto p-4 sm:p-6 lg:p-8 gap-6 h-[calc(100vh-80px)]">
        
        {/* ================= PROGRESS SIDEBAR ================= */}
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="hidden lg:flex flex-col w-64 xl:w-80 rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-white/10 shadow-2xl p-6 relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 blur-[50px] rounded-full pointer-events-none" />
          
          <h3 className="text-sm font-bold text-slate-300 uppercase tracking-widest mb-8 flex items-center gap-2">
            <Activity className="w-4 h-4 text-fuchsia-400" /> Session Status
          </h3>

          <div className="space-y-6 relative before:absolute before:inset-y-0 before:left-[11px] before:w-[2px] before:bg-slate-800">
            {[1, 2, 3, 4, 5].map((step) => {
              const isPast = step < questionNumber;
              const isCurrent = step === questionNumber && !interviewFinished;
              const isUpcoming = step > questionNumber;

              return (
                <div key={step} className="relative flex items-center gap-4 z-10">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors duration-300 ${
                    isPast ? "bg-fuchsia-500 border-fuchsia-500 shadow-[0_0_10px_rgba(217,70,239,0.5)]" :
                    isCurrent ? "bg-slate-900 border-fuchsia-400 shadow-[0_0_10px_rgba(217,70,239,0.3)]" :
                    "bg-slate-900 border-slate-700"
                  }`}>
                    {isPast ? <CheckCircle2 className="w-3.5 h-3.5 text-white" /> : <span className={`text-[10px] font-bold ${isCurrent ? "text-fuchsia-400" : "text-slate-500"}`}>{step}</span>}
                  </div>
                  <div>
                    <h4 className={`text-sm font-bold transition-colors ${isPast || isCurrent ? "text-slate-200" : "text-slate-600"}`}>
                      Question {step}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {isPast ? "Completed" : isCurrent ? "In Progress" : "Pending"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-auto pt-6 border-t border-slate-800/50">
            <div className="bg-slate-950/50 rounded-xl p-4 border border-slate-800">
              <p className="text-xs text-slate-400 mb-1 font-medium">Current Subroutine</p>
              <p className="text-sm font-bold text-fuchsia-400 animate-pulse">{getCurrentStatusText()}</p>
            </div>
          </div>
        </motion.div>

        {/* ================= MAIN CONSOLE ================= */}
        <motion.div 
          className="flex-1 flex flex-col h-full rounded-[2rem] bg-[#0d1117]/80 backdrop-blur-xl border border-slate-700/60 shadow-2xl relative overflow-hidden group"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {/* Spotlight Hover */}
          <motion.div
            className="pointer-events-none absolute -inset-px opacity-0 group-hover:opacity-100 transition-opacity duration-500 z-10 rounded-[2rem]"
            style={{
              background: useTransform(
                [smoothX, smoothY],
                ([latestX, latestY]) => `radial-gradient(600px circle at ${latestX}px ${latestY}px, rgba(217, 70, 239, 0.08), transparent 40%)`
              ),
            }}
          />

          {!interviewStarted && !interviewFinished ? (
            // ================= START SCREEN =================
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center relative z-20">
              <div className="relative mb-8">
                <div className="absolute inset-0 bg-fuchsia-500/20 blur-[60px] rounded-full" />
                <div className="w-32 h-32 rounded-full border border-fuchsia-500/30 bg-slate-900/80 flex items-center justify-center shadow-[0_0_50px_rgba(217,70,239,0.2)] relative z-10">
                  <BrainCircuit className="w-14 h-14 text-fuchsia-400" />
                </div>
                <div className="absolute -inset-4 rounded-full border border-indigo-500/20 animate-[spin_10s_linear_infinite]" />
                <div className="absolute -inset-8 rounded-full border border-fuchsia-500/10 animate-[spin_15s_linear_infinite_reverse]" />
              </div>
              
              <h2 className="text-3xl font-black text-white mb-4">Neural Interaction Protocol</h2>
              <p className="text-slate-400 max-w-lg mb-10 leading-relaxed font-medium">
                Initiate the mock interview. The AI will audibly prompt you with questions tailored to your resume constraints. Ensure your microphone is active and speak clearly.
              </p>

              <button
                onClick={startInterview}
                className="group relative flex items-center gap-3 px-8 py-4 rounded-full bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white font-bold text-lg hover:shadow-[0_0_30px_rgba(217,70,239,0.4)] transition-all hover:scale-105 duration-300 overflow-hidden"
              >
                <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
                <Play className="w-5 h-5 fill-white relative z-10" />
                <span className="relative z-10">Initiate Sequence</span>
              </button>
            </div>
          ) : !interviewFinished ? (
            // ================= ACTIVE INTERVIEW CONSOLE =================
            <div className="flex-1 flex flex-col relative z-20">
              {/* Dynamic Center Visualizer */}
              <div className="flex-[0.6] flex items-center justify-center border-b border-slate-800/50 bg-slate-900/30 relative overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(217,70,239,0.05)_0%,transparent_70%)] pointer-events-none" />
                
                <AnimatePresence mode="wait">
                  {loading ? (
                    <motion.div 
                      key="loading"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      className="flex flex-col items-center"
                    >
                      <Loader2 className="w-16 h-16 text-indigo-400 animate-spin mb-4" />
                      <p className="text-indigo-300 font-mono text-sm font-bold tracking-widest uppercase">Processing</p>
                    </motion.div>
                  ) : isAiSpeaking ? (
                    <motion.div 
                      key="ai-speaking"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: [1, 1.1, 1], opacity: 1 }}
                      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      className="relative"
                    >
                      <div className="absolute inset-0 bg-fuchsia-500/30 blur-[40px] rounded-full" />
                      <div className="w-32 h-32 rounded-full bg-gradient-to-br from-fuchsia-500 to-indigo-600 flex items-center justify-center shadow-[0_0_60px_rgba(217,70,239,0.5)] relative z-10">
                        <BrainCircuit className="w-12 h-12 text-white animate-pulse" />
                      </div>
                      {/* Pulse rings */}
                      <div className="absolute inset-0 rounded-full border-2 border-fuchsia-400 animate-ping" />
                    </motion.div>
                  ) : recording ? (
                    <motion.div 
                      key="user-speaking"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      className="relative flex flex-col items-center"
                    >
                      <div className="absolute inset-0 bg-rose-500/20 blur-[50px] rounded-full" />
                      <div className="flex items-center justify-center gap-2 h-32 relative z-10">
                        {[1, 2, 3, 4, 5].map((bar) => (
                          <motion.div
                            key={bar}
                            animate={{ height: ["20%", "100%", "20%"] }}
                            transition={{ duration: 0.8 + Math.random() * 0.5, repeat: Infinity, ease: "easeInOut", delay: bar * 0.1 }}
                            className="w-3 rounded-full bg-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.6)]"
                          />
                        ))}
                      </div>
                      <p className="absolute -bottom-8 text-rose-400 font-mono text-sm font-bold tracking-widest uppercase animate-pulse">Recording</p>
                    </motion.div>
                  ) : (
                    <motion.div 
                      key="standby"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      className="w-32 h-32 rounded-full border-2 border-slate-700 bg-slate-800 flex items-center justify-center shadow-inner"
                    >
                      <Activity className="w-10 h-10 text-slate-500" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Subtitles / Live Transcript Area */}
              <div className="flex-[0.4] bg-[#0d1117] p-6 sm:p-10 relative overflow-hidden flex flex-col justify-end pb-8">
                {/* Fade out top mask */}
                <div className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-b from-[#0d1117] to-transparent z-10 pointer-events-none" />
                
                <div className="flex-1 overflow-y-auto scrollbar-none flex flex-col justify-end space-y-4 max-h-[300px]">
                  {messages.slice(-3).map((msg, idx, arr) => {
                    const isLatest = idx === arr.length - 1;
                    return (
                      <motion.div 
                        key={idx}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: isLatest ? 1 : 0.4, scale: isLatest ? 1 : 0.98 }}
                        className={`flex flex-col gap-2 ${msg.role === "user" ? "items-end" : "items-start"}`}
                      >
                        <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${msg.role === "user" ? "text-rose-400" : "text-fuchsia-400"}`}>
                          {msg.role === "user" ? <User className="w-3 h-3" /> : <Bot className="w-3 h-3" />}
                          {msg.role === "user" ? "You" : "Alpha Core"}
                        </div>
                        <div className={`px-6 py-4 rounded-3xl max-w-[85%] sm:max-w-[75%] ${
                          msg.role === "user" 
                            ? "bg-slate-800/80 border border-slate-700 text-slate-200 rounded-tr-sm" 
                            : "bg-fuchsia-900/20 border border-fuchsia-500/20 text-fuchsia-100 rounded-tl-sm"
                        }`}>
                          <p className="text-sm sm:text-base leading-relaxed font-medium">
                            {msg.content}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })}
                  
                  {/* Realtime placeholder for user speaking */}
                  {recording && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-2 items-end">
                       <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-400">
                          <User className="w-3 h-3" /> You
                        </div>
                        <div className="px-6 py-4 rounded-3xl max-w-[75%] bg-slate-800/40 border border-slate-700/50 text-slate-400 rounded-tr-sm italic">
                          Listening...
                        </div>
                    </motion.div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            // ================= FINAL REPORT SCREEN =================
            <div className="flex-1 overflow-y-auto p-6 sm:p-10 bg-[#0d1117] relative z-20 scrollbar-thin scrollbar-thumb-fuchsia-500/20 scrollbar-track-transparent">
              <div className="max-w-3xl mx-auto">
                <div className="flex items-center gap-4 mb-8 border-b border-slate-800 pb-6">
                  <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-[0_0_20px_rgba(16,185,129,0.3)]">
                    <CheckCircle2 className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black text-white">Diagnostic Concluded</h2>
                    <p className="text-slate-400 font-medium mt-1">Final Interview Report</p>
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-700 bg-slate-900/50 p-8 shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-40 h-40 bg-fuchsia-500/5 blur-[50px] rounded-full pointer-events-none" />
                  <Quote className="absolute top-6 right-6 w-10 h-10 text-slate-800" />
                  
                  <div className="prose prose-invert prose-fuchsia max-w-none relative z-10">
                    <pre className="whitespace-pre-wrap font-sans text-[15px] leading-relaxed text-slate-300 bg-transparent border-0 p-0 m-0 overflow-x-hidden">
                      {finalReport}
                    </pre>
                  </div>
                </div>

                <div className="mt-8 flex justify-center">
                  <button
                    onClick={() => router.push("/resume-ai")}
                    className="px-8 py-3 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold transition-all flex items-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" /> Return to Analyzer
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}