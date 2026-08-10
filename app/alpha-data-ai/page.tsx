"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, useScroll, useTransform, useMotionValue, useSpring } from "framer-motion";
import Link from "next/link";
import { useChat } from "@ai-sdk/react";
import {
  Sparkles,
  X,
  Send,
  Bot,
  User,
  Loader2,
  ArrowUpRight,
  Menu,
  X as XIcon,
  ChevronRight,
  Award,
  TrendingUp,
  MessageSquare,
  Shield,
  Cpu,
  Database,
  Cloud,
  Terminal,
  Zap,
} from "lucide-react";

// ============================================
// CANVAS BACKGROUND INTERACTIVE NEURAL NETWORK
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

    const particles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      color: string;
    }> = [];

    const colors = ["#22d3ee", "#3b82f6", "#a855f7"];
    const particleCount = Math.min(Math.floor((width * height) / 15000), 70);

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        size: Math.random() * 1.5 + 0.5,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    let mouseX = -1000;
    let mouseY = -1000;

    const handleMouseMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };
    window.addEventListener("mousemove", handleMouseMove);

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p1 = particles[i];
        p1.x += p1.vx;
        p1.y += p1.vy;

        if (p1.x < 0 || p1.x > width) p1.vx *= -1;
        if (p1.y < 0 || p1.y > height) p1.vy *= -1;

        const dxMouse = mouseX - p1.x;
        const dyMouse = mouseY - p1.y;
        const distMouse = Math.sqrt(dxMouse * dxMouse + dyMouse * dyMouse);
        if (distMouse < 150) {
          p1.x -= (dxMouse / distMouse) * 1.5;
          p1.y -= (dyMouse / distMouse) * 1.5;
        }

        ctx.beginPath();
        ctx.arc(p1.x, p1.y, p1.size, 0, Math.PI * 2);
        ctx.fillStyle = p1.color;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 150) {
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = p1.color;
            ctx.globalAlpha = (1 - dist / 150) * 0.2;
            ctx.lineWidth = 0.5;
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
      window.removeEventListener("mousemove", handleMouseMove);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none z-0 opacity-60" />;
}

// ============================================
// CHAT MESSAGE COMPONENT
// ============================================

const ChatMessage = ({ message }: { message: any }) => {
  const isUser = message.role === "user";
  const textParts = message.parts?.filter((part: any) => part.type === "text") || [];
  const text = textParts.map((part: any) => part.text).join(" ") || message.text || message.content;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 250, damping: 25 }}
      className={`flex ${isUser ? "justify-end" : "justify-start"} mb-6 w-full`}
    >
      <div className={`flex items-start gap-4 max-w-[85%] ${isUser ? "flex-row-reverse" : ""}`}>
        <div className={`relative p-2.5 rounded-2xl flex-shrink-0 shadow-lg ${
          isUser 
            ? "bg-gradient-to-br from-cyan-500 to-blue-600 shadow-cyan-500/20" 
            : "bg-slate-800 border border-slate-700 shadow-black/50"
        }`}>
          {isUser ? <User className="w-4 h-4 text-white" /> : <Terminal className="w-4 h-4 text-cyan-400" />}
          {!isUser && (
            <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-slate-900" />
          )}
        </div>
        <div className={`relative rounded-3xl px-6 py-4 shadow-xl backdrop-blur-md ${
          isUser 
            ? "bg-gradient-to-br from-cyan-600 to-blue-700 text-white rounded-tr-sm" 
            : "bg-slate-800/80 border border-slate-700/50 text-slate-200 rounded-tl-sm"
        }`}>
          <div className="whitespace-pre-wrap leading-relaxed text-[15px] font-medium tracking-wide">
            {text || "..."}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// ============================================
// MAIN COMPONENT
// ============================================

