"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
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
  ArrowLeft,
} from "lucide-react";

/* ============================================================
   TYPES (preserved)
============================================================ */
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

/* ============================================================
   CLOUDMARK (Glowinn brand mark)
============================================================ */
function Cloudmark({ size = 19 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M6.4 18.5A4.4 4.4 0 0 1 6 9.8a5.6 5.6 0 0 1 10.7-1.4 4.1 4.1 0 0 1 .9 8.1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ============================================================
   NAV TOOLS
============================================================ */
const NAV_TOOLS = [
  { label: "Document", href: "/document-ai" },
  { label: "Resume", href: "/resume-ai" },
  { label: "Code Review", href: "/code-review" },
];

/* ============================================================
   COMPONENT
============================================================ */
export default function ResumeAI() {
  /* ── STATE (preserved) ── */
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

  /* ── LOAD SAVED DATA (preserved) ── */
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

  /* ── HANDLERS (preserved) ── */
  const handleFileUpload = async (selectedFile: File) => {
    setFile(selectedFile);
    setLoading(true);
    setProgress(0);

    try {
      const progressInterval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) { clearInterval(progressInterval); return 90; }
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

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); };
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!e.dataTransfer.files?.length) return;
    await handleFileUpload(e.dataTransfer.files[0]);
  };

  /* ── RENDER HELPERS (preserved) ── */
  const getScoreColor = (score: number) => {
    if (score >= 80) return "#6ee7b7";
    if (score >= 60) return "#fcd34d";
    return "#fca5a5";
  };
  const getScoreStroke = (score: number) => {
    if (score >= 80) return "#6ee7b7";
    if (score >= 60) return "#fcd34d";
    return "#fca5a5";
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

  /* ── SVG CIRCLE (preserved) ── */
  const circleRadius = 54;
  const circleCircumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = analysis
    ? circleCircumference - (analysis.atsScore / 100) * circleCircumference
    : circleCircumference;

  /* ── GLASS CARD STYLE helper ── */
  const glassCard = (extra?: React.CSSProperties): React.CSSProperties => ({
    background: "var(--glass-lift)",
    border: "1px solid var(--hairline)",
    borderRadius: 20,
    backdropFilter: "blur(20px) saturate(130%)",
    WebkitBackdropFilter: "blur(20px) saturate(130%)",
    padding: "24px",
    ...extra,
  });

  return (
    <>
      {/* ═══ VIDEO BACKGROUND ═══ */}
      <video
        className="bg-video"
        src="/hero.mp4"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        onCanPlay={(e) => e.currentTarget.classList.add("is-ready")}
      />
      <div className="bg-scrim" />

      {/* ═══ FLOATING PILL NAV ═══ */}
      <header className="nav" style={{ animation: "bloom 0.8s var(--ease-out) both" }}>
        <div className="nav__inner">
          <Link href="/" className="nav__brand">
            <Cloudmark size={19} />
            <span>Alpha AI Suite</span>
          </Link>
          <nav className="nav__rail" aria-label="AI Tools">
            {NAV_TOOLS.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className={tool.href === "/resume-ai" ? "is-active" : ""}
              >
                {tool.label}
              </Link>
            ))}
          </nav>
          <div className="nav__actions">
            <Link href="/" className="nav__register">← Home</Link>
          </div>
        </div>
      </header>

      {/* ═══ MAIN SCROLLABLE CONTENT ═══ */}
      <main
        style={{
          position: "relative",
          zIndex: 10,
          minHeight: "100svh",
          paddingTop: "calc(var(--nav-h) + 36px)",
          paddingBottom: 60,
          paddingInline: "var(--gutter)",
          maxWidth: "var(--shell)",
          marginInline: "auto",
        }}
      >
        {/* ── HERO TEXT (shown before analysis) ── */}
        <AnimatePresence>
          {!analysis && !loading && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              style={{ textAlign: "center", marginBottom: 40 }}
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.15, type: "spring", stiffness: 220 }}
                style={{
                  display: "inline-flex", alignItems: "center", gap: 8,
                  borderRadius: 999, padding: "6px 16px", marginBottom: 20,
                  background: "rgba(240,180,196,0.08)",
                  border: "1px solid rgba(240,180,196,0.2)",
                  fontSize: 11, fontWeight: 500, letterSpacing: "0.1em",
                  color: "var(--blush)", textTransform: "uppercase",
                }}
              >
                <Sparkles size={12} className="animate-pulse" />
                Deep Resume Analysis
              </motion.div>
              <h1 style={{
                fontSize: "clamp(2.4rem, 5.5vw, 4.5rem)",
                fontWeight: 300, lineHeight: 1.12,
                letterSpacing: "-0.03em", marginBottom: 16,
                color: "var(--ink)",
                textShadow: "0 2px 26px rgba(4,10,6,0.6)",
              }}>
                Engineer Your
                <br />
                <span style={{ fontWeight: 400, color: "rgba(255,255,255,0.9)" }}>
                  Next Career Move
                </span>
              </h1>
              <p style={{ fontSize: 15, color: "var(--ink-faint)", maxWidth: 560, margin: "0 auto", lineHeight: 1.7, fontWeight: 300 }}>
                Upload your resume to deploy our neural parser. We analyze ATS constraints, extract technical skills, and generate tailored interview trajectories instantly.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── TOP CARDS GRID ── */}
        <div style={{
          display: "grid",
          gridTemplateColumns: analysis || loading ? "repeat(3, 1fr)" : "1fr",
          gap: 20,
          marginBottom: 24,
          transition: "all 0.5s var(--ease-out)",
        }}>

          {/* UPLOAD CARD */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            style={glassCard({
              position: "relative",
              overflow: "hidden",
              animation: "bloom 0.8s var(--ease-out) 0.1s both",
            })}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{
                padding: 10, borderRadius: 12,
                background: "rgba(240,180,196,0.12)",
                border: "1px solid rgba(240,180,196,0.2)",
              }}>
                <Upload size={18} color="var(--blush)" />
              </div>
              <h2 style={{ fontSize: 15, fontWeight: 500, color: "var(--ink)" }}>Resume Parser</h2>
            </div>

            {/* Drop zone */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !loading && fileInputRef.current?.click()}
              className={`upload-zone${isDragging ? " upload-zone--dragging" : ""}`}
              style={{ minHeight: 160, borderColor: file ? "rgba(240,180,196,0.25)" : undefined }}
            >
              {loading ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, width: "100%", padding: "0 24px" }}>
                  <Loader2 size={28} color="var(--blush)" className="animate-spin" />
                  <p style={{ fontSize: 13, color: "var(--blush)", fontWeight: 400 }}>Running Deep Analysis…</p>
                  <div style={{ width: "100%", maxWidth: 220, height: 4, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
                    <motion.div
                      style={{ height: "100%", borderRadius: 999, background: "linear-gradient(90deg, rgba(240,180,196,0.6), var(--blush))" }}
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.2 }}
                    />
                  </div>
                  <span style={{ fontSize: 10, color: "var(--ink-faint)", fontFamily: "var(--font-geist-mono, monospace)" }}>
                    {Math.round(progress)}%
                  </span>
                </div>
              ) : file ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                  <div style={{
                    width: 48, height: 48, borderRadius: "50%", flexShrink: 0,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: "rgba(240,180,196,0.12)", border: "1px solid rgba(240,180,196,0.25)",
                  }}>
                    <FileCheck size={22} color="var(--blush)" />
                  </div>
                  <p style={{ fontSize: 13, fontWeight: 500, color: "var(--blush)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180 }}>
                    {file.name}
                  </p>
                  <p style={{ fontSize: 11, color: "var(--ink-faint)" }}>
                    {(file.size / 1024 / 1024).toFixed(2)} MB · Ready
                  </p>
                </div>
              ) : (
                <>
                  <div style={{
                    width: 52, height: 52, borderRadius: "50%",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: "rgba(22,32,26,0.7)", border: "1px solid var(--hairline)",
                  }}>
                    <FileUp size={22} color="var(--ink-soft)" />
                  </div>
                  <div style={{ textAlign: "center" }}>
                    <p style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)", marginBottom: 4 }}>Drag &amp; Drop Resume</p>
                    <p style={{ fontSize: 12, color: "var(--ink-faint)" }}>or click to browse local files</p>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    {[".PDF", ".DOCX"].map((t) => (
                      <span key={t} style={{
                        padding: "3px 9px", borderRadius: 6,
                        background: "rgba(255,255,255,0.06)",
                        border: "1px solid var(--hairline)",
                        fontSize: 10, fontFamily: "var(--font-geist-mono, monospace)",
                        color: "var(--ink-faint)",
                      }}>{t}</span>
                    ))}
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
                style={{
                  position: "absolute", top: 18, right: 18,
                  padding: 6, borderRadius: "50%",
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid var(--hairline)",
                  color: "var(--ink-faint)",
                }}
              >
                <X size={14} />
              </button>
            )}
          </motion.div>

          {/* ATS SCORE CARD */}
          {(analysis || loading) && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              style={glassCard({ display: "flex", flexDirection: "column" })}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                <div style={{
                  padding: 10, borderRadius: 12,
                  background: "rgba(96,165,250,0.12)",
                  border: "1px solid rgba(96,165,250,0.2)",
                }}>
                  <Target size={18} color="#93c5fd" />
                </div>
                <h2 style={{ fontSize: 15, fontWeight: 500, color: "var(--ink)" }}>ATS Score</h2>
              </div>

              <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                {analysis ? (
                  <>
                    <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <svg style={{ width: 128, height: 128, transform: "rotate(-90deg)" }}>
                        <circle stroke="rgba(255,255,255,0.06)" strokeWidth="8" fill="transparent" r={circleRadius} cx="64" cy="64" />
                        <motion.circle
                          stroke={getScoreStroke(analysis.atsScore)}
                          strokeWidth="8"
                          strokeLinecap="round"
                          fill="transparent"
                          r={circleRadius}
                          cx="64"
                          cy="64"
                          initial={{ strokeDasharray: circleCircumference, strokeDashoffset: circleCircumference }}
                          animate={{ strokeDashoffset }}
                          transition={{ duration: 1.5, ease: "easeOut" }}
                          style={{ filter: `drop-shadow(0 0 8px ${getScoreStroke(analysis.atsScore)})` }}
                        />
                      </svg>
                      <div style={{ position: "absolute", textAlign: "center" }}>
                        <span style={{ fontSize: 32, fontWeight: 600, color: getScoreColor(analysis.atsScore) }}>
                          {analysis.atsScore}
                        </span>
                        <span style={{ display: "block", fontSize: 9, fontWeight: 600, color: "var(--ink-faint)", textTransform: "uppercase", letterSpacing: "0.12em" }}>Score</span>
                      </div>
                    </div>
                    <div style={{
                      marginTop: 14, display: "flex", alignItems: "center", gap: 8,
                      padding: "6px 14px", borderRadius: 999,
                      background: "rgba(255,255,255,0.06)", border: "1px solid var(--hairline)",
                    }}>
                      <span style={{ fontSize: 14 }}>{getScoreEmoji(analysis.atsScore)}</span>
                      <span style={{ fontSize: 12, fontWeight: 500, color: "var(--ink-soft)" }}>
                        {getScoreLabel(analysis.atsScore)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div style={{ textAlign: "center" }}>
                    <Loader2 size={28} color="var(--blush)" className="animate-spin" style={{ margin: "0 auto 10px" }} />
                    <p style={{ fontSize: 11, color: "var(--ink-faint)", fontFamily: "var(--font-geist-mono, monospace)" }}>Calculating weights…</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* EXECUTIVE PROFILE CARD */}
          {(analysis || loading) && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              style={glassCard({ display: "flex", flexDirection: "column" })}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                <div style={{
                  padding: 10, borderRadius: 12,
                  background: "rgba(192,132,252,0.12)",
                  border: "1px solid rgba(192,132,252,0.2)",
                }}>
                  <Terminal size={18} color="#c4b5fd" />
                </div>
                <h2 style={{ fontSize: 15, fontWeight: 500, color: "var(--ink)" }}>Executive Profile</h2>
              </div>

              <div style={{ flex: 1, overflowY: "auto" }}>
                {analysis ? (
                  <p style={{ fontSize: 13, color: "var(--ink-soft)", lineHeight: 1.7, fontWeight: 300 }}>
                    {analysis.summary}
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {[100, 85, 70, 95].map((w, i) => (
                      <div key={i} style={{
                        height: 10, width: `${w}%`, borderRadius: 999,
                        background: "rgba(255,255,255,0.07)",
                      }} className="animate-pulse" />
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </div>

        {/* ── DETAILED ANALYSIS ── */}
        {analysis && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            style={{ display: "grid", gridTemplateColumns: "5fr 7fr", gap: 20 }}
          >
            {/* LEFT COLUMN */}
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

              {/* SKILLS */}
              <div style={glassCard()}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18, paddingBottom: 14, borderBottom: "1px solid var(--hairline)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Code2 size={16} color="#93c5fd" />
                    <h2 style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>Detected Skills</h2>
                  </div>
                  <span style={{
                    padding: "3px 9px", borderRadius: 6, fontSize: 10, fontWeight: 600,
                    background: "rgba(96,165,250,0.1)", border: "1px solid rgba(96,165,250,0.2)",
                    color: "#93c5fd", letterSpacing: "0.08em",
                  }}>
                    {analysis.skills.length} Nodes
                  </span>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                  {analysis.skills.map((skill, i) => (
                    <motion.span
                      key={i}
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: i * 0.02 }}
                      style={{
                        padding: "5px 12px", borderRadius: 999, fontSize: 12, fontWeight: 400,
                        background: "rgba(22,32,26,0.6)", border: "1px solid var(--hairline)",
                        color: "var(--ink-soft)",
                      }}
                    >
                      {skill}
                    </motion.span>
                  ))}
                </div>
              </div>

              {/* MISSING KEYWORDS */}
              <div style={glassCard({ borderColor: "rgba(252,211,77,0.2)", background: "rgba(252,211,77,0.04)" })}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                  <AlertCircle size={16} color="#fcd34d" />
                  <h2 style={{ fontSize: 14, fontWeight: 500, color: "#fcd34d" }}>Suggested Keywords</h2>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                  {analysis.missingKeywords.map((kw, i) => (
                    <span key={i} style={{
                      padding: "5px 12px", borderRadius: 999, fontSize: 12, fontWeight: 400,
                      background: "rgba(252,211,77,0.08)", border: "1px solid rgba(252,211,77,0.2)",
                      color: "#fcd34d",
                    }}>
                      + {kw}
                    </span>
                  ))}
                </div>
              </div>

              {/* EDUCATION */}
              <div style={glassCard()}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18, paddingBottom: 14, borderBottom: "1px solid var(--hairline)" }}>
                  <GraduationCap size={16} color="#c4b5fd" />
                  <h2 style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>Academic History</h2>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                  {analysis.education.map((edu, i) => (
                    <div key={i} style={{ paddingLeft: 18, borderLeft: "2px solid rgba(196,181,253,0.3)", position: "relative" }}>
                      <div style={{
                        position: "absolute", left: -8, top: 4, width: 14, height: 14,
                        borderRadius: "50%", background: "var(--ground-deep)",
                        border: "2px solid #c4b5fd",
                      }} />
                      <h3 style={{ fontSize: 13, fontWeight: 500, color: "var(--ink)" }}>{edu.degree}</h3>
                      <p style={{ fontSize: 12, color: "#c4b5fd", marginTop: 3, fontWeight: 400 }}>{edu.institution}</p>
                      <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                        <span style={{
                          fontSize: 10, color: "var(--ink-faint)",
                          background: "rgba(255,255,255,0.06)",
                          border: "1px solid var(--hairline)", borderRadius: 5, padding: "2px 7px",
                          fontFamily: "var(--font-geist-mono, monospace)",
                        }}>{edu.duration}</span>
                        {edu.gpa && (
                          <span style={{
                            fontSize: 10, fontWeight: 600, color: "#6ee7b7",
                            background: "rgba(110,231,183,0.08)",
                            border: "1px solid rgba(110,231,183,0.2)", borderRadius: 5, padding: "2px 7px",
                          }}>GPA: {edu.gpa}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN */}
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

              {/* EXPERIENCE */}
              <div style={glassCard()}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 24, paddingBottom: 14, borderBottom: "1px solid var(--hairline)" }}>
                  <Briefcase size={16} color="#6ee7b7" />
                  <h2 style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>Professional Trajectory</h2>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
                  {analysis.experience.map((exp, i) => (
                    <div key={i} style={{ paddingLeft: 22, borderLeft: "2px solid rgba(110,231,183,0.2)", position: "relative" }}>
                      <div style={{
                        position: "absolute", left: -8, top: 5, width: 14, height: 14,
                        borderRadius: "50%", background: "var(--ground-deep)",
                        border: "2px solid #6ee7b7",
                        transition: "background 0.3s",
                      }} />
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                        <div>
                          <h3 style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>{exp.role}</h3>
                          <p style={{ fontSize: 12, fontWeight: 500, color: "#6ee7b7", marginTop: 2 }}>{exp.company}</p>
                        </div>
                        <span style={{
                          fontSize: 10, color: "var(--ink-faint)", borderRadius: 6,
                          background: "rgba(255,255,255,0.06)", border: "1px solid var(--hairline)",
                          padding: "3px 8px", fontFamily: "var(--font-geist-mono, monospace)", whiteSpace: "nowrap",
                        }}>{exp.duration}</span>
                      </div>
                      <p style={{ fontSize: 12, color: "var(--ink-faint)", lineHeight: 1.65, fontWeight: 300 }}>{exp.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* STRENGTHS + WEAKNESSES GRID */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div style={glassCard({ borderColor: "rgba(110,231,183,0.2)", background: "rgba(110,231,183,0.04)", padding: 18 })}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                    <CheckCircle2 size={15} color="#6ee7b7" />
                    <h3 style={{ fontSize: 13, fontWeight: 500, color: "var(--ink)" }}>Core Strengths</h3>
                  </div>
                  <ul style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {analysis.strengths.map((item, i) => (
                      <li key={i} style={{ display: "flex", gap: 8, fontSize: 12, color: "var(--ink-soft)", lineHeight: 1.5 }}>
                        <span style={{ color: "#6ee7b7", flexShrink: 0, marginTop: 1 }}>✦</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <div style={glassCard({ borderColor: "rgba(252,165,165,0.2)", background: "rgba(252,165,165,0.04)", padding: 18 })}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                    <XCircle size={15} color="#fca5a5" />
                    <h3 style={{ fontSize: 13, fontWeight: 500, color: "var(--ink)" }}>Risk Areas</h3>
                  </div>
                  <ul style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {analysis.weaknesses.map((item, i) => (
                      <li key={i} style={{ display: "flex", gap: 8, fontSize: 12, color: "var(--ink-soft)", lineHeight: 1.5 }}>
                        <span style={{ color: "#fca5a5", flexShrink: 0, marginTop: 1 }}>✦</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* STRATEGIC IMPROVEMENTS */}
              <div style={glassCard({ borderColor: "rgba(125,211,252,0.2)", background: "rgba(125,211,252,0.03)" })}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
                  <div style={{
                    padding: 8, borderRadius: 10,
                    background: "rgba(125,211,252,0.1)", border: "1px solid rgba(125,211,252,0.2)",
                  }}>
                    <Target size={14} color="#7dd3fc" />
                  </div>
                  <h3 style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>Strategic Improvements</h3>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {analysis.improvements.map((tip, i) => (
                    <div key={i} style={{
                      display: "flex", alignItems: "flex-start", gap: 12,
                      padding: "10px 14px", borderRadius: 12,
                      background: "rgba(22,32,26,0.4)", border: "1px solid var(--hairline)",
                    }}>
                      <div style={{
                        width: 22, height: 22, borderRadius: "50%", flexShrink: 0,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        background: "rgba(125,211,252,0.1)", border: "1px solid rgba(125,211,252,0.2)",
                        fontSize: 10, fontWeight: 700, color: "#7dd3fc",
                      }}>
                        {i + 1}
                      </div>
                      <p style={{ fontSize: 12, color: "var(--ink-soft)", lineHeight: 1.6, fontWeight: 300 }}>{tip}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── RAW TEXT TOGGLE ── */}
        {resumeText && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginTop: 28, display: "flex", justifyContent: "center" }}>
            <div style={{ width: "100%", maxWidth: 720 }}>
              <button
                onClick={() => setShowResumeText(!showResumeText)}
                className="btn btn--ink"
                style={{ width: "100%", borderRadius: 14, justifyContent: "center", gap: 8 }}
              >
                {showResumeText ? <EyeOff size={14} /> : <Eye size={14} />}
                {showResumeText ? "Hide Raw Extraction Log" : "View Raw Extraction Log"}
              </button>

              <AnimatePresence>
                {showResumeText && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{ overflow: "hidden", marginTop: 12 }}
                  >
                    <div style={{
                      borderRadius: 16,
                      background: "rgba(5,10,7,0.95)",
                      border: "1px solid var(--hairline)",
                      padding: 20,
                    }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, paddingBottom: 10, borderBottom: "1px solid var(--hairline)" }}>
                        <Terminal size={13} color="#6ee7b7" />
                        <h3 style={{ fontSize: 10, fontFamily: "var(--font-geist-mono, monospace)", fontWeight: 700, color: "#6ee7b7", textTransform: "uppercase", letterSpacing: "0.12em" }}>
                          Extracted String Data
                        </h3>
                      </div>
                      <pre style={{
                        whiteSpace: "pre-wrap", fontFamily: "var(--font-geist-mono, monospace)",
                        color: "var(--ink-faint)", fontSize: 12, lineHeight: 1.65,
                        maxHeight: 380, overflowY: "auto",
                      }}>
                        {resumeText}
                      </pre>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* ── FLOATING ACTION BUTTON ── */}
        <AnimatePresence>
          {analysis && !showPracticeModal && (
            <motion.div
              initial={{ scale: 0, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0, opacity: 0, y: 16 }}
              style={{ position: "fixed", bottom: 32, right: 32, zIndex: 40 }}
            >
              <button
                onClick={() => setShowPracticeModal(true)}
                className="btn btn--pearl"
                style={{ padding: "14px 24px", boxShadow: "0 0 30px rgba(240,180,196,0.3)" }}
              >
                <MessageSquare size={16} />
                Deploy Mock Interview
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── INTERVIEW MODAL ── */}
        <AnimatePresence>
          {showPracticeModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{
                position: "fixed", inset: 0, zIndex: 50,
                background: "rgba(5,10,7,0.8)", backdropFilter: "blur(10px)",
                display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
              }}
              onClick={() => setShowPracticeModal(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 16 }}
                transition={{ type: "spring", damping: 26, stiffness: 300 }}
                style={{
                  ...glassCard({ position: "relative", overflow: "hidden", width: "100%", maxWidth: 520 }),
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Blush top bar */}
                <div style={{
                  position: "absolute", top: 0, left: 0, right: 0, height: 2,
                  background: "linear-gradient(90deg, var(--blush), rgba(240,180,196,0.3))",
                }} />

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
                  <div>
                    <h2 style={{ fontSize: 20, fontWeight: 400, color: "var(--ink)", letterSpacing: "-0.02em" }}>
                      Initialize Interview
                    </h2>
                    <p style={{ fontSize: 12, color: "var(--ink-faint)", marginTop: 4, fontWeight: 300 }}>
                      Select your preferred interaction vector
                    </p>
                  </div>
                  <button
                    onClick={() => setShowPracticeModal(false)}
                    style={{
                      padding: 8, borderRadius: "50%",
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid var(--hairline)",
                      color: "var(--ink-soft)",
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>

                <div style={{
                  borderRadius: 14, padding: 16, marginBottom: 20,
                  background: "rgba(22,32,26,0.5)", border: "1px solid var(--hairline)",
                }}>
                  <h3 style={{ fontSize: 10, fontWeight: 600, color: "var(--ink-faint)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
                    <BrainCircuit size={12} color="#6ee7b7" />
                    Pre-computed Questions
                  </h3>
                  <ul style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 120, overflowY: "auto" }}>
                    {analysis?.interviewQuestions.map((q, i) => (
                      <li key={i} style={{ fontSize: 12, color: "var(--ink-soft)", display: "flex", alignItems: "flex-start", gap: 8, lineHeight: 1.5 }}>
                        <span style={{ color: "#6ee7b7", fontSize: 9, marginTop: 2, flexShrink: 0 }}>■</span>
                        {q}
                      </li>
                    ))}
                  </ul>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <button
                    onClick={() => {
                      localStorage.setItem("resume", resumeText);
                      window.location.href = "/interview/chat";
                    }}
                    className="btn btn--ink"
                    style={{ flexDirection: "column", padding: "18px 12px", borderRadius: 16, gap: 10 }}
                  >
                    <MessageSquare size={20} color="var(--blush)" />
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>Text Interface</div>
                      <div style={{ fontSize: 10, color: "var(--ink-faint)", marginTop: 2 }}>Terminal chat simulation</div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      localStorage.setItem("resume", resumeText);
                      router.push("/interview/voice");
                    }}
                    className="btn btn--ink"
                    style={{ flexDirection: "column", padding: "18px 12px", borderRadius: 16, gap: 10 }}
                  >
                    <Mic size={20} color="#c4b5fd" />
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>Voice Protocol</div>
                      <div style={{ fontSize: 10, color: "var(--ink-faint)", marginTop: 2 }}>Real-time neural audio</div>
                    </div>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </>
  );
}