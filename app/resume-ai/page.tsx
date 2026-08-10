"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "framer-motion";
import {
  ArrowLeft,
  FileText,
  Upload,
  Sparkles,
  Award,
  Briefcase,
  GraduationCap,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Code2,
  MessageSquare,
  Mic,
  X,
  Eye,
  EyeOff,
  FileUp,
  FileCheck,
  Loader2,
  Target,
  BrainCircuit,
  Terminal,
  Activity
} from "lucide-react";

// ============================================
// TYPES
// ============================================

type Experience = {
  role: string;
  company: string;
  duration: string;
  description: string;
};

type Education = {
  degree: string;
  institution: string;
  duration: string;
  gpa: string;
};

type Analysis = {
  atsScore: number;
  summary: string;
  skills: string[];
  experience: Experience[];
  education: Education[];
  strengths: string[];
  weaknesses: string[];
  missingKeywords: string[];
  improvements: string[];
  interviewQuestions: string[];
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
    const colors = ["#10b981", "#06b6d4", "#3b82f6"]; // Emerald, Cyan, Blue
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

// ============================================
// COMPONENT
// ============================================

export default function ResumeAI() {
  const [file, setFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [showPracticeModal, setShowPracticeModal] = useState(false);
  const [showResumeText, setShowResumeText] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(0);

  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  // ============================================
  // LOAD SAVED DATA
  // ============================================
  useEffect(() => {
    const loadResume = () => {
      const saved = localStorage.getItem("resumeAnalysis");
      if (saved) {
        const data = JSON.parse(saved);
        setFile(data.file);
        setResumeText(data.resumeText);
        setAnalysis(data.analysis);
      }
    };
    loadResume();
    window.addEventListener("pageshow", loadResume);
    return () => window.removeEventListener("pageshow", loadResume);
  }, []);

  // ============================================
  // HANDLERS
  // ============================================
  const handleFileUpload = async (selectedFile: File) => {
    setFile(selectedFile);
    setLoading(true);
    setProgress(0);

    try {
      const progressInterval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + Math.random() * 15;
        });
      }, 400);

      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/resume-ai", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      clearInterval(progressInterval);
      setProgress(100);

      setResumeText(data.extractedText);
      setAnalysis(data.analysis);

      localStorage.setItem(
        "resumeAnalysis",
        JSON.stringify({
          file: { name: selectedFile.name, size: selectedFile.size, type: selectedFile.type },
          resumeText: data.extractedText,
          analysis: data.analysis,
        })
      );
    } catch (err) {
      console.error(err);
    } finally {
      setTimeout(() => {
        setLoading(false);
        setProgress(0);
      }, 600);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    await handleFileUpload(e.target.files[0]);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!e.dataTransfer.files?.length) return;
    await handleFileUpload(e.dataTransfer.files[0]);
  };

  // ============================================
  // RENDER HELPERS
  // ============================================
  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-emerald-400";
    if (score >= 60) return "text-amber-400";
    return "text-rose-400";
  };
  
  const getScoreStroke = (score: number) => {
    if (score >= 80) return "stroke-emerald-400";
    if (score >= 60) return "stroke-amber-400";
    return "stroke-rose-400";
  };

  const getScoreLabel = (score: number) => {
    if (score >= 80) return "Elite Match";
    if (score >= 60) return "Competitive";
    if (score >= 40) return "Needs Iteration";
    return "Critical Review";
  };

  const getScoreEmoji = (score: number) => {
    if (score >= 80) return "🌟";
    if (score >= 60) return "👍";
    return "📈";
  };

  // SVG Circle calculation
  const circleRadius = 54;
  const circleCircumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = analysis ? circleCircumference - (analysis.atsScore / 100) * circleCircumference : circleCircumference;

  return (
    <main className="min-h-screen bg-[#030712] text-slate-200 overflow-hidden font-sans selection:bg-emerald-500/30 selection:text-emerald-200">
      <ParticlesCanvas />

      {/* Ambient Deep Glows */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-emerald-600/10 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[40%] h-[50%] rounded-full bg-cyan-600/10 blur-[150px]" />
      </div>

      {/* Grid Pattern Overlay */}
      <div className="absolute inset-0 -z-10 opacity-[0.03] bg-[linear-gradient(to_right,#808080_1px,transparent_1px),linear-gradient(to_bottom,#808080_1px,transparent_1px)] bg-[size:24px_24px]" />

      {/* ================= HEADER ================= */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-20 flex-shrink-0 border-b border-white/5 bg-slate-950/50 backdrop-blur-2xl px-6 py-4 shadow-2xl"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="group flex items-center gap-2 text-slate-400 hover:text-emerald-400 transition-colors text-sm font-semibold"
            >
              <div className="p-2 rounded-full bg-slate-900 border border-slate-800 group-hover:border-emerald-500/50 transition-colors">
                <ArrowLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
              </div>
              <span className="hidden sm:block">Dashboard</span>
            </Link>
            
            <div className="h-6 w-px bg-slate-800 hidden sm:block" />
            
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-[0_0_15px_rgba(16,185,129,0.3)]">
                <BrainCircuit className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black tracking-tight bg-gradient-to-r from-emerald-400 to-cyan-300 bg-clip-text text-transparent">
                  Resume Intelligence
                </h1>
                <p className="text-xs text-slate-400 font-medium tracking-wide">AI Parser & Strategist</p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800">
              <Activity className="w-3.5 h-3.5 text-slate-400" />
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-semibold text-slate-300">Parser Online</span>
            </div>
            {file && (
              <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/30"
              >
                <FileCheck className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-bold text-emerald-300 truncate max-w-[120px] sm:max-w-xs">{file.name}</span>
              </motion.div>
            )}
          </div>
        </div>
      </motion.header>

      {/* ================= MAIN CONTENT ================= */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 py-10 lg:py-16">
        
        {/* ================= HERO SECTION ================= */}
        {!analysis && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-16"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
              className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 mb-6 backdrop-blur-md shadow-[0_0_20px_rgba(16,185,129,0.15)]"
            >
              <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span className="text-xs font-bold tracking-wider uppercase text-emerald-300">Deep Resume Analysis</span>
            </motion.div>
            <h1 className="text-5xl md:text-7xl font-black tracking-tight leading-[1.1] mb-6">
              Engineer Your <br/>
              <span className="bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 bg-clip-text text-transparent drop-shadow-sm">
                Next Career Move
              </span>
            </h1>
            <p className="text-lg text-slate-400 max-w-2xl mx-auto font-medium leading-relaxed">
              Upload your resume to deploy our neural parser. We analyze ATS constraints, extract technical skills, and generate tailored interview trajectories instantly.
            </p>
          </motion.div>
        )}

        {/* ================= TOP CARDS GRID ================= */}
        <div className={`grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 transition-all duration-700 ${!analysis && !loading ? "max-w-4xl mx-auto" : ""}`}>
          
          {/* ================= UPLOAD CARD ================= */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`group relative overflow-hidden rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-slate-700 hover:border-emerald-500/50 transition-all duration-500 shadow-2xl ${!analysis && !loading ? "md:col-span-3 h-80" : "h-72"}`}
          >
            <motion.div
              className="pointer-events-none absolute -inset-px opacity-0 group-hover:opacity-100 transition-opacity duration-500 z-10 rounded-[2rem]"
              style={{
                background: useTransform(
                  [smoothX, smoothY],
                  ([latestX, latestY]) => `radial-gradient(600px circle at ${latestX}px ${latestY}px, rgba(16, 185, 129, 0.1), transparent 40%)`
                ),
              }}
            />
            
            <div className="p-6 relative z-20 h-full flex flex-col">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-lg">
                  <Upload className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-lg font-bold text-white">Parser Input</h2>
              </div>

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative flex-1 rounded-2xl border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center text-center cursor-pointer overflow-hidden
                  ${isDragging 
                    ? "border-emerald-400 bg-emerald-500/10 scale-[1.02]" 
                    : file 
                      ? "border-emerald-500/30 bg-emerald-500/5" 
                      : "border-slate-700 bg-slate-950/50 hover:border-emerald-500/40 hover:bg-slate-800/50"
                  }`}
                onClick={() => !loading && fileInputRef.current?.click()}
              >
                {loading ? (
                  <div className="flex flex-col items-center gap-4 w-full px-8">
                    <div className="relative">
                      <div className="absolute inset-0 bg-emerald-400/30 blur-xl rounded-full" />
                      <Loader2 className="w-10 h-10 text-emerald-400 animate-spin relative z-10" />
                    </div>
                    <p className="text-sm font-medium text-emerald-400 animate-pulse">Running Deep Analysis...</p>
                    <div className="w-full max-w-xs h-2 bg-slate-800 rounded-full overflow-hidden shadow-inner">
                      <motion.div
                        className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.2 }}
                      />
                    </div>
                    <span className="text-xs text-slate-500 font-mono">{Math.round(progress)}%</span>
                  </div>
                ) : file ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-14 h-14 rounded-full bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30">
                      <FileCheck className="w-7 h-7 text-emerald-400" />
                    </div>
                    <div>
                      <p className="font-bold text-emerald-400 text-sm truncate max-w-[200px]">{file.name}</p>
                      <p className="text-xs text-slate-400 mt-1">{(file.size / 1024 / 1024).toFixed(2)} MB • Ready</p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="w-16 h-16 rounded-full bg-slate-800/80 flex items-center justify-center border border-slate-700 mb-4 group-hover:scale-110 group-hover:border-emerald-500/50 transition-all duration-300">
                      <FileUp className="w-7 h-7 text-emerald-400" />
                    </div>
                    <h3 className="text-base font-bold text-white">Drag & Drop Resume</h3>
                    <p className="text-sm text-slate-400 mt-1">or click to browse local files</p>
                    <div className="mt-4 flex gap-2">
                      <span className="px-2 py-1 rounded-md bg-slate-800 text-[10px] font-mono text-slate-400 border border-slate-700">.PDF</span>
                      <span className="px-2 py-1 rounded-md bg-slate-800 text-[10px] font-mono text-slate-400 border border-slate-700">.DOCX</span>
                    </div>
                  </>
                )}
              </div>

              <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx" hidden onChange={handleFileChange} />

              {file && !loading && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                    setAnalysis(null);
                    setResumeText("");
                    localStorage.removeItem("resumeAnalysis");
                  }}
                  className="absolute top-6 right-6 p-2 rounded-full bg-slate-800/80 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors z-30"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </motion.div>

          {/* ================= ATS SCORE CARD ================= */}
          {(analysis || loading) && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="group relative overflow-hidden rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-slate-700 hover:border-cyan-500/50 transition-all duration-500 shadow-2xl h-72"
            >
              <div className="p-6 relative z-20 h-full flex flex-col">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 shadow-lg">
                    <Target className="w-5 h-5 text-white" />
                  </div>
                  <h2 className="text-lg font-bold text-white">ATS Algorithm Score</h2>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center relative">
                  {analysis ? (
                    <>
                      <div className="relative flex items-center justify-center">
                        <div className="absolute inset-0 bg-cyan-500/10 blur-2xl rounded-full" />
                        <svg className="w-32 h-32 -rotate-90 transform drop-shadow-xl">
                          <circle
                            className="text-slate-800"
                            strokeWidth="8"
                            stroke="currentColor"
                            fill="transparent"
                            r={circleRadius}
                            cx="64"
                            cy="64"
                          />
                          <motion.circle
                            className={`${getScoreStroke(analysis.atsScore)} drop-shadow-[0_0_8px_currentColor]`}
                            strokeWidth="8"
                            strokeLinecap="round"
                            stroke="currentColor"
                            fill="transparent"
                            r={circleRadius}
                            cx="64"
                            cy="64"
                            initial={{ strokeDasharray: circleCircumference, strokeDashoffset: circleCircumference }}
                            animate={{ strokeDashoffset }}
                            transition={{ duration: 1.5, ease: "easeOut" }}
                          />
                        </svg>
                        <div className="absolute flex flex-col items-center justify-center text-center">
                          <span className={`text-3xl font-black ${getScoreColor(analysis.atsScore)}`}>
                            {analysis.atsScore}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Score</span>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center gap-2 bg-slate-800/80 px-4 py-1.5 rounded-full border border-slate-700 shadow-inner">
                        <span className="text-base">{getScoreEmoji(analysis.atsScore)}</span>
                        <span className="text-xs font-bold text-slate-300">
                          {getScoreLabel(analysis.atsScore)}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="text-center">
                      <Loader2 className="w-8 h-8 text-cyan-500 animate-spin mx-auto mb-3" />
                      <p className="text-xs font-mono text-slate-400">Calculating weights...</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* ================= AI SUMMARY CARD ================= */}
          {(analysis || loading) && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="group relative overflow-hidden rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-slate-700 hover:border-purple-500/50 transition-all duration-500 shadow-2xl h-72"
            >
              <div className="p-6 relative z-20 h-full flex flex-col">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2.5 rounded-xl bg-gradient-to-br from-purple-400 to-pink-600 shadow-lg">
                    <Terminal className="w-5 h-5 text-white" />
                  </div>
                  <h2 className="text-lg font-bold text-white">Executive Profile</h2>
                </div>

                <div className="flex-1 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
                  {analysis ? (
                    <p className="text-slate-300 text-sm leading-relaxed font-medium">
                      {analysis.summary}
                    </p>
                  ) : (
                    <div className="h-full flex flex-col justify-center space-y-3 px-2">
                      <div className="h-2.5 bg-slate-800 rounded-full w-full animate-pulse" />
                      <div className="h-2.5 bg-slate-800 rounded-full w-5/6 animate-pulse" />
                      <div className="h-2.5 bg-slate-800 rounded-full w-4/6 animate-pulse" />
                      <div className="h-2.5 bg-slate-800 rounded-full w-full animate-pulse" />
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </div>

        {/* ================= DETAILED ANALYSIS SECTION ================= */}
        {analysis && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            {/* LEFT COLUMN - Technicals & Education */}
            <div className="lg:col-span-5 space-y-6">
              
              {/* SKILLS */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-slate-800 p-6 shadow-2xl"
              >
                <div className="flex items-center justify-between mb-6 border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-3">
                    <Code2 className="w-5 h-5 text-blue-400" />
                    <h2 className="text-lg font-bold text-white">Detected Skills</h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-blue-500/10 text-blue-400 text-[10px] font-bold tracking-widest uppercase border border-blue-500/20">
                    {analysis.skills.length} Nodes
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {analysis.skills.map((skill, index) => (
                    <motion.span
                      key={index}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.02 }}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-sm font-medium text-slate-300 hover:border-blue-500/50 hover:text-blue-300 transition-colors cursor-default"
                    >
                      {skill}
                    </motion.span>
                  ))}
                </div>
              </motion.div>

              {/* MISSING KEYWORDS */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-amber-500/20 p-6 shadow-2xl relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 blur-[50px] rounded-full" />
                <div className="flex items-center gap-3 mb-6">
                  <AlertCircle className="w-5 h-5 text-amber-500" />
                  <h2 className="text-lg font-bold text-amber-500">Suggested Keywords</h2>
                </div>
                <div className="flex flex-wrap gap-2 relative z-10">
                  {analysis.missingKeywords.map((keyword, index) => (
                    <span
                      key={index}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-sm font-medium text-amber-300"
                    >
                      + {keyword}
                    </span>
                  ))}
                </div>
              </motion.div>

              {/* EDUCATION */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-slate-800 p-6 shadow-2xl"
              >
                <div className="flex items-center gap-3 mb-6 border-b border-slate-800 pb-4">
                  <GraduationCap className="w-5 h-5 text-purple-400" />
                  <h2 className="text-lg font-bold text-white">Academic History</h2>
                </div>
                <div className="space-y-6">
                  {analysis.education.map((edu, index) => (
                    <div key={index} className="relative pl-6 border-l-2 border-slate-700">
                      <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-slate-900 border-2 border-purple-500" />
                      <h3 className="font-bold text-slate-200">{edu.degree}</h3>
                      <p className="text-sm font-medium text-purple-400 mt-1">{edu.institution}</p>
                      <div className="flex items-center gap-4 mt-2">
                        <span className="text-xs text-slate-500 font-mono bg-slate-800 px-2 py-1 rounded-md">{edu.duration}</span>
                        {edu.gpa && <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-md border border-emerald-500/20">GPA: {edu.gpa}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>

            {/* RIGHT COLUMN - Experience & Insights */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* EXPERIENCE */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-slate-800 p-6 sm:p-8 shadow-2xl"
              >
                <div className="flex items-center gap-3 mb-8 border-b border-slate-800 pb-4">
                  <Briefcase className="w-5 h-5 text-emerald-400" />
                  <h2 className="text-lg font-bold text-white">Professional Trajectory</h2>
                </div>
                <div className="space-y-8">
                  {analysis.experience.map((exp, index) => (
                    <div key={index} className="relative pl-8 border-l-2 border-slate-800 group">
                      <div className="absolute -left-[9px] top-1.5 w-4 h-4 rounded-full bg-slate-900 border-2 border-emerald-500 group-hover:bg-emerald-500 group-hover:shadow-[0_0_12px_#10b981] transition-all duration-300" />
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-2">
                        <div>
                          <h3 className="text-lg font-bold text-white group-hover:text-emerald-400 transition-colors">{exp.role}</h3>
                          <p className="text-sm font-semibold text-emerald-500">{exp.company}</p>
                        </div>
                        <span className="text-xs text-slate-500 font-mono bg-slate-800/80 border border-slate-700 px-2.5 py-1 rounded-md whitespace-nowrap">{exp.duration}</span>
                      </div>
                      <p className="text-sm text-slate-400 leading-relaxed font-medium mt-3">
                        {exp.description}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* INSIGHTS GRID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-emerald-500/20 p-6 shadow-2xl"
                >
                  <div className="flex items-center gap-2 mb-4">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <h3 className="text-base font-bold text-white">Core Strengths</h3>
                  </div>
                  <ul className="space-y-3">
                    {analysis.strengths.map((item, index) => (
                      <li key={index} className="flex items-start gap-3 text-sm font-medium text-slate-300">
                        <span className="text-emerald-500 mt-0.5 shrink-0">✦</span>
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-rose-500/20 p-6 shadow-2xl"
                >
                  <div className="flex items-center gap-2 mb-4">
                    <XCircle className="w-5 h-5 text-rose-400" />
                    <h3 className="text-base font-bold text-white">Risk Areas</h3>
                  </div>
                  <ul className="space-y-3">
                    {analysis.weaknesses.map((item, index) => (
                      <li key={index} className="flex items-start gap-3 text-sm font-medium text-slate-300">
                        <span className="text-rose-500 mt-0.5 shrink-0">✦</span>
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </div>

              {/* STRATEGIC IMPROVEMENTS */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[2rem] bg-slate-900/60 backdrop-blur-xl border border-cyan-500/20 p-6 sm:p-8 shadow-2xl"
              >
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20">
                    <Target className="w-5 h-5 text-cyan-400" />
                  </div>
                  <h3 className="text-lg font-bold text-white">Strategic Improvements</h3>
                </div>
                <div className="space-y-4">
                  {analysis.improvements.map((tip, index) => (
                    <div key={index} className="flex items-start gap-4 p-4 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                      <div className="flex items-center justify-center w-6 h-6 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-bold shrink-0">
                        {index + 1}
                      </div>
                      <p className="text-sm text-slate-300 leading-relaxed font-medium">{tip}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}

        {/* ================= RAW TEXT TOGGLE ================= */}
        {resumeText && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-8 flex justify-center"
          >
            <div className="w-full max-w-3xl">
              <button
                onClick={() => setShowResumeText(!showResumeText)}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-slate-900 border border-slate-800 hover:bg-slate-800 px-6 py-4 font-semibold text-slate-400 hover:text-slate-200 transition-colors"
              >
                {showResumeText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {showResumeText ? "Hide Raw Extraction Log" : "View Raw Extraction Log"}
              </button>

              <AnimatePresence>
                {showResumeText && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden mt-4"
                  >
                    <div className="rounded-2xl bg-[#0d1117] border border-slate-700 p-6 shadow-inner">
                      <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-3">
                        <Terminal className="w-4 h-4 text-emerald-400" />
                        <h3 className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-widest">Extracted String Data</h3>
                      </div>
                      <pre className="whitespace-pre-wrap font-mono text-slate-400 text-[13px] leading-relaxed max-h-[400px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent pr-4">
                        {resumeText}
                      </pre>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* ================= FLOATING ACTION BUTTON FOR INTERVIEW ================= */}
        <AnimatePresence>
          {analysis && !showPracticeModal && (
            <motion.div
              initial={{ scale: 0, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0, opacity: 0, y: 20 }}
              className="fixed bottom-8 right-8 z-40"
            >
              <button
                onClick={() => setShowPracticeModal(true)}
                className="group relative flex items-center justify-center px-6 py-4 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold shadow-[0_0_30px_rgba(16,185,129,0.4)] hover:scale-105 transition-transform duration-300"
              >
                <div className="absolute inset-0 rounded-full border border-white/20 animate-ping" />
                <MessageSquare className="w-5 h-5 mr-2 drop-shadow-md" />
                <span className="drop-shadow-md">Deploy Mock Interview</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ================= PRACTICE MODAL ================= */}
        <AnimatePresence>
          {showPracticeModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
              onClick={() => setShowPracticeModal(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                transition={{ type: "spring", damping: 25, stiffness: 300 }}
                className="bg-slate-900 border border-slate-700 rounded-[2rem] p-8 w-full max-w-xl shadow-2xl relative overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-cyan-400" />
                
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h2 className="text-2xl font-black text-white tracking-tight">Initialize Interview</h2>
                    <p className="text-sm text-slate-400 font-medium mt-1">Select your preferred interaction vector</p>
                  </div>
                  <button
                    onClick={() => setShowPracticeModal(false)}
                    className="p-2 rounded-full bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="bg-slate-800/50 rounded-2xl p-5 mb-6 border border-slate-700/50">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <BrainCircuit className="w-4 h-4 text-emerald-400" /> Pre-computed Questions
                  </h3>
                  <ul className="space-y-2 max-h-32 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-600 pr-2">
                    {analysis?.interviewQuestions.map((q, i) => (
                      <li key={i} className="text-sm font-medium text-slate-300 flex items-start gap-2">
                        <span className="text-emerald-500 mt-0.5 text-xs">■</span>
                        <span className="leading-snug">{q}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <button
                    onClick={() => {
                      localStorage.setItem("resume", resumeText);
                      window.location.href = "/interview/chat";
                    }}
                    className="group relative flex flex-col items-center justify-center p-6 rounded-2xl bg-slate-800 border border-slate-700 hover:border-emerald-500/50 hover:bg-slate-800/80 transition-all duration-300"
                  >
                    <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                      <MessageSquare className="w-6 h-6 text-emerald-400" />
                    </div>
                    <span className="font-bold text-white text-lg">Text Interface</span>
                    <span className="text-xs text-slate-400 mt-1">Terminal chat simulation</span>
                  </button>

                  <button
                    onClick={() => {
                      localStorage.setItem("resume", resumeText);
                      router.push("/interview/voice");
                    }}
                    className="group relative flex flex-col items-center justify-center p-6 rounded-2xl bg-slate-800 border border-slate-700 hover:border-purple-500/50 hover:bg-slate-800/80 transition-all duration-300"
                  >
                    <div className="w-12 h-12 rounded-full bg-purple-500/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300 border border-purple-500/20">
                      <Mic className="w-6 h-6 text-purple-400" />
                      <div className="absolute top-0 right-0 w-3 h-3 bg-rose-500 rounded-full animate-pulse border-2 border-slate-800" />
                    </div>
                    <span className="font-bold text-white text-lg">Voice Protocol</span>
                    <span className="text-xs text-slate-400 mt-1">Real-time neural audio</span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}