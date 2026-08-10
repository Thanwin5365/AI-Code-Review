"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "framer-motion";
import Link from "next/link";

import {
  ArrowLeft,
  Brain,
  Bot,
  User,
  Send,
  Loader2,
  Upload,
  Trash2,
  FileText,
  File,
  FileCheck,
  FileSpreadsheet,
  FileImage,
  FileCode,
  FileJson,
  FileArchive,
  FileAudio,
  FileVideo,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  BrainCircuit,
  Activity,
  Terminal,
  Zap,
  Target
} from "lucide-react";

type Analysis = {
  summary?: string;
  keyPoints?: string[];
  risks?: string[];
  recommendations?: string[];
};

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

// ============================================
// INTERACTIVE BACKGROUND CANVAS
// ============================================
function ParticlesCanvas() {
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
    const colors = ["#22d3ee", "#3b82f6", "#8b5cf6"]; // Cyan, Blue, Purple
    const particleCount = Math.min(Math.floor((width * height) / 18000), 60);

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        size: Math.random() * 1.5 + 0.5,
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

export default function DocumentAI() {
  // ============================================
  // FILE STATE
  // ============================================
  const [file, setFile] = useState<File | null>(null);
  const [documentText, setDocumentText] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [documents, setDocuments] = useState<any[]>([]);

  // ============================================
  // UPLOAD STATE
  // ============================================
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "processing" | "complete" | "error">("idle");
  const [isDragging, setIsDragging] = useState(false);
  const [showFileInfo, setShowFileInfo] = useState(false);

  // ============================================
  // CHAT STATE
  // ============================================
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "👋 Hello! I'm your AI Document Assistant.\n\nUpload a document and I'll analyze its contents for you.",
      timestamp: new Date(),
    },
  ]);

  // ============================================
  // REFS & MOUSE TRACKING
  // ============================================
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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

  // ============================================
  // AUTO SCROLL
  // ============================================
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // ============================================
  // FILE ICON
  // ============================================
  const getFileIcon = (fileName: string) => {
    const extension = fileName.split(".").pop()?.toLowerCase();

    switch (extension) {
      case "pdf": return <FileText className="h-6 w-6 text-rose-400" />;
      case "doc":
      case "docx": return <File className="h-6 w-6 text-blue-400" />;
      case "xls":
      case "xlsx": return <FileSpreadsheet className="h-6 w-6 text-emerald-400" />;
      case "jpg":
      case "jpeg":
      case "png":
      case "gif": return <FileImage className="h-6 w-6 text-purple-400" />;
      case "js":
      case "ts":
      case "tsx":
      case "py":
      case "java":
      case "cpp":
      case "c": return <FileCode className="h-6 w-6 text-amber-400" />;
      case "json": return <FileJson className="h-6 w-6 text-orange-400" />;
      case "zip":
      case "rar":
      case "7z": return <FileArchive className="h-6 w-6 text-slate-400" />;
      case "mp3":
      case "wav":
      case "aac": return <FileAudio className="h-6 w-6 text-pink-400" />;
      case "mp4":
      case "avi":
      case "mov": return <FileVideo className="h-6 w-6 text-indigo-400" />;
      default: return <File className="h-6 w-6 text-slate-400" />;
    }
  };

  const formatFileSize = (size: number) => {
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
    return `${(size / 1024 / 1024).toFixed(2)} MB`;
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  };

  // ============================================
  // UPLOAD DOCUMENT
  // ============================================
  const handleFileUpload = async (selectedFile: File) => {
    if (!selectedFile) return;

    setFile(selectedFile);
    setAnalysis(null);
    setDocumentText("");

    setIsUploading(true);
    setUploadStatus("uploading");
    setUploadProgress(10);

    try {
      const progressTimer = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 85) {
            clearInterval(progressTimer);
            return prev;
          }
          return prev + Math.random() * 10;
        });
      }, 400);

      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/document-ai", {
        method: "POST",
        body: formData,
      });

      clearInterval(progressTimer);
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data?.error || "Document processing failed");
      }

      setDocumentText(data.extractedText || "");
      setAnalysis(data.analysis || null);
      setUploadProgress(100);
      setUploadStatus("complete");

      setDocuments((prev) => [
        {
          id: Date.now().toString(),
          name: selectedFile.name,
          size: selectedFile.size,
          type: selectedFile.type,
          uploadedAt: new Date(),
        },
        ...prev,
      ]);

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: `✅ Document processed successfully!\n\nI've extracted and analyzed **${selectedFile.name}**. You can now review the AI analysis panel or ask me specific questions about the contents.`,
          timestamp: new Date(),
        },
      ]);
    } catch (error) {
      console.error("❌ Document Upload Error:", error);
      setUploadStatus("error");
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: `❌ Document processing failed.\n\n${error instanceof Error ? error.message : "Unknown error"}`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsUploading(false);
      setTimeout(() => setUploadProgress(0), 1500);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;
    handleFileUpload(selectedFile);
    event.target.value = "";
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const droppedFile = event.dataTransfer.files?.[0];
    if (!droppedFile) return;
    handleFileUpload(droppedFile);
  };

  const removeFile = () => {
    setFile(null);
    setDocumentText("");
    setAnalysis(null);
    setUploadStatus("idle");
    setUploadProgress(0);
    setShowFileInfo(false);

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        role: "assistant",
        content: "📂 Document removed from the workspace. You can upload another document whenever you're ready.",
        timestamp: new Date(),
      },
    ]);
  };

  // ============================================
  // SEND MESSAGE
  // ============================================
  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    if (!file || !documentText) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: "Please upload and process a document into the workspace before querying.",
          timestamp: new Date(),
        },
      ]);
      return;
    }

    const userText = input.trim();
    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: userText,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/document-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userText,
          documentText: documentText,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Chat request failed");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: data.reply || "I couldn't process that request. Please try again.",
          timestamp: new Date(),
        },
      ]);
    } catch (error) {
      console.error("Chat error:", error);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: `❌ Sorry, I encountered an error: ${error instanceof Error ? error.message : "Unknown error"}. Please try again.`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  // ============================================
  // RENDER
  // ============================================
  return (
    <main className="h-screen bg-[#030712] text-slate-200 overflow-hidden font-sans selection:bg-cyan-500/30 selection:text-cyan-200 flex flex-col">
      <ParticlesCanvas />

      {/* Ambient Deep Glows */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-cyan-600/10 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[40%] h-[50%] rounded-full bg-blue-600/10 blur-[150px]" />
        <div className="absolute top-[20%] left-[50%] w-[30%] h-[30%] rounded-full bg-purple-600/5 blur-[120px]" />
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
            <Link
              href="/"
              className="group flex items-center gap-2 text-slate-400 hover:text-cyan-400 transition-colors text-sm font-semibold"
            >
              <div className="p-2 rounded-full bg-slate-900 border border-slate-800 group-hover:border-cyan-500/50 transition-colors">
                <ArrowLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
              </div>
              <span className="hidden sm:block">Dashboard</span>
            </Link>
            
            <div className="h-6 w-px bg-slate-800 hidden sm:block" />
            
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 shadow-[0_0_15px_rgba(34,211,238,0.3)]">
                <BrainCircuit className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black tracking-tight bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
                  Document Intelligence
                </h1>
                <p className="text-xs text-slate-400 font-medium tracking-wide">AI Knowledge Extraction</p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800">
              <Activity className="w-3.5 h-3.5 text-slate-400" />
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-semibold text-slate-300">Engine Online</span>
            </div>
            {file && uploadStatus === "complete" && (
              <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-500/30"
              >
                <FileCheck className="w-4 h-4 text-cyan-400" />
                <span className="text-sm font-bold text-cyan-300 truncate max-w-[120px] sm:max-w-xs">{file.name}</span>
              </motion.div>
            )}
          </div>
        </div>
      </motion.header>

      {/* ================= MAIN LAYOUT ================= */}
      <div className="relative z-10 flex-1 flex flex-col lg:flex-row w-full max-w-[1600px] mx-auto p-4 sm:p-6 gap-6 overflow-hidden">
        
        {/* ================= LEFT PANE: UPLOAD & ANALYSIS ================= */}
        <motion.div 
          className="flex flex-col h-full rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-white/10 shadow-2xl overflow-hidden transition-all w-full lg:w-[45%] xl:w-[40%] relative group"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, type: "spring" }}
        >
          {/* Spotlight Hover */}
          <motion.div
            className="pointer-events-none absolute -inset-px opacity-0 group-hover:opacity-100 transition-opacity duration-500 z-10 rounded-[2rem]"
            style={{
              background: useTransform(
                [smoothX, smoothY],
                ([latestX, latestY]) => `radial-gradient(600px circle at ${latestX}px ${latestY}px, rgba(34, 211, 238, 0.1), transparent 40%)`
              ),
            }}
          />

          <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-slate-950/30">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-semibold text-slate-300 tracking-wide uppercase">Workspace</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 scrollbar-thin scrollbar-thumb-cyan-500/20 scrollbar-track-transparent">
            
            {/* UPLOAD ZONE */}
            {!file ? (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => !isUploading && fileInputRef.current?.click()}
                className={`relative flex flex-col items-center justify-center p-10 rounded-3xl border-2 border-dashed transition-all duration-300 text-center cursor-pointer overflow-hidden min-h-[300px]
                  ${isDragging 
                    ? "border-cyan-400 bg-cyan-500/10 scale-[1.02]" 
                    : "border-slate-700 bg-slate-950/50 hover:border-cyan-500/40 hover:bg-slate-800/50"
                  }`}
              >
                <div className="w-16 h-16 rounded-full bg-slate-800/80 flex items-center justify-center border border-slate-700 mb-5 transition-transform duration-300 hover:scale-110">
                  <Upload className="w-7 h-7 text-cyan-400" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">Drop your document here</h3>
                <p className="text-sm text-slate-400 mb-6">Or click to browse your local files</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {["PDF", "DOCX", "TXT", "JSON", "MD", "CSV"].map((type) => (
                    <span key={type} className="px-2.5 py-1 rounded-md bg-slate-800 text-[10px] font-mono font-medium text-slate-400 border border-slate-700">
                      .{type}
                    </span>
                  ))}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  hidden
                  accept=".pdf,.doc,.docx,.txt,.csv,.json,.xml,.html,.md"
                  onChange={handleFileSelect}
                />
              </div>
            ) : (
              /* FILE INFO CARD */
              <div className="rounded-3xl border border-cyan-500/20 bg-cyan-500/5 p-5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 blur-[40px] rounded-full pointer-events-none" />
                
                <div className="flex items-center justify-between gap-4 relative z-10">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="rounded-2xl bg-slate-900 border border-slate-700 p-3.5 shadow-inner">
                      {getFileIcon(file.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white text-base">{file.name}</p>
                      <div className="mt-1.5 flex items-center gap-2 text-xs font-medium text-slate-400">
                        <span>{formatFileSize(file.size)}</span>
                        <span className="h-3 w-px bg-slate-700" />
                        {uploadStatus === "complete" ? (
                          <span className="flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Indexed
                          </span>
                        ) : uploadStatus === "error" ? (
                          <span className="flex items-center gap-1 text-rose-400">
                            <AlertCircle className="h-3.5 w-3.5" /> Error
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-amber-400">
                            <Clock className="h-3.5 w-3.5" /> Parsing
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowFileInfo(!showFileInfo)}
                      className="rounded-xl p-2.5 transition-colors hover:bg-slate-800 border border-transparent hover:border-slate-700 text-slate-400 hover:text-white"
                    >
                      {showFileInfo ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                    </button>
                    <button onClick={removeFile} className="rounded-xl p-2.5 transition-colors hover:bg-rose-500/20 border border-transparent hover:border-rose-500/30 text-slate-400 hover:text-rose-400">
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                <AnimatePresence>
                  {showFileInfo && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden relative z-10"
                    >
                      <div className="mt-5 border-t border-slate-700/50 pt-5 grid gap-4 sm:grid-cols-3">
                        <div className="bg-slate-900/50 rounded-xl p-3 border border-slate-800">
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Filename</p>
                          <p className="truncate text-xs font-medium text-slate-300">{file.name}</p>
                        </div>
                        <div className="bg-slate-900/50 rounded-xl p-3 border border-slate-800">
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Size</p>
                          <p className="text-xs font-medium text-slate-300">{formatFileSize(file.size)}</p>
                        </div>
                        <div className="bg-slate-900/50 rounded-xl p-3 border border-slate-800">
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Type</p>
                          <p className="text-xs font-medium text-slate-300 truncate">{file.type || "Auto-detect"}</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* UPLOAD PROGRESS */}
            {isUploading && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-3xl border border-cyan-500/20 bg-slate-900/80 p-6 shadow-inner"
              >
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <div className="absolute inset-0 bg-cyan-400/30 blur-xl rounded-full" />
                    <Loader2 className="h-8 w-8 animate-spin text-cyan-400 relative z-10" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-white mb-2">
                      {uploadProgress < 90 ? "Ingesting Document..." : "Generating Neural Analysis..."}
                    </p>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                        initial={{ width: 0 }}
                        animate={{ width: `${uploadProgress}%` }}
                        transition={{ ease: "easeOut" }}
                      />
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-cyan-400 w-8 text-right">{Math.round(uploadProgress)}%</span>
                </div>
              </motion.div>
            )}

            {/* ANALYSIS RESULTS */}
            {analysis && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="space-y-6"
              >
                {/* SUMMARY */}
                {analysis.summary && (
                  <div className="rounded-3xl border border-slate-700 bg-slate-800/40 p-6 shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/5 blur-[50px] rounded-full pointer-events-none" />
                    <h4 className="mb-3 text-sm font-bold flex items-center gap-2 uppercase tracking-wide text-cyan-400">
                      <Sparkles className="w-4 h-4" /> Executive Summary
                    </h4>
                    <p className="leading-relaxed text-[14px] text-slate-300 font-medium relative z-10">{analysis.summary}</p>
                  </div>
                )}

                {/* KEY POINTS */}
                {analysis.keyPoints && analysis.keyPoints.length > 0 && (
                  <div className="rounded-3xl border border-slate-700 bg-slate-800/40 p-6 shadow-lg">
                    <h4 className="mb-4 text-sm font-bold flex items-center gap-2 uppercase tracking-wide text-blue-400">
                      <Target className="w-4 h-4" /> Key Insights
                    </h4>
                    <ul className="space-y-3">
                      {analysis.keyPoints.map((point, index) => (
                        <li key={index} className="flex gap-3 text-sm font-medium text-slate-300 bg-slate-900/50 p-3 rounded-xl border border-slate-800">
                          <span className="mt-0.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]" />
                          <span className="leading-snug">{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* RISKS */}
                {analysis.risks && analysis.risks.length > 0 && (
                  <div className="rounded-3xl border border-rose-500/20 bg-rose-500/5 p-6 shadow-lg">
                    <h4 className="mb-4 text-sm font-bold flex items-center gap-2 uppercase tracking-wide text-rose-400">
                      <AlertCircle className="w-4 h-4" /> Identified Risks
                    </h4>
                    <ul className="space-y-3">
                      {analysis.risks.map((risk, index) => (
                        <li key={index} className="flex gap-3 text-sm font-medium text-slate-300">
                          <span className="text-rose-500 mt-0.5 shrink-0">⇂</span>
                          <span className="leading-snug">{risk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* RECOMMENDATIONS */}
                {analysis.recommendations && analysis.recommendations.length > 0 && (
                  <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-6 shadow-lg">
                    <h4 className="mb-4 text-sm font-bold flex items-center gap-2 uppercase tracking-wide text-emerald-400">
                      <Zap className="w-4 h-4" /> Strategic Recommendations
                    </h4>
                    <ul className="space-y-3">
                      {analysis.recommendations.map((rec, index) => (
                        <li key={index} className="flex items-start gap-3 p-3 rounded-xl bg-slate-900/40 border border-emerald-500/10 text-sm font-medium text-slate-300">
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500 mt-0.5" />
                          <span className="leading-snug">{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </motion.div>
            )}

            {!file && (
              <div className="flex flex-col items-center justify-center text-center h-40 opacity-50">
                <FileText className="w-12 h-12 text-slate-600 mb-3" />
                <p className="text-sm font-medium text-slate-500">Workspace is empty.<br/>Upload a document to begin.</p>
              </div>
            )}
          </div>
        </motion.div>

        {/* ================= RIGHT PANE: CHAT TERMINAL ================= */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, type: "spring" }}
          className="flex-1 flex flex-col h-full rounded-[2rem] bg-[#0d1117] border border-slate-700/60 shadow-2xl overflow-hidden ring-1 ring-white/5 w-full lg:w-[55%] xl:w-[60%]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#161b22]">
            <div className="flex items-center gap-4">
              <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-500" />
                <div className="w-3 h-3 rounded-full bg-amber-500" />
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
              </div>
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-cyan-400 bg-cyan-950/30 px-3 py-1.5 rounded-md border border-cyan-900">
                <Terminal className="w-3.5 h-3.5" />
                Document_Query_Protocol.sh
              </div>
            </div>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
            {messages.map((message) => (
              <AnimatePresence key={message.id}>
                <motion.div
                  initial={{ opacity: 0, y: 15, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 250, damping: 25 }}
                  className={`flex ${message.role === "user" ? "justify-end" : "justify-start"} w-full`}
                >
                  <div className={`flex items-start gap-4 max-w-[85%] ${message.role === "user" ? "flex-row-reverse" : ""}`}>
                    
                    <div className={`relative p-2.5 rounded-2xl flex-shrink-0 shadow-lg ${
                      message.role === "user" 
                        ? "bg-gradient-to-br from-cyan-400 to-blue-600 shadow-cyan-500/20" 
                        : "bg-slate-800 border border-slate-700 shadow-black/50"
                    }`}>
                      {message.role === "user" ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-cyan-400" />}
                      {message.role === "assistant" && (
                        <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-[#0d1117]" />
                      )}
                    </div>

                    <div className={`relative rounded-3xl px-6 py-4 shadow-xl backdrop-blur-md ${
                      message.role === "user" 
                        ? "bg-gradient-to-br from-cyan-600 to-blue-700 text-white rounded-tr-sm" 
                        : "bg-slate-800/80 border border-slate-700/50 text-slate-200 rounded-tl-sm"
                    }`}>
                      <div className="whitespace-pre-wrap leading-relaxed text-[15px] font-medium tracking-wide">
                        {message.content}
                      </div>
                      <span className={`block mt-2 text-[10px] font-mono opacity-60 ${message.role === "user" ? "text-right text-cyan-100" : "text-left text-slate-400"}`}>
                        {formatTime(message.timestamp)}
                      </span>
                    </div>

                  </div>
                </motion.div>
              </AnimatePresence>
            ))}

            {/* Typing Indicator */}
            {loading && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start mb-6">
                <div className="flex items-start gap-4">
                  <div className="p-2.5 bg-slate-800 border border-slate-700 rounded-2xl shadow-lg">
                    <Bot className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="bg-slate-800/80 border border-slate-700/50 px-6 py-4 rounded-3xl rounded-tl-sm flex items-center gap-3">
                    <div className="flex gap-1.5">
                      <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                    <span className="text-sm font-medium text-slate-400 ml-2">Parsing semantic nodes...</span>
                  </div>
                </div>
              </motion.div>
            )}
            <div ref={messagesEndRef} className="h-4" />
          </div>

          {/* Chat Input */}
          <div className="p-4 md:p-6 bg-[#161b22]/90 border-t border-slate-800 backdrop-blur-xl relative z-20">
            <div className={`max-w-4xl mx-auto relative flex items-end gap-3 bg-slate-950 p-2 rounded-3xl border transition-all shadow-inner ${
              !file || uploadStatus !== "complete" 
                ? "border-slate-800 opacity-50" 
                : "border-slate-700 focus-within:border-cyan-500/50 focus-within:ring-1 focus-within:ring-cyan-500/50"
            }`}>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={!file || uploadStatus !== "complete" || loading}
                placeholder={
                  file && uploadStatus === "complete"
                    ? "Query the document knowledge base..."
                    : "Awaiting document processing..."
                }
                className="w-full bg-transparent text-slate-200 placeholder-slate-500 px-4 py-3 outline-none resize-none min-h-[52px] max-h-[150px] font-medium disabled:cursor-not-allowed"
                rows={1}
                onInput={(e) => {
                  const target = e.target as HTMLTextAreaElement;
                  target.style.height = "auto";
                  target.style.height = Math.min(target.scrollHeight, 150) + "px";
                }}
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || !file || uploadStatus !== "complete" || loading}
                className="p-3.5 mb-1 mr-1 rounded-2xl bg-cyan-600 text-white transition-all hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed shrink-0 group shadow-lg"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                )}
              </button>
            </div>
            <div className="text-center mt-3 flex items-center justify-center gap-2 text-xs font-medium text-slate-500">
              <Sparkles className="w-3 h-3 text-cyan-500" />
              Intelligence driven by contextual RAG extraction. Verify critical data.
            </div>
          </div>
        </motion.div>
      </div>
    </main>
  );
}