export default function Home() {
  const { messages, sendMessage, status } = useChat();
  const [input, setInput] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Mouse position for flashlight effect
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

  // Scroll logic
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleSend = async () => {
    if (!input.trim() || status === "streaming" || status === "submitted") return;
    const userMessage = input;
    setInput("");
    
    if(sendMessage) {
      await sendMessage({ text: userMessage });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const services = [
    {
      icon: Cpu,
      title: "Artificial Intelligence",
      description: "Build intelligent AI assistants, automate workflows, and enhance business decisions.",
      color: "from-cyan-400 to-blue-500",
      glowColor: "rgba(34, 211, 238, 0.15)",
    },
    {
      icon: Cloud,
      title: "Cloud Solutions",
      description: "Secure, scalable cloud infrastructure for modern enterprises with 99.99% uptime.",
      color: "from-blue-400 to-indigo-500",
      glowColor: "rgba(59, 130, 246, 0.15)",
    },
    {
      icon: Shield,
      title: "Cyber Security",
      description: "Protect critical systems and sensitive business information with enterprise-grade security.",
      color: "from-purple-400 to-pink-500",
      glowColor: "rgba(168, 85, 247, 0.15)",
    },
    {
      icon: Database,
      title: "Data Analytics",
      description: "Transform raw business data into meaningful insights for smarter decision-making.",
      color: "from-orange-400 to-red-500",
      glowColor: "rgba(249, 115, 22, 0.15)",
    },
  ];

  const stats = [
    { value: "1,247+", label: "Active Enterprise Users", icon: Award },
    { value: "99.99%", label: "Guaranteed Uptime", icon: Shield },
    { value: "98.5%", label: "AI Model Accuracy", icon: TrendingUp },
    { value: "42.8M", label: "Operations Processed", icon: Zap },
  ];

  return (
    <main className="min-h-screen bg-[#030712] text-white selection:bg-cyan-500 selection:text-black font-sans">
      <NeuralCanvas />

      {/* Floating Ambient Orbs */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-cyan-600/10 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[30%] h-[50%] rounded-full bg-blue-600/10 blur-[150px]" />
      </div>

      {/* ================= PREMIUM NAVBAR ================= */}
      <motion.nav
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className={`fixed top-4 left-0 right-0 z-40 transition-all duration-500 flex justify-center px-4`}
      >
        <div className={`w-full max-w-5xl rounded-full transition-all duration-500 ${
          scrolled
            ? "bg-[#0f172a]/80 backdrop-blur-2xl border border-slate-700/50 shadow-[0_8px_30px_rgb(0,0,0,0.5)] py-2 px-6"
            : "bg-transparent py-4 px-2 border border-transparent"
        }`}>
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="relative flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 shadow-[0_0_15px_rgba(34,211,238,0.4)]">
                <Cpu className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold tracking-tight text-slate-100">
                Alpha Data
              </span>
            </Link>

            <div className="hidden md:flex items-center gap-1 bg-slate-900/50 p-1 rounded-full border border-slate-800">
              {["Home", "Services", "About", "Contact"].map((item) => (
                <Link
                  key={item}
                  href={`#${item.toLowerCase()}`}
                  className="px-5 py-2 rounded-full text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-all"
                >
                  {item}
                </Link>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-4">
              <Link
                href="/dashboard"
                className="relative group px-6 py-2.5 rounded-full bg-white text-slate-950 text-sm font-bold overflow-hidden transition-all hover:scale-105"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-cyan-400 to-blue-400 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <span className="relative group-hover:text-white transition-colors duration-300">Dashboard</span>
              </Link>
            </div>

            <button
              onClick={() => setIsNavOpen(!isNavOpen)}
              className="md:hidden p-2 rounded-full bg-slate-800 text-white"
            >
              {isNavOpen ? <XIcon className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </motion.nav>

      {/* ================= HERO SECTION ================= */}
      <section className="relative min-h-screen flex items-center justify-center pt-24 pb-12 px-4 z-10">
        <div className="text-center max-w-6xl mx-auto">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 20 }}
            className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 mb-8 backdrop-blur-md"
          >
            <Sparkles className="w-4 h-4 text-cyan-400 animate-pulse" />
            <span className="text-xs font-bold text-cyan-300 tracking-wider uppercase">Enterprise Intelligence</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tighter leading-[1.1]"
          >
            Architecting The
            <br />
            <span className="bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 bg-clip-text text-transparent drop-shadow-sm">
              Future of Business
            </span>
          </motion.h1>
          
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="mt-6 text-lg md:text-2xl text-slate-400 max-w-3xl mx-auto font-medium"
          >
            Deploy autonomous AI ecosystems, scalable cloud architectures, and impenetrable security layers in minutes.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <Link
              href="/dashboard"
              className="w-full sm:w-auto px-8 py-4 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold hover:shadow-[0_0_30px_rgba(34,211,238,0.4)] transition-all flex items-center justify-center gap-2 group hover:scale-105 duration-300"
            >
              Deploy Infrastructure
              <ArrowUpRight className="w-5 h-5 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
            </Link>
            <button
              onClick={() => setIsOpen(true)}
              className="w-full sm:w-auto px-8 py-4 rounded-full bg-slate-800/50 backdrop-blur-xl border border-slate-700 text-white font-bold hover:bg-slate-700/50 transition-all flex items-center justify-center gap-2 group"
            >
              <Terminal className="w-5 h-5 text-cyan-400 group-hover:animate-pulse" />
              Initialize AI Chat
            </button>
          </motion.div>

          {/* Stats Grid */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
            className="mt-20 grid grid-cols-2 lg:grid-cols-4 gap-4"
          >
            {stats.map((stat, i) => {
              const Icon = stat.icon;
              return (
                <div key={i} className="bg-slate-900/40 backdrop-blur-md rounded-3xl border border-slate-800/60 p-6 text-left hover:bg-slate-800/40 transition-colors group">
                  <div className="p-3 bg-slate-800 rounded-2xl inline-block mb-4 group-hover:scale-110 transition-transform">
                    <Icon className="w-6 h-6 text-cyan-400" />
                  </div>
                  <h3 className="text-3xl font-black text-white tracking-tight">{stat.value}</h3>
                  <p className="text-sm font-medium text-slate-400 mt-1">{stat.label}</p>
                </div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* ================= SERVICES SECTION ================= */}
      <section id="services" className="relative py-32 px-4 z-10 bg-slate-950/50">
        <div className="max-w-7xl mx-auto">
          <div className="text-left mb-16 max-w-2xl">
            <h2 className="text-4xl md:text-6xl font-black text-white mb-4">
              Core <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">Capabilities</span>
            </h2>
            <p className="text-lg text-slate-400 font-medium">
              Enterprise-grade infrastructure designed for unparalleled performance, security, and scalability.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {services.map((service, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: index * 0.1 }}
                viewport={{ once: true }}
                className="group relative overflow-hidden rounded-[2.5rem] bg-slate-900/60 border border-slate-800 p-10 hover:border-slate-600 transition-colors"
              >
                {/* Dynamic Flashlight Hover Effect */}
                <motion.div
                  className="pointer-events-none absolute -inset-px opacity-0 group-hover:opacity-100 transition-opacity duration-500 z-10 rounded-[2.5rem]"
                  style={{
                    background: useTransform(
                      [smoothX, smoothY],
                      ([latestX, latestY]) =>
                        `radial-gradient(500px circle at ${latestX}px ${latestY}px, ${service.glowColor}, transparent 50%)`
                    ),
                  }}
                />
                
                <div className="relative z-20">
                  <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${service.color} p-0.5 mb-8 shadow-lg shadow-black/20 group-hover:scale-110 transition-transform duration-500`}>
                    <div className="w-full h-full bg-slate-900 rounded-xl flex items-center justify-center">
                      <service.icon className={`w-8 h-8 text-transparent bg-clip-text bg-gradient-to-br ${service.color} drop-shadow-sm`} />
                    </div>
                  </div>

                  <h3 className="text-2xl font-bold text-white mb-3">
                    {service.title}
                  </h3>
                  <p className="text-slate-400 text-lg leading-relaxed mb-8">
                    {service.description}
                  </p>

                  <div className="flex items-center text-sm font-bold text-white group-hover:text-cyan-400 transition-colors cursor-pointer">
                    <span>Explore integration</span>
                    <ArrowUpRight className="w-4 h-4 ml-2 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= FLOATING ACTION BUTTON ================= */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 1, type: "spring", stiffness: 200 }}
        className="fixed bottom-8 right-8 z-40"
      >
        <button
          onClick={() => setIsOpen(true)}
          className="group relative flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 shadow-[0_0_30px_rgba(34,211,238,0.5)] hover:scale-110 transition-transform duration-300"
        >
          <div className="absolute inset-0 rounded-full border border-white/20 animate-ping" />
          <MessageSquare className="w-7 h-7 text-white drop-shadow-md" />
          <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 border-2 border-slate-900 rounded-full animate-bounce" />
        </button>
      </motion.div>

      {/* ================= TERMINAL CHAT MODAL ================= */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 sm:p-6"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 30 }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="relative w-full max-w-6xl h-[88vh] rounded-[2rem] bg-slate-900/90 backdrop-blur-2xl border border-slate-700/50 shadow-2xl shadow-cyan-900/20 flex overflow-hidden ring-1 ring-white/10"
            >
              {/* Sidebar Context Panel (Desktop Only) */}
              <div className="hidden md:flex flex-col w-80 bg-slate-950/50 border-r border-slate-800/50 p-6">
                <div className="flex items-center gap-3 mb-8">
                  <div className="p-2.5 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl">
                    <Bot className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Alpha Core</h2>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-xs font-medium text-emerald-500">System Online</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div>
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">System Context</h3>
                    <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700 space-y-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-400">Model</span>
                        <span className="text-cyan-400 font-mono">GPT-4.0-Turbo</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-400">Latency</span>
                        <span className="text-emerald-400 font-mono">24ms</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Suggested Queries</h3>
                    <div className="space-y-2">
                      {["Analyze cloud security", "Optimize data pipelines", "Deploy AI assistant"].map((q, i) => (
                        <button key={i} onClick={() => setInput(q)} className="w-full text-left p-3 rounded-xl bg-slate-800/30 text-sm text-slate-300 hover:bg-cyan-500/10 hover:text-cyan-300 transition-colors border border-transparent hover:border-cyan-500/20">
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Main Chat Area */}
              <div className="flex-1 flex flex-col h-full bg-gradient-to-b from-slate-900/50 to-slate-950/50 relative">
                
                {/* Mobile Header */}
                <div className="md:hidden flex items-center justify-between p-4 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Bot className="w-5 h-5 text-cyan-400" />
                    <span className="font-bold text-white">Alpha Core</span>
                  </div>
                  <button onClick={() => setIsOpen(false)} className="p-2 bg-slate-800 rounded-full text-slate-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Desktop Close Button */}
                <button
                  onClick={() => setIsOpen(false)}
                  className="hidden md:flex absolute top-6 right-6 p-2 rounded-full bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700 transition-all z-10"
                >
                  <X className="w-5 h-5" />
                </button>

                {/* Messages Container */}
                <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-2 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
                  {messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center">
                      <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-6 shadow-xl border border-slate-700">
                        <Sparkles className="w-10 h-10 text-cyan-400 animate-pulse" />
                      </div>
                      <h3 className="text-2xl font-bold text-white mb-2">How can I assist you today?</h3>
                      <p className="text-slate-400 max-w-md">
                        I am Alpha Core, a secure AI assistant. Ask me about infrastructure deployment, data analytics, or enterprise cloud solutions.
                      </p>
                    </div>
                  ) : (
                    messages.map((message) => (
                      <ChatMessage key={message.id} message={message} />
                    ))
                  )}
                  
                  {/* AI Typing Indicator */}
                  {(status === "streaming" || status === "submitted") && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start mb-6">
                      <div className="flex items-start gap-4">
                        <div className="p-2.5 bg-slate-800 border border-slate-700 rounded-2xl shadow-lg">
                          <Terminal className="w-4 h-4 text-cyan-400" />
                        </div>
                        <div className="bg-slate-800/80 border border-slate-700/50 px-6 py-4 rounded-3xl rounded-tl-sm flex items-center gap-2">
                          <div className="flex gap-1.5">
                            <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                            <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                            <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                          </div>
                          <span className="text-sm font-medium text-slate-400 ml-3">Processing logic...</span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                  <div ref={messagesEndRef} className="h-4" />
                </div>

                {/* Input Area */}
                <div className="p-4 md:p-6 bg-slate-900/80 border-t border-slate-800 backdrop-blur-md">
                  <div className="max-w-4xl mx-auto relative flex items-end gap-3 bg-slate-950 p-2 rounded-3xl border border-slate-700 focus-within:border-cyan-500/50 focus-within:ring-1 focus-within:ring-cyan-500/50 transition-all shadow-inner">
                    <textarea
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Initialize secure prompt..."
                      className="w-full bg-transparent text-slate-200 placeholder-slate-500 px-4 py-3 outline-none resize-none min-h-[52px] max-h-[150px] font-medium"
                      rows={1}
                      onInput={(e) => {
                        const target = e.target as HTMLTextAreaElement;
                        target.style.height = "auto";
                        target.style.height = Math.min(target.scrollHeight, 150) + "px";
                      }}
                    />
                    <button
                      onClick={handleSend}
                      disabled={!input.trim() || status === "streaming" || status === "submitted"}
                      className="p-3.5 mb-1 mr-1 rounded-2xl bg-cyan-600 text-white transition-all hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                    >
                      {status === "streaming" || status === "submitted" ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Send className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                  <div className="text-center mt-3 text-xs font-medium text-slate-600">
                    AI generated responses may be inaccurate. Verify critical infrastructure changes.
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}