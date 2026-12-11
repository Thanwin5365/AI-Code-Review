"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";

import {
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
  Bot,
  User,
  Target,
  Zap,
} from "lucide-react";
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

/* ============================================================
   TYPES (preserved)
============================================================ */
type Analysis = {
  summary?: string;
  keyPoints?: string[];
  risks?: string[];
  recommendations?: string[];
};

type Source = {
  documentId: string;
  documentName: string;
  pageNumber: number;
  chunkIndex: number;
  score: number;
  text: string;
};

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  sources?: Source[];
};

/* ============================================================
   CLOUDMARK ICON (Glowinn brand mark)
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
export default function DocumentAI() {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
    useEffect(() => {
    pdfjs.GlobalWorkerOptions.workerSrc =
      `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }, []);
  /* ── FILE STATE (preserved) ── */
  const [file, setFile] = useState<File | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [documentText, setDocumentText] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);

  /* ── UPLOAD STATE (preserved) ── */
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<
    "idle" | "uploading" | "processing" | "complete" | "error"
  >("idle");
  const [isDragging, setIsDragging] = useState(false);
  const [showFileInfo, setShowFileInfo] = useState(false);

  /* ── CHAT STATE (preserved) ── */
   const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedSource, setSelectedSource] = useState<Source | null>(null);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState(0);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I'm your AI Document Assistant.\n\nUpload a document and I'll analyze its contents for you. Ask me anything about the document once it's processed.",
      timestamp: new Date(),
    },
  ]);

  /* ── REFS (preserved) ── */
    const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  /* ── AUTO SCROLL (preserved) ── */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  /* ── FILE ICON (preserved) ── */
  const getFileIcon = (fileName: string) => {
    const extension = fileName.split(".").pop()?.toLowerCase();
    switch (extension) {
      case "pdf":
        return <FileText className="h-5 w-5 text-rose-400" />;
      case "doc":
      case "docx":
        return <File className="h-5 w-5 text-blue-400" />;
      case "xls":
      case "xlsx":
        return <FileSpreadsheet className="h-5 w-5 text-emerald-400" />;
      case "jpg":
      case "jpeg":
      case "png":
      case "gif":
        return <FileImage className="h-5 w-5 text-purple-400" />;
      case "js":
      case "ts":
      case "tsx":
      case "py":
      case "java":
      case "cpp":
      case "c":
        return <FileCode className="h-5 w-5 text-amber-400" />;
      case "json":
        return <FileJson className="h-5 w-5 text-orange-400" />;
      case "zip":
      case "rar":
      case "7z":
        return <FileArchive className="h-5 w-5 text-slate-400" />;
      case "mp3":
      case "wav":
      case "aac":
        return <FileAudio className="h-5 w-5 text-pink-400" />;
      case "mp4":
      case "avi":
      case "mov":
        return <FileVideo className="h-5 w-5 text-indigo-400" />;
      default:
        return <File className="h-5 w-5 text-slate-400" />;
    }
  };

  const formatFileSize = (size: number) => {
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
    return `${(size / 1024 / 1024).toFixed(2)} MB`;
  };

  const formatTime = (date: Date) =>
    date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

  /* ── UPLOAD DOCUMENT (preserved) ── */
  const handleFileUpload = async (selectedFile: File) => {
  if (!selectedFile) return;

  // Remove previous PDF object URL
  if (pdfUrl) {
    URL.revokeObjectURL(pdfUrl);
  }

  // Create PDF preview URL only for PDF files
  if (selectedFile.type === "application/pdf") {
    const objectUrl = URL.createObjectURL(selectedFile);
    setPdfUrl(objectUrl);
  } else {
    setPdfUrl(null);
  }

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

      if (!data.documentId) {
        throw new Error("Document ID was not returned by the server.");
      }

      setDocumentId(data.documentId);

      setUploadProgress(100);
      setUploadStatus("complete");

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content:
            "✅ Document processed successfully. You can now ask questions about the document.",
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
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
    }

    setPdfUrl(null);
    setSelectedSource(null);
    setFile(null);
    setDocumentText("");
    setAnalysis(null);
    setDocumentId(null);
    setUploadStatus("idle");
    setUploadProgress(0);
    setShowFileInfo(false);
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        role: "assistant",
        content:
          "📂 Document removed from the workspace. You can upload another document whenever you're ready.",
        timestamp: new Date(),
      },
    ]);
  };

  /* ── SEND MESSAGE (preserved) ── */
  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    if (!file || !documentText || !documentId) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content:
            "Please upload and process a document into the workspace before querying.",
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
          documentText,
          documentId,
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
          content:
            data.reply || "I couldn't process that request. Please try again.",
          timestamp: new Date(),
          sources: data.sources || [],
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

  /* ── RENDER ── */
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
      <header
        className="nav"
        style={{ animation: "bloom 0.8s var(--ease-out) both" }}
      >
        <div className="nav__inner">
          {/* Brand */}
          <Link href="/" className="nav__brand">
            <Cloudmark size={19} />
            <span>Alpha AI Suite</span>
          </Link>

          {/* Rail — 3 AI tools */}
          <nav className="nav__rail" aria-label="AI Tools">
            {NAV_TOOLS.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className={tool.href === "/document-ai" ? "is-active" : ""}
              >
                {tool.label}
              </Link>
            ))}
          </nav>

          {/* Actions */}
          <div className="nav__actions">
            <Link href="/" className="nav__register">
              ← Home
            </Link>
          </div>
        </div>
      </header>

      {/* ═══ MAIN LAYOUT ═══ */}
      <div className="chat-layout">
        <div className="chat-layout__panels">
          {/* ═══ LEFT PANEL: WORKSPACE ═══ */}
          <div className="chat-panel chat-panel--left">
            {/* Panel header */}
            <div className="panel-header">
              <span className="panel-header__title">
                <FileText size={13} />
                Workspace
              </span>
              {file && uploadStatus === "complete" && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "4px 10px",
                    borderRadius: "999px",
                    background: "rgba(240,180,196,0.12)",
                    border: "1px solid rgba(240,180,196,0.25)",
                    fontSize: "10px",
                    color: "#f0b4c4",
                    fontWeight: 500,
                  }}
                >
                  <FileCheck size={11} />
                  Indexed
                </motion.div>
              )}
            </div>

            <div className="panel-scrollable">
              {/* UPLOAD ZONE */}
              {!file ? (
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  className={`upload-zone${isDragging ? " upload-zone--dragging" : ""}`}
                >
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: "50%",
                      background: "rgba(22,32,26,0.7)",
                      border: "1px solid var(--hairline)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Upload size={22} color="var(--ink-soft)" />
                  </div>
                  <div>
                    <p
                      style={{
                        fontSize: 15,
                        fontWeight: 500,
                        color: "var(--ink)",
                        marginBottom: 4,
                      }}
                    >
                      Drop your document here
                    </p>
                    <p style={{ fontSize: 12, color: "var(--ink-faint)" }}>
                      Or click to browse local files
                    </p>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "center",
                      gap: 6,
                    }}
                  >
                    {["PDF", "DOCX", "TXT", "JSON", "MD", "CSV"].map((type) => (
                      <span
                        key={type}
                        style={{
                          padding: "3px 9px",
                          borderRadius: 6,
                          background: "rgba(255,255,255,0.06)",
                          border: "1px solid var(--hairline)",
                          fontSize: 10,
                          fontFamily: "var(--font-geist-mono, monospace)",
                          color: "var(--ink-faint)",
                        }}
                      >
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
                <div
                  style={{
                    borderRadius: 14,
                    border: "1px solid rgba(240,180,196,0.2)",
                    background: "rgba(240,180,196,0.05)",
                    padding: "14px 16px",
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          borderRadius: 10,
                          background: "var(--glass)",
                          border: "1px solid var(--hairline)",
                          padding: 10,
                          flexShrink: 0,
                        }}
                      >
                        {getFileIcon(file.name)}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <p
                          style={{
                            fontSize: 13,
                            fontWeight: 500,
                            color: "var(--ink)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {file.name}
                        </p>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            marginTop: 4,
                          }}
                        >
                          <span
                            style={{ fontSize: 11, color: "var(--ink-faint)" }}
                          >
                            {formatFileSize(file.size)}
                          </span>
                          <span
                            style={{
                              width: 1,
                              height: 10,
                              background: "var(--hairline)",
                            }}
                          />
                          {uploadStatus === "complete" ? (
                            <span
                              style={{
                                fontSize: 11,
                                color: "#6ee7b7",
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                              }}
                            >
                              <CheckCircle2 size={11} /> Indexed
                            </span>
                          ) : uploadStatus === "error" ? (
                            <span
                              style={{
                                fontSize: 11,
                                color: "#fca5a5",
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                              }}
                            >
                              <AlertCircle size={11} /> Error
                            </span>
                          ) : (
                            <span
                              style={{
                                fontSize: 11,
                                color: "#fcd34d",
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                              }}
                            >
                              <Clock size={11} /> Parsing
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        onClick={() => setShowFileInfo(!showFileInfo)}
                        style={{
                          padding: 8,
                          borderRadius: 8,
                          color: "var(--ink-soft)",
                        }}
                      >
                        {showFileInfo ? (
                          <ChevronUp size={15} />
                        ) : (
                          <ChevronDown size={15} />
                        )}
                      </button>
                      <button
                        onClick={removeFile}
                        style={{
                          padding: 8,
                          borderRadius: 8,
                          color: "var(--ink-faint)",
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <AnimatePresence>
                    {showFileInfo && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        style={{ overflow: "hidden" }}
                      >
                        <div
                          style={{
                            marginTop: 12,
                            paddingTop: 12,
                            borderTop: "1px solid var(--hairline)",
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr 1fr",
                            gap: 8,
                          }}
                        >
                          {[
                            { label: "Filename", value: file.name },
                            { label: "Size", value: formatFileSize(file.size) },
                            {
                              label: "Type",
                              value: file.type || "Auto-detect",
                            },
                          ].map(({ label, value }) => (
                            <div
                              key={label}
                              style={{
                                background: "rgba(22,32,26,0.5)",
                                border: "1px solid var(--hairline)",
                                borderRadius: 8,
                                padding: "8px 10px",
                              }}
                            >
                              <p
                                style={{
                                  fontSize: 9,
                                  fontWeight: 600,
                                  color: "var(--ink-faint)",
                                  textTransform: "uppercase",
                                  letterSpacing: "0.1em",
                                  marginBottom: 4,
                                }}
                              >
                                {label}
                              </p>
                              <p
                                style={{
                                  fontSize: 11,
                                  color: "var(--ink-soft)",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {value}
                              </p>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* UPLOAD PROGRESS */}
              <AnimatePresence>
                {isUploading && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    style={{
                      marginTop: 14,
                      borderRadius: 14,
                      border: "1px solid rgba(240,180,196,0.2)",
                      background: "var(--glass)",
                      padding: 16,
                    }}
                  >
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 14 }}
                    >
                      <Loader2
                        size={22}
                        className="animate-spin"
                        color="#f0b4c4"
                        style={{ flexShrink: 0 }}
                      />
                      <div style={{ flex: 1 }}>
                        <p
                          style={{
                            fontSize: 12,
                            fontWeight: 500,
                            color: "var(--ink)",
                            marginBottom: 8,
                          }}
                        >
                          {uploadProgress < 90
                            ? "Ingesting Document…"
                            : "Generating Analysis…"}
                        </p>
                        <div
                          style={{
                            height: 4,
                            borderRadius: 999,
                            background: "rgba(255,255,255,0.08)",
                            overflow: "hidden",
                          }}
                        >
                          <motion.div
                            style={{
                              height: "100%",
                              borderRadius: 999,
                              background:
                                "linear-gradient(90deg, rgba(240,180,196,0.7), var(--blush))",
                            }}
                            initial={{ width: 0 }}
                            animate={{ width: `${uploadProgress}%` }}
                            transition={{ ease: "easeOut" }}
                          />
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          fontFamily: "var(--font-geist-mono, monospace)",
                          color: "var(--blush)",
                          minWidth: 32,
                          textAlign: "right",
                        }}
                      >
                        {Math.round(uploadProgress)}%
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ANALYSIS RESULTS */}
              <AnimatePresence>
                {analysis && (
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    style={{
                      marginTop: 16,
                      display: "flex",
                      flexDirection: "column",
                      gap: 12,
                    }}
                  >
                    {analysis.summary && (
                      <div className="analysis-block">
                        <h4 style={{ color: "#f0b4c4" }}>
                          <Sparkles
                            size={11}
                            style={{ display: "inline", marginRight: 6 }}
                          />
                          Summary
                        </h4>
                        <p
                          style={{
                            fontSize: 13,
                            color: "var(--ink-soft)",
                            lineHeight: 1.6,
                          }}
                        >
                          {analysis.summary}
                        </p>
                      </div>
                    )}

                    {analysis.keyPoints && analysis.keyPoints.length > 0 && (
                      <div className="analysis-block">
                        <h4 style={{ color: "#86efac" }}>
                          <Target
                            size={11}
                            style={{ display: "inline", marginRight: 6 }}
                          />
                          Key Insights
                        </h4>
                        <ul
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                          }}
                        >
                          {analysis.keyPoints.map((point, i) => (
                            <li
                              key={i}
                              style={{
                                display: "flex",
                                gap: 10,
                                fontSize: 12,
                                color: "var(--ink-soft)",
                                lineHeight: 1.5,
                              }}
                            >
                              <span
                                style={{
                                  width: 5,
                                  height: 5,
                                  borderRadius: "50%",
                                  background: "#86efac",
                                  flexShrink: 0,
                                  marginTop: 6,
                                }}
                              />
                              {point}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {analysis.risks && analysis.risks.length > 0 && (
                      <div
                        className="analysis-block"
                        style={{
                          borderColor: "rgba(252,165,165,0.2)",
                          background: "rgba(252,165,165,0.05)",
                        }}
                      >
                        <h4 style={{ color: "#fca5a5" }}>
                          <AlertCircle
                            size={11}
                            style={{ display: "inline", marginRight: 6 }}
                          />
                          Identified Risks
                        </h4>
                        <ul
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                          }}
                        >
                          {analysis.risks.map((risk, i) => (
                            <li
                              key={i}
                              style={{
                                display: "flex",
                                gap: 10,
                                fontSize: 12,
                                color: "var(--ink-soft)",
                                lineHeight: 1.5,
                              }}
                            >
                              <span style={{ color: "#fca5a5", flexShrink: 0 }}>
                                ⇂
                              </span>
                              {risk}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {analysis.recommendations &&
                      analysis.recommendations.length > 0 && (
                        <div
                          className="analysis-block"
                          style={{
                            borderColor: "rgba(110,231,183,0.2)",
                            background: "rgba(110,231,183,0.05)",
                          }}
                        >
                          <h4 style={{ color: "#6ee7b7" }}>
                            <Zap
                              size={11}
                              style={{ display: "inline", marginRight: 6 }}
                            />
                            Recommendations
                          </h4>
                          <ul
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 8,
                            }}
                          >
                            {analysis.recommendations.map((rec, i) => (
                              <li
                                key={i}
                                style={{
                                  display: "flex",
                                  alignItems: "flex-start",
                                  gap: 8,
                                  fontSize: 12,
                                  color: "var(--ink-soft)",
                                  lineHeight: 1.5,
                                }}
                              >
                                <CheckCircle2
                                  size={12}
                                  color="#6ee7b7"
                                  style={{ flexShrink: 0, marginTop: 2 }}
                                />
                                {rec}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                  </motion.div>
                )}
              </AnimatePresence>

              {!file && !isUploading && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    height: 120,
                    opacity: 0.4,
                    marginTop: 16,
                  }}
                >
                  <FileText
                    size={32}
                    color="var(--ink-faint)"
                    style={{ marginBottom: 10 }}
                  />
                  <p style={{ fontSize: 12, color: "var(--ink-faint)" }}>
                    Workspace is empty.
                    <br />
                    Upload a document to begin.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* ═══ RIGHT PANEL: CHAT ═══ */}
          <div className="chat-panel chat-panel--right">
            {/* Terminal-style header */}
            <div className="panel-header">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ display: "flex", gap: 6 }}>
                  <div
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      background: "#ff5f57",
                    }}
                  />
                  <div
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      background: "#febc2e",
                    }}
                  />
                  <div
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      background: "#28c840",
                    }}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "3px 10px",
                    borderRadius: 6,
                    background: "rgba(240,180,196,0.08)",
                    border: "1px solid rgba(240,180,196,0.15)",
                    fontSize: 10,
                    fontFamily: "var(--font-geist-mono, monospace)",
                    color: "var(--blush)",
                  }}
                >
                  Document_Query_Protocol.sh
                </div>
              </div>
              {file && uploadStatus === "complete" && (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <div
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      background: "#6ee7b7",
                    }}
                    className="animate-pulse"
                  />
                  <span
                    style={{
                      fontSize: 10,
                      color: "var(--ink-faint)",
                      fontWeight: 500,
                    }}
                  >
                    Document Active
                  </span>
                </div>
              )}
            </div>

            {/* Messages */}
            <div
              className="panel-scrollable"
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: 18,
              }}
            >
              {messages.map((message) => (
                <AnimatePresence key={message.id}>
                  <motion.div
                    initial={{ opacity: 0, y: 12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 280, damping: 26 }}
                    style={{
                      display: "flex",
                      justifyContent:
                        message.role === "user" ? "flex-end" : "flex-start",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 10,
                        maxWidth: "84%",
                        flexDirection:
                          message.role === "user" ? "row-reverse" : "row",
                      }}
                    >
                      {/* Avatar */}
                      <div
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: "50%",
                          flexShrink: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background:
                            message.role === "user"
                              ? "linear-gradient(135deg, rgba(240,180,196,0.3), rgba(240,180,196,0.15))"
                              : "rgba(22,32,26,0.7)",
                          border: `1px solid ${message.role === "user" ? "rgba(240,180,196,0.3)" : "var(--hairline)"}`,
                        }}
                      >
                        {message.role === "user" ? (
                          <User size={13} color="var(--blush)" />
                        ) : (
                          <Bot size={13} color="var(--ink-soft)" />
                        )}
                      </div>

                      {/* Bubble */}
                      <div
                        className={`msg-bubble msg-bubble--${
                          message.role === "user" ? "user" : "ai"
                        }`}
                      >
                        <div
                          style={{ whiteSpace: "pre-wrap", lineHeight: 1.65 }}
                        >
                          {message.content}
                        </div>

                        {/* SOURCES */}
                        {message.role === "assistant" &&
                          message.sources &&
                          message.sources.length > 0 && (
                            <div
                              style={{
                                marginTop: 14,
                                paddingTop: 12,
                                borderTop: "1px solid var(--hairline)",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 6,
                                  marginBottom: 8,
                                }}
                              >
                                <FileText size={11} color="var(--blush)" />

                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 600,
                                    color: "var(--ink-faint)",
                                    textTransform: "uppercase",
                                    letterSpacing: "0.08em",
                                  }}
                                >
                                  Sources
                                </span>
                              </div>

                              <div
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: 6,
                                }}
                              >
                                {message.sources.map((source, index) => (
                                  <div
                                    key={`${source.documentId}-${source.chunkIndex}-${index}`}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      gap: 10,
                                      padding: "8px 10px",
                                      borderRadius: 9,
                                      background: "rgba(255,255,255,0.035)",
                                      border: "1px solid var(--hairline)",
                                    }}
                                  >
                                    <div
                                      style={{
                                        minWidth: 0,
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 8,
                                      }}
                                    >
                                      {getFileIcon(source.documentName)}

                                      <div style={{ minWidth: 0 }}>
                                        <p
                                          style={{
                                            fontSize: 11,
                                            fontWeight: 500,
                                            color: "var(--ink-soft)",
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                            whiteSpace: "nowrap",
                                          }}
                                        >
                                          {source.documentName}
                                        </p>

                                        <p
                                          style={{
                                            fontSize: 9,
                                            color: "var(--ink-faint)",
                                            marginTop: 2,
                                          }}
                                        >
                                          Page {source.pageNumber}
                                        </p>
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedSource(source);
                                      }}
                                      style={{
                                        flexShrink: 0,
                                        padding: "5px 9px",
                                        borderRadius: 6,
                                        border:
                                          "1px solid rgba(240,180,196,0.2)",
                                        background: "rgba(240,180,196,0.06)",
                                        color: "var(--blush)",
                                        fontSize: 9,
                                        fontWeight: 600,
                                        cursor: "pointer",
                                      }}
                                    >
                                      Show
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                        <span
                          style={{
                            display: "block",
                            marginTop: 8,
                            fontSize: 10,
                            opacity: 0.5,
                            fontFamily: "var(--font-geist-mono, monospace)",
                            textAlign:
                              message.role === "user" ? "right" : "left",
                          }}
                        >
                          {formatTime(message.timestamp)}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              ))}

              {/* Typing indicator */}
              <AnimatePresence>
                {loading && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: "50%",
                        flexShrink: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "rgba(22,32,26,0.7)",
                        border: "1px solid var(--hairline)",
                      }}
                    >
                      <Bot size={13} color="var(--ink-soft)" />
                    </div>
                    <div
                      className="msg-bubble msg-bubble--ai"
                      style={{ display: "flex", alignItems: "center", gap: 10 }}
                    >
                      <div style={{ display: "flex", gap: 5 }}>
                        {[0, 150, 300].map((delay) => (
                          <span
                            key={delay}
                            className="animate-bounce"
                            style={{
                              width: 7,
                              height: 7,
                              borderRadius: "50%",
                              background: "var(--blush)",
                              animationDelay: `${delay}ms`,
                            }}
                          />
                        ))}
                      </div>
                      <span style={{ fontSize: 12, color: "var(--ink-faint)" }}>
                        Parsing semantic nodes…
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div ref={messagesEndRef} style={{ height: 4 }} />
            </div>

            {/* ═══ PILL INPUT ═══ */}
            <div
              style={{
                padding: "12px 16px",
                flexShrink: 0,
                borderTop: "1px solid var(--hairline)",
              }}
            >
              <div
                className="input-pill"
                style={{
                  opacity: !file || uploadStatus !== "complete" ? 0.5 : 1,
                  pointerEvents:
                    !file || uploadStatus !== "complete" ? "none" : "auto",
                }}
              >
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={!file || uploadStatus !== "complete" || loading}
                  placeholder={
                    file && uploadStatus === "complete"
                      ? "Query the document knowledge base…"
                      : "Awaiting document processing…"
                  }
                  rows={1}
                  onInput={(e) => {
                    const target = e.target as HTMLTextAreaElement;
                    target.style.height = "auto";
                    target.style.height =
                      Math.min(target.scrollHeight, 130) + "px";
                  }}
                />
                <button
                  onClick={sendMessage}
                  disabled={
                    !input.trim() ||
                    !file ||
                    uploadStatus !== "complete" ||
                    loading
                  }
                  className="btn btn--pearl"
                  style={{
                    padding: "10px 14px",
                    fontSize: 13,
                    flexShrink: 0,
                    opacity: !input.trim() || loading ? 0.5 : 1,
                    transition: "opacity 0.2s",
                  }}
                >
                  {loading ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Send size={15} />
                  )}
                </button>
              </div>
              <p
                style={{
                  textAlign: "center",
                  marginTop: 8,
                  fontSize: 10,
                  color: "var(--ink-faint)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                }}
              >
                <Sparkles size={10} color="var(--blush)" />
                Intelligence driven by contextual RAG extraction. Verify
                critical data.
              </p>
            </div>
          </div>
        </div>
      </div>
      {/* SOURCE VIEWER */}
      <AnimatePresence>
        {selectedSource && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedSource(null)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              background: "rgba(0,0,0,0.75)",
              backdropFilter: "blur(10px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 30,
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 20 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "min(900px, 95vw)",
                height: "min(800px, 90vh)",
                borderRadius: 18,
                overflow: "hidden",
                border: "1px solid var(--hairline)",
                background: "#111a15",
                boxShadow: "0 30px 100px rgba(0,0,0,0.5)",
                display: "flex",
                flexDirection: "column",
              }}
            >
              {/* Viewer Header */}
              <div
                style={{
                  height: 56,
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0 18px",
                  borderBottom: "1px solid var(--hairline)",
                  background: "rgba(22,32,26,0.9)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    minWidth: 0,
                  }}
                >
                  {getFileIcon(selectedSource.documentName)}

                  <div style={{ minWidth: 0 }}>
                    <p
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: "var(--ink)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {selectedSource.documentName}
                    </p>

                    <p
                      style={{
                        fontSize: 10,
                        color: "var(--ink-faint)",
                        marginTop: 2,
                      }}
                    >
                      Page {selectedSource.pageNumber} · Source{" "}
                      {selectedSource.chunkIndex + 1}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedSource(null)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    border: "1px solid var(--hairline)",
                    background: "rgba(255,255,255,0.04)",
                    color: "var(--ink-soft)",
                    cursor: "pointer",
                    fontSize: 18,
                  }}
                >
                  ×
                </button>
              </div>

              {/* Source Content */}
              <div
                style={{
                  flex: 1,
                  overflow: "auto",
                  padding: 24,
                }}
              >
                <div
                  style={{
                    maxWidth: 760,
                    margin: "0 auto",
                    borderRadius: 12,
                    border: "1px solid var(--hairline)",
                    background: "rgba(255,255,255,0.025)",
                    padding: 24,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 18,
                      paddingBottom: 12,
                      borderBottom: "1px solid var(--hairline)",
                    }}
                  >
                    <FileText size={15} color="var(--blush)" />

                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: "var(--blush)",
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                      }}
                    >
                      Retrieved Document Source
                    </span>
                  </div>

                  <p
                    style={{
                      fontSize: 13,
                      lineHeight: 1.8,
                      color: "var(--ink-soft)",
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {selectedSource.text}
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
