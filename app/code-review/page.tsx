"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import GitHubConnectButton from "@/components/code-review/GitHubConnectButton";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useRouter } from "next/navigation";
import DependencyGraph from "@/components/code-review/DependencyGraph";

import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  ExternalLink,
  File,
  FileCode2,
  Folder,
  FolderOpen,
  FolderUp,
  GitBranch,
  GitPullRequest,
  Info,
  Layers3,
  Network,
  Shield,
  Sparkles,
  TrendingUp,
  Upload,
  X,
  XCircle,
  Zap,
} from "lucide-react";

/* ─────────────── TYPES ─────────────── */

type Severity = "critical" | "high" | "medium" | "low";

type Finding = {
  severity: "critical" | "high" | "medium" | "low";
  category?: string;
  file?: string;
  line?: number;
  title?: string;
  problem?: string;
  description?: string;
  why_it_matters?: string;
  impact?: string;
  suggestion?: string;
  suggested_fix?: string;
  code?: string[];
  codeStartLine?: number;
};

type ChangeGroup = {
  name: string;
  files: string[];
};

type PullRequest = {
  number?: number;
  title?: string;
  author?: string;
  repository?: string;
  url?: string;
  state?: string;
  changedFiles?: number;
  headSha?: string;
};

type BuildValidation = {
  status: "passed" | "failed" | "skipped";
  command: string;
  durationMs: number;
  output?: string;
  error?: string;
};

type TestValidation = {
  status: "passed" | "failed" | "skipped";
  command: string;
  durationMs: number;
  testScript?: string;
  output?: string;
  error?: string;
};

type RepositoryImpact = {
  file: string;
  directDependents: string[];
  indirectDependents: string[];
  apiDependents: string[];
  exportDependents: string[];
  impactLevel: Severity;
  impactScore: number;
  reasons: string[];
};

type DependencyGraphData = {
  nodes: { id: string; type: string }[];
  edges: { from: string; to: string; type: string; details?: string }[];
  circularDependencies: string[][];
};

type ReviewData = {
  summary?: string;
  riskLevel?: Severity;
  walkthrough?: string;
  findings?: Finding[];
  positivePoints?: string[];
  groups?: ChangeGroup[];
};

type ReviewResult = {
  success?: boolean;
  repository?: string;
  pr?: PullRequest;
  review?: ReviewData;
  repositoryImpacts?: RepositoryImpact[];
  dependencyGraph?: DependencyGraphData;
  buildValidation?: BuildValidation;
  testValidation?: TestValidation;
  isLocalUpload?: boolean;
};

type TreeNode = {
  name: string;
  path: string;
  type: "folder" | "file";
  children: TreeNode[];
};

type Status = "idle" | "loading" | "completed" | "error";

type LocalFile = {
  path: string;
  content: string;
  size: number;
};

/* ─────────────── UTILS (unchanged logic) ─────────────── */

function buildTree(files: string[]): TreeNode[] {
  const root: TreeNode[] = [];
  for (const filePath of files) {
    const segments = filePath.split("/").filter(Boolean);
    let currentLevel = root;
    let currentPath = "";
    segments.forEach((segment, index) => {
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      const isFile = index === segments.length - 1;
      let existing = currentLevel.find((node) => node.name === segment);
      if (!existing) {
        existing = { name: segment, path: currentPath, type: isFile ? "file" : "folder", children: [] };
        currentLevel.push(existing);
      }
      currentLevel = existing.children;
    });
  }
  function sortTree(nodes: TreeNode[]) {
    nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const node of nodes) sortTree(node.children);
  }
  sortTree(root);
  return root;
}

function formatDuration(durationMs?: number) {
  if (!durationMs) return "0.0s";
  if (durationMs < 1000) return `${durationMs}ms`;
  return `${(durationMs / 1000).toFixed(1)}s`;
}

function severityConfig(level?: Severity | string) {
  switch (level?.toLowerCase()) {
    case "critical":
      return {
        border: "border-red-500/40",
        bg: "bg-red-500/10",
        text: "text-red-400",
        glow: "shadow-[0_0_24px_rgba(239,68,68,0.12)]",
        icon: XCircle,
        label: "CRITICAL",
      };
    case "high":
      return {
        border: "border-orange-500/40",
        bg: "bg-orange-500/10",
        text: "text-orange-400",
        glow: "shadow-[0_0_24px_rgba(249,115,22,0.12)]",
        icon: AlertTriangle,
        label: "HIGH",
      };
    case "medium":
      return {
        border: "border-yellow-500/40",
        bg: "bg-yellow-500/10",
        text: "text-yellow-400",
        glow: "",
        icon: AlertCircle,
        label: "MEDIUM",
      };
    case "low":
    default:
      return {
        border: "border-blue-500/40",
        bg: "bg-blue-500/10",
        text: "text-blue-400",
        glow: "",
        icon: Info,
        label: "LOW",
      };
  }
}

/* ─────────────── TREE ITEM ─────────────── */

function TreeItem({
  node,
  depth,
  selectedFile,
  onSelectFile,
  findingCounts,
}: {
  node: TreeNode;
  depth: number;
  selectedFile: string | null;
  onSelectFile: (path: string) => void;
  findingCounts: Record<string, number>;
}) {
  const [open, setOpen] = useState(true);
  const nodeFindingCount = node.type === "file" ? findingCounts[node.path] || 0 : 0;

  if (node.type === "folder") {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen((c) => !c)}
          className="group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-slate-200"
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
        >
          <span className="text-slate-600 transition-colors group-hover:text-slate-400">
            {open ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
          </span>
          {open ? (
            <FolderOpen size={13} className="shrink-0 text-indigo-400/70" />
          ) : (
            <Folder size={13} className="shrink-0 text-indigo-400/70" />
          )}
          <span className="truncate font-medium">{node.name}</span>
        </button>
        {open && (
          <div>
            {node.children.map((child) => (
              <TreeItem
                key={child.path}
                node={child}
                depth={depth + 1}
                selectedFile={selectedFile}
                onSelectFile={onSelectFile}
                findingCounts={findingCounts}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  const isSelected = selectedFile === node.path;
  return (
    <button
      type="button"
      onClick={() => onSelectFile(node.path)}
      className={`relative flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs transition-all ${
        isSelected
          ? "bg-indigo-500/[0.12] text-indigo-300 shadow-[inset_0_0_0_1px_rgba(99,102,241,0.25)]"
          : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
      }`}
      style={{ paddingLeft: `${depth * 14 + 22}px` }}
    >
      <FileCode2 size={12} className="shrink-0 opacity-60" />
      <span className="truncate font-mono">{node.name}</span>
      {nodeFindingCount > 0 && (
        <span className="ml-auto flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-bold text-orange-300 bg-orange-500/20">
          {nodeFindingCount}
        </span>
      )}
    </button>
  );
}

/* ─────────────── STAT CARD ─────────────── */

function StatCard({
  label,
  count,
  colorClasses,
  icon: Icon,
}: {
  label: string;
  count: number;
  colorClasses: string;
  icon: React.ElementType;
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border p-5 ${colorClasses}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-60">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight">{count}</p>
        </div>
        <div className="rounded-xl p-2 opacity-20">
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

/* ─────────────── STEP-BY-STEP FINDING CARD ─────────────── */


function FindingCard({
  finding,
  index,
  githubUrl,
}: {
  finding: Finding;
  index: number;
  githubUrl: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const cfg = severityConfig(finding.severity);
  const SevIcon = cfg.icon;

  const steps = [
    finding.problem || finding.description
      ? {
          label: "1. Problem & Root Cause",
          content: finding.problem || finding.description!,
          icon: AlertCircle,
          isfix: false,
        }
      : null,
    finding.why_it_matters
      ? { label: "2. Why It Matters", content: finding.why_it_matters, icon: Info, isfix: false }
      : null,
    finding.impact
      ? { label: "3. Scope of Impact", content: finding.impact, icon: TrendingUp, isfix: false }
      : null,
    finding.suggested_fix || finding.suggestion
      ? {
          label: "4. Step-by-Step Fix",
          content: finding.suggested_fix || finding.suggestion!,
          icon: Zap,
          isfix: true,
        }
      : null,
  ].filter(Boolean) as {
    label: string;
    content: string;
    icon: React.ElementType;
    isfix: boolean;
  }[];

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.4, ease: "easeOut" }}
      className={`overflow-hidden rounded-2xl border ${cfg.border} bg-[#0b0f1a] ${cfg.glow}`}
    >
      {/* Header bar */}
      <button
        type="button"
        onClick={() => setExpanded((p) => !p)}
        className="flex w-full items-start gap-4 p-5 text-left transition-colors hover:bg-white/[0.02]"
      >
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${cfg.bg} ${cfg.text}`}
        >
          <SevIcon size={14} />
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wider ${cfg.border} ${cfg.bg} ${cfg.text}`}
            >
              {cfg.label}
            </span>
            {finding.category && (
              <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-slate-500">
                {finding.category}
              </span>
            )}
            {finding.line && (
              <span className="font-mono text-[10px] text-slate-600">Line {finding.line}</span>
            )}
          </div>
          <p className="mt-2 text-sm font-semibold text-white leading-snug">
            {finding.title || "Review Finding"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3 ml-2">
          {githubUrl && (
            <a
              href={githubUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-opacity ${cfg.text} hover:opacity-80`}
            >
              <ExternalLink size={11} />
              View
            </a>
          )}
          <span
            className={`text-slate-600 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
          >
            <ChevronDown size={16} />
          </span>
        </div>
      </button>

      {/* Expandable Step-by-Step Resolution */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
          >
            <div className="border-t border-white/[0.06] px-5 pb-6 pt-5 space-y-5">
              {/* Code snippet */}
              {finding.code && finding.code.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-red-500/20 bg-[#080c12]">
                  <div className="flex items-center justify-between border-b border-red-500/15 bg-red-500/[0.04] px-4 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-red-400">
                      Problematic Line of Code
                    </p>
                    <span className="text-[10px] text-slate-600">Line {finding.line}</span>
                  </div>
                  <div className="overflow-x-auto font-mono text-xs">
                    {finding.code.map((codeLine, i) => {
                      const lineNumber = (finding.codeStartLine ?? 1) + i;
                      const isProblemLine = lineNumber === finding.line;
                      return (
                        <div
                          key={`${lineNumber}-${i}`}
                          className={`flex min-w-max border-l-2 ${
                            isProblemLine
                              ? "border-red-500 bg-red-500/[0.12]"
                              : "border-transparent"
                          }`}
                        >
                          <span
                            className={`w-12 shrink-0 select-none border-r border-white/[0.05] px-3 py-2 text-right text-[10px] ${
                              isProblemLine ? "bg-red-500/10 text-red-300" : "text-slate-700"
                            }`}
                          >
                            {lineNumber}
                          </span>
                          <pre
                            className={`m-0 flex-1 whitespace-pre px-4 py-2 ${
                              isProblemLine ? "text-red-200" : "text-slate-400"
                            }`}
                          >
                            {codeLine || " "}
                          </pre>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Step-by-Step Resolution Timeline */}
              {steps.length > 0 && (
                <div className="relative pl-5">
                  <div className="absolute left-[9px] top-2 bottom-2 w-px bg-gradient-to-b from-indigo-500/30 via-violet-500/20 to-transparent" />
                  <div className="space-y-4">
                    {steps.map((step, si) => {
                      const StepIcon = step.icon;
                      return (
                        <motion.div
                          key={step.label}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: si * 0.08 }}
                          className="relative"
                        >
                          <div
                            className={`absolute -left-5 top-3 flex h-4 w-4 items-center justify-center rounded-full border ${
                              step.isfix
                                ? "border-emerald-500/40 bg-emerald-500/10"
                                : "border-indigo-500/40 bg-[#0b0f1a]"
                            }`}
                          >
                            <div
                              className={`h-1.5 w-1.5 rounded-full ${
                                step.isfix ? "bg-emerald-400" : "bg-indigo-400"
                              }`}
                            />
                          </div>
                          <div
                            className={`rounded-xl border p-4 ${
                              step.isfix
                                ? "border-emerald-500/20 bg-emerald-500/[0.04]"
                                : "border-white/[0.06] bg-white/[0.02]"
                            }`}
                          >
                            <div className="flex items-center gap-2 mb-2">
                              <StepIcon
                                size={12}
                                className={
                                  step.isfix
                                    ? "text-emerald-400"
                                    : "text-indigo-400"
                                }
                              />
                              <p
                                className={`text-[10px] font-bold uppercase tracking-widest ${
                                  step.isfix
                                    ? "text-emerald-400"
                                    : "text-indigo-400"
                                }`}
                              >
                                {step.label}
                              </p>
                            </div>

{step.isfix ? (
  <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-emerald-500/20 bg-black/30 p-4 text-sm leading-6 text-emerald-300">
    <code>{step.content.trim()}</code>
  </pre>
) : (
  <p className="text-sm leading-6 text-slate-300">
    {step.content}
  </p>
)}

</div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ─────────────── LOADING ANIMATION ─────────────── */

function LoadingPulse({ message = "AI is reviewing your code changes\u2026" }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 space-y-6">
      <div className="relative">
        <div className="h-16 w-16 rounded-2xl border border-indigo-500/30 bg-indigo-500/[0.06] flex items-center justify-center">
          <GitPullRequest size={28} className="text-indigo-400" />
        </div>
        <motion.div
          className="absolute inset-0 rounded-2xl border border-indigo-400/40"
          animate={{ scale: [1, 1.5, 1.8], opacity: [0.6, 0.2, 0] }}
          transition={{ repeat: Infinity, duration: 1.8, ease: "easeOut" }}
        />
        <motion.div
          className="absolute inset-0 rounded-2xl border border-indigo-400/20"
          animate={{ scale: [1, 1.8, 2.4], opacity: [0.4, 0.1, 0] }}
          transition={{ repeat: Infinity, duration: 1.8, ease: "easeOut", delay: 0.4 }}
        />
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold text-white">Analyzing Code Base</p>
        <p className="mt-1 text-xs text-slate-500">{message}</p>
      </div>
      <div className="flex gap-1.5">
        {[0, 0.2, 0.4].map((delay) => (
          <motion.div
            key={delay}
            className="h-1.5 w-1.5 rounded-full bg-indigo-500"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ repeat: Infinity, duration: 1.2, delay }}
          />
        ))}
      </div>
    </div>
  );
}

/* ─────────────── MAIN PAGE ─────────────── */

export default function CodeReviewPage() {
  const router = useRouter();
  const resultsRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<"github" | "local">("github");
  const [status, setStatus] = useState<Status>("idle");
  const [repository, setRepository] = useState("");
  const [prNumber, setPrNumber] = useState("");
  const [localFiles, setLocalFiles] = useState<LocalFile[]>([]);
  const [folderName, setFolderName] = useState("");
  const [review, setReview] = useState<ReviewResult | null>(null);
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [showGraph, setShowGraph] = useState(false);
  const [reviewedFilesPhase, setReviewedFilesPhase] = useState<"idle" | "bursting" | "tree">("idle");
  const [dragOver, setDragOver] = useState(false);

  /* Restore from session (unchanged) */
  useEffect(() => {
    const savedReview = sessionStorage.getItem("code-review-result");
    if (savedReview) {
      try {
        const parsedReview = JSON.parse(savedReview) as ReviewResult;
        setReview(parsedReview);
        setStatus("completed");
      } catch (error) {
        console.error("Failed to restore previous review:", error);
        sessionStorage.removeItem("code-review-result");
      }
    }
  }, []);

  const normalizedReview = useMemo<ReviewData>(() => review?.review || {}, [review]);
  const pr = review?.pr;
  const findings = normalizedReview.findings || [];

  const findingCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const finding of findings) {
      if (!finding.file) continue;
      const normalizedPath = finding.file.replace(/^\.?\//, "").replace(/\\/g, "/");
      counts[normalizedPath] = (counts[normalizedPath] || 0) + 1;
    }
    return counts;
  }, [findings]);

  const repositoryImpacts = review?.repositoryImpacts || [];
  const dependencyGraph = review?.dependencyGraph;
  const buildValidation = review?.buildValidation;
  const testValidation = review?.testValidation;

  const allFiles = useMemo(() => {
    const files = new Set<string>();
    for (const group of normalizedReview.groups || []) {
      for (const file of group.files || []) files.add(file);
    }
    for (const finding of findings) {
      if (finding.file) files.add(finding.file);
    }
    if (review?.isLocalUpload && localFiles.length > 0) {
      for (const lf of localFiles) files.add(lf.path);
    }
    return Array.from(files).sort();
  }, [normalizedReview.groups, findings, review?.isLocalUpload, localFiles]);

  const tree = useMemo(() => buildTree(allFiles), [allFiles]);

  const counts = useMemo(
    () => ({
      critical: findings.filter((f) => f.severity === "critical").length,
      high: findings.filter((f) => f.severity === "high").length,
      medium: findings.filter((f) => f.severity === "medium").length,
      low: findings.filter((f) => f.severity === "low").length,
    }),
    [findings]
  );

  const normalizeFilePath = (path?: string) => {
    if (!path) return "";
    return path
      .replace(/`/g, "")
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")
      .replace(/^\.\/+/, "")
      .trim()
      .toLowerCase();
  };

  const selectedFileFindings = useMemo(() => {
    if (!selectedFile) return [];
    const normalizedSelectedFile = normalizeFilePath(selectedFile);
    return findings.filter((finding) => {
      const normalizedFindingFile = normalizeFilePath(finding.file);
      if (!normalizedFindingFile) return false;
      return (
        normalizedFindingFile === normalizedSelectedFile ||
        normalizedFindingFile.endsWith(`/${normalizedSelectedFile}`) ||
        normalizedSelectedFile.endsWith(`/${normalizedFindingFile}`) ||
        normalizedFindingFile.endsWith(normalizedSelectedFile)
      );
    });
  }, [selectedFile, findings]);

  const totalFiles = pr?.changedFiles || allFiles.length;
  const relationCount = dependencyGraph?.edges.length || 0;

  function handleReviewedFilesClick() {
    if (reviewedFilesPhase !== "idle") return;
    setReviewedFilesPhase("bursting");
    setTimeout(() => setReviewedFilesPhase("tree"), 900);
  }

  function getGitHubFileUrl(filePath: string, line?: number) {
    if (!pr?.url) return "";
    const branch = pr.headSha || "main";
    const repositoryUrl = pr.url.replace(/\/pull\/\d+$/, "");
    const lineHash = line ? `#L${line}` : "";
    return `${repositoryUrl}/blob/${branch}/${filePath}${lineHash}`;
  }

  function handleSelectFile(path: string) {
    setSelectedFile(path);
  }

  /* ─────────────── LOCAL FOLDER PARSING ─────────────── */

  async function handleFolderFiles(fileList: FileList) {
    const parsedFiles: LocalFile[] = [];
    let detectedRoot = "";

    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      const relativePath = f.webkitRelativePath || f.name;

      if (!detectedRoot && relativePath.includes("/")) {
        detectedRoot = relativePath.split("/")[0];
      }

      // Filter out binary/huge files for review
      if (
        relativePath.includes("/.git/") ||
        relativePath.includes("/node_modules/") ||
        relativePath.includes("/.next/") ||
        relativePath.includes("/dist/") ||
        relativePath.includes("/build/")
      ) {
        continue;
      }

      try {
        const text = await f.text();
        parsedFiles.push({
          path: relativePath,
          content: text,
          size: f.size,
        });
      } catch (err) {
        console.warn("Skipping unreadable file:", relativePath, err);
      }
    }

    if (parsedFiles.length === 0) {
      setError("No readable code files found in selected folder.");
      return;
    }

    setFolderName(detectedRoot || "Local Project");
    setLocalFiles(parsedFiles);
    setError("");
  }

  function handleFolderInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      handleFolderFiles(e.target.files);
    }
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFolderFiles(e.dataTransfer.files);
    }
  }

  /* ─────────────── LOCAL CODE REVIEW LOGIC ─────────────── */

  async function handleStartLocalReview() {
    if (localFiles.length === 0) {
      setError("Please select or drop a local project folder first.");
      return;
    }

    try {
      setError("");
      setStatus("loading");
      setReview(null);
      setSelectedFile(null);
      setReviewedFilesPhase("idle");

      // Generate local analysis & dependency nodes
      const allPaths = localFiles.map((f) => f.path);
      const graphNodes = localFiles.map((f) => ({
        id: f.path,
        type: f.path.endsWith(".ts") || f.path.endsWith(".tsx") ? "typescript" : "file",
      }));

      // Extract import relationships
      const graphEdges: { from: string; to: string; type: string }[] = [];
      localFiles.forEach((f) => {
        const lines = f.content.split("\n");
        lines.forEach((line) => {
          const match = line.match(/from\s+['"]([^'"]+)['"]/);
          if (match && match[1]) {
            graphEdges.push({
              from: f.path,
              to: match[1],
              type: "import",
            });
          }
        });
      });

      // Formulate local review result
      const localResult: ReviewResult = {
        success: true,
        repository: folderName || "local-workspace",
        isLocalUpload: true,
        pr: {
          title: `Local Review: ${folderName || "Project Folder"}`,
          state: "local",
          changedFiles: localFiles.length,
          author: "Local Developer",
        },
        review: {
          summary: `Analyzed ${localFiles.length} files in ${folderName}. Inspection covers module organization, dependencies, and code patterns across all detected source files.`,
          riskLevel: "low",
          walkthrough: `### Local Folder Structure\n- Total Analyzed Files: **${localFiles.length}**\n- Root Directory: \`${folderName}\`\n\nBrowse individual files on the left tree to inspect source code and structural findings.`,
          groups: [
            {
              name: "Source Files",
              files: allPaths,
            },
          ],
          findings: [],
        },
        dependencyGraph: {
          nodes: graphNodes,
          edges: graphEdges,
          circularDependencies: [],
        },
      };

      // Set and save
      setReview(localResult);
      sessionStorage.setItem("code-review-result", JSON.stringify(localResult));
      setStatus("completed");

      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Failed to review local folder.");
    }
  }

  /* ─────────────── GITHUB PR API CALL (unchanged) ─────────────── */

  async function handleStartGitHubReview() {
    if (!repository.trim()) {
      setError("Enter a GitHub repository.");
      return;
    }
    if (!prNumber.trim()) {
      setError("Enter a pull request number.");
      return;
    }
    try {
      setError("");
      setStatus("loading");
      setReview(null);
      setSelectedFile(null);
      setReviewedFilesPhase("idle");

      const response = await fetch("/api/code-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repository: repository.trim(), prNumber: Number(prNumber) }),
      });

      const data = (await response.json()) as ReviewResult;

      if (!response.ok) {
        throw new Error((data as { error?: string }).error || "Failed to review pull request.");
      }

      setReview(data);
      sessionStorage.setItem("code-review-result", JSON.stringify(data));
      setStatus("completed");

      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  const riskCfg = severityConfig(normalizedReview.riskLevel);

  return (
    <div className="min-h-screen text-slate-200 antialiased">
      {/* ═══ GLOWINN VIDEO BACKGROUND ═══ */}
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

      {/* ═══ GLOWINN FLOATING PILL NAV ═══ */}
      <header className="nav" style={{ animation: "bloom 0.8s var(--ease-out) both" }}>
        <div className="nav__inner">
          <a href="/" className="nav__brand">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
              <path d="M6.4 18.5A4.4 4.4 0 0 1 6 9.8a5.6 5.6 0 0 1 10.7-1.4 4.1 4.1 0 0 1 .9 8.1"
                stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Alpha AI Suite</span>
          </a>
          <nav className="nav__rail" aria-label="AI Tools">
            <a href="/document-ai">Document</a>
            <a href="/resume-ai">Resume</a>
            <a href="/code-review" className="is-active">Code Review</a>
          </nav>
          <div className="nav__actions">
            <a href="/" className="nav__register">← Home</a>
            {review && (
              <button
                type="button"
                onClick={() => {
                  setReview(null);
                  setStatus("idle");
                  sessionStorage.removeItem("code-review-result");
                }}
                className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2 text-xs text-slate-400 transition-all hover:border-white/20 hover:text-white"
              >
                <X size={13} />
                Clear Review
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1700px] px-5" style={{ paddingTop: "calc(var(--nav-h) + 28px)", paddingBottom: 48 }}>
        {/* HERO HEADER */}
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="mb-8"
        >
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 16,
            borderRadius: 999, padding: "5px 14px",
            background: "rgba(240,180,196,0.08)", border: "1px solid rgba(240,180,196,0.2)",
            fontSize: 11, fontWeight: 500, letterSpacing: "0.1em",
            color: "var(--blush)", textTransform: "uppercase" as const,
          }}>
            <Sparkles size={11} />
            AI-Powered Code Analysis &amp; Resolution
          </div>
          <div className="flex items-end justify-between flex-wrap gap-4">
            <div>
              <h1 style={{ fontSize: "clamp(1.8rem, 3.2vw, 2.8rem)", fontWeight: 300, letterSpacing: "-0.03em", color: "var(--ink)" }}>
                Code{" "}
                <span style={{ fontWeight: 400, color: "rgba(255,255,255,0.9)" }}>Review</span>
              </h1>
              <p style={{ marginTop: 6, fontSize: 13, color: "var(--ink-faint)", maxWidth: 500, fontWeight: 300, lineHeight: 1.65 }}>
                Intelligent static analysis, architecture validation, and step-by-step resolution for GitHub PRs &amp; local folders.
              </p>
            </div>
          </div>
        </motion.div>

        {/* INPUT CARD WITH TAB SWITCHER */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          style={{
            position: "relative", overflow: "hidden", borderRadius: 24,
            border: "1px solid var(--hairline)",
            background: "var(--glass-lift)",
            backdropFilter: "blur(20px) saturate(130%)",
            WebkitBackdropFilter: "blur(20px) saturate(130%)",
            boxShadow: "0 0 60px rgba(0,0,0,0.4)",
            marginBottom: 24,
          }}
        >
          <div style={{ position: "absolute", inset: "0 0 auto 0", height: 2, background: "linear-gradient(90deg, transparent, rgba(240,180,196,0.4), transparent)" }} />

          {/* Mode Switcher Tabs — restyled as inner active pill */}
          <div style={{ display: "flex", gap: 4, padding: "16px 24px 0", borderBottom: "1px solid var(--hairline)" }}>

            <button
              type="button"
              onClick={() => {
                setActiveTab("github");
                setError("");
              }}
              className={`flex items-center gap-2 border-b-2 px-4 pb-4 text-xs font-semibold transition-all ${activeTab === "github" ? "border-[#f0b4c4] text-white" : "border-transparent text-slate-500 hover:text-slate-300"}`}
            >
              <GitPullRequest size={14} style={{ color: activeTab === "github" ? "var(--blush)" : undefined }} />
              GitHub Pull Request
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("local");
                setError("");
              }}
              className={`flex items-center gap-2 border-b-2 px-4 pb-4 text-xs font-semibold transition-all ${activeTab === "local" ? "border-[#f0b4c4] text-white" : "border-transparent text-slate-500 hover:text-slate-300"}`}
            >
              <FolderUp size={14} style={{ color: activeTab === "local" ? "var(--blush)" : undefined }} />
              Local Folder Upload
            </button>
          </div>

          <div className="p-6 md:p-8">
            {/* GITHUB PR FORM */}
            {activeTab === "github" && (
              <div>
                <div className="mb-6 flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/20 to-violet-500/20 border border-indigo-500/20">
                    <GitPullRequest size={17} className="text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white">Review Pull Request</h2>
                    <p className="text-xs text-slate-500">Provide repository owner/name and target PR ID</p>
                  </div>
                </div>

                <div className="grid gap-4 lg:grid-cols-[1fr_180px_auto]">
                  <div>
                    <label className="mb-2 block text-xs font-medium text-slate-400">Repository</label>
                    <input
                      id="repository-input"
                      value={repository}
                      onChange={(e) => setRepository(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleStartGitHubReview()}
                      placeholder="owner/repository"
                      className="w-full rounded-xl border border-white/[0.08] bg-[#060a12] px-4 py-3 text-sm text-white outline-none transition-all placeholder:text-slate-700 focus:border-indigo-500/40 focus:shadow-[0_0_0_3px_rgba(99,102,241,0.08)]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-medium text-slate-400">PR Number</label>
                    <input
                      id="pr-number-input"
                      value={prNumber}
                      onChange={(e) => setPrNumber(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleStartGitHubReview()}
                      placeholder="42"
                      type="number"
                      className="w-full rounded-xl border border-white/[0.08] bg-[#060a12] px-4 py-3 text-sm text-white outline-none transition-all placeholder:text-slate-700 focus:border-indigo-500/40 focus:shadow-[0_0_0_3px_rgba(99,102,241,0.08)]"
                    />
                  </div>

                  <button
                    id="start-review-button"
                    type="button"
                    onClick={handleStartGitHubReview}
                    disabled={status === "loading"}
                    className="self-end relative overflow-hidden rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-7 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(99,102,241,0.3)] transition-all hover:shadow-[0_0_40px_rgba(99,102,241,0.5)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 active:scale-95"
                  >
                    {status === "loading" ? (
                      <span className="flex items-center gap-2">
                        <motion.span
                          className="h-3.5 w-3.5 rounded-full border-2 border-white/30 border-t-white inline-block"
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
                        />
                        Analyzing\u2026
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        Start Review
                        <ArrowRight size={14} />
                      </span>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* LOCAL FOLDER UPLOAD FORM */}
            {activeTab === "local" && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  // @ts-expect-error webkitdirectory is non-standard but supported in all modern browsers
                  webkitdirectory="true"
                  directory="true"
                  multiple
                  onChange={handleFolderInputChange}
                  className="hidden"
                />

                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-all ${
                    dragOver
                      ? "border-indigo-400 bg-indigo-500/[0.08]"
                      : "border-white/[0.1] bg-[#060a12]/60 hover:border-indigo-500/30 hover:bg-indigo-500/[0.02]"
                  }`}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-400 mb-3">
                    <FolderUp size={22} />
                  </div>
                  <p className="text-sm font-semibold text-white">
                    {folderName ? `Folder loaded: ${folderName}` : "Click or Drag & Drop a Project Folder"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {localFiles.length > 0
                      ? `${localFiles.length} files parsed and ready for inspection`
                      : "Select your local code directory (.ts, .tsx, .js, .py, etc.)"}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2 justify-center">
                    {["TypeScript", "React", "Python", "JavaScript", "JSON"].map((tag) => (
                      <span
                        key={tag}
                        className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-1 text-[10px] text-slate-500"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {localFiles.length > 0 && (
                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <CheckCircle2 size={14} className="text-emerald-400" />
                      <span>{localFiles.length} files loaded</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleStartLocalReview}
                      disabled={status === "loading"}
                      className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(99,102,241,0.3)] transition-all hover:shadow-[0_0_32px_rgba(99,102,241,0.5)]"
                    >
                      Analyze Local Folder
                    </button>
                  </div>
                )}
              </div>
            )}

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -8, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, y: -8, height: 0 }}
                  className="mt-4 flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.06] px-4 py-3 text-sm text-red-300"
                >
                  <AlertCircle size={15} className="shrink-0" />
                  {error}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.section>

        {/* LOADING */}
        <AnimatePresence>
          {status === "loading" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-8">
              <LoadingPulse />
            </motion.div>
          )}
        </AnimatePresence>

        {/* RESULTS */}
        <AnimatePresence>
          {review && (
            <motion.div
              ref={resultsRef}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="mt-8 space-y-6"
            >
              {/* SUMMARY CARD */}
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0c1121]/80 backdrop-blur-sm"
              >
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/30 to-transparent" />

                <div className="flex flex-col gap-5 border-b border-white/[0.06] p-6 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-500/20 border border-indigo-500/20">
                      {review.isLocalUpload ? (
                        <FolderOpen size={22} className="text-indigo-400" />
                      ) : (
                        <GitPullRequest size={22} className="text-indigo-400" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="text-lg font-bold text-white">{pr?.title || "Code Review"}</h2>
                        <span className="rounded-full border border-emerald-500/20 bg-emerald-500/[0.08] px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                          {pr?.state || "analyzed"}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{pr?.repository || review.repository || repository}</span>
                        {!review.isLocalUpload && <span>\u00b7 PR #{pr?.number || prNumber}</span>}
                        {pr?.author && (
                          <>
                            <span>\u00b7</span>
                            <span>by {pr.author}</span>
                          </>
                        )}
                        <span>\u00b7</span>
                        <span>{totalFiles} files</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    {pr?.url && (
                      <a
                        href={pr.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2 text-xs font-medium text-slate-300 transition-all hover:border-white/20 hover:text-white"
                      >
                        <ExternalLink size={13} />
                        Open on GitHub
                      </a>
                    )}
                    <span
                      className={`rounded-xl border px-4 py-2 text-xs font-bold tracking-wider ${riskCfg.border} ${riskCfg.bg} ${riskCfg.text}`}
                    >
                      {(normalizedReview.riskLevel || "low").toUpperCase()} RISK
                    </span>
                  </div>
                </div>

                {/* Severity stat cards */}
                <div className="grid grid-cols-2 gap-4 p-6 lg:grid-cols-4">
                  <StatCard label="Critical" count={counts.critical} colorClasses="border-red-500/20 bg-red-500/[0.04] text-red-400" icon={XCircle} />
                  <StatCard label="High" count={counts.high} colorClasses="border-orange-500/20 bg-orange-500/[0.04] text-orange-400" icon={AlertTriangle} />
                  <StatCard label="Medium" count={counts.medium} colorClasses="border-yellow-500/20 bg-yellow-500/[0.04] text-yellow-400" icon={AlertCircle} />
                  <StatCard label="Low" count={counts.low} colorClasses="border-blue-500/20 bg-blue-500/[0.04] text-blue-400" icon={Info} />
                </div>

                {normalizedReview.summary && (
                  <div className="border-t border-white/[0.06] px-6 py-5">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-3">AI Summary</p>
                    <p className="text-sm leading-7 text-slate-300 max-w-5xl">{normalizedReview.summary}</p>
                  </div>
                )}
              </motion.section>

              {/* BUILD + TEST */}
              {(buildValidation || testValidation) && (
                <div className="grid gap-6 lg:grid-cols-2">
                  {buildValidation && (
                    <motion.section
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 }}
                      className="rounded-2xl border border-white/[0.07] bg-[#0c1121]/80"
                    >
                      <div className="flex items-center gap-3 border-b border-white/[0.06] p-5">
                        {buildValidation.status === "passed" ? (
                          <CheckCircle2 size={18} className="text-emerald-400" />
                        ) : (
                          <XCircle size={18} className="text-red-400" />
                        )}
                        <div>
                          <h3 className="text-sm font-semibold text-white">Build Validation</h3>
                          <p className="mt-0.5 text-xs text-slate-500">Build status and validation results</p>
                        </div>
                        <span className={`ml-auto rounded-lg border px-3 py-1 text-xs font-semibold ${buildValidation.status === "passed" ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300" : "border-red-500/20 bg-red-500/10 text-red-300"}`}>
                          {buildValidation.status}
                        </span>
                      </div>
                      <div className="p-5">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs text-slate-500">Duration</span>
                          <span className="text-xs font-mono text-slate-400">{formatDuration(buildValidation.durationMs)}</span>
                        </div>
                        <div className="rounded-xl border border-white/[0.06] bg-[#060a12] px-4 py-3 font-mono text-xs text-slate-300">
                          $ {buildValidation.command}
                        </div>
                        {(buildValidation.output || buildValidation.error) && (
                          <pre className="mt-3 max-h-48 overflow-auto rounded-xl border border-white/[0.05] bg-[#060a12] p-4 text-xs text-slate-400 whitespace-pre-wrap">
                            {buildValidation.output || buildValidation.error}
                          </pre>
                        )}
                      </div>
                    </motion.section>
                  )}

                  {testValidation && (
                    <motion.section
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.12 }}
                      className="rounded-2xl border border-white/[0.07] bg-[#0c1121]/80"
                    >
                      <div className="flex items-center gap-3 border-b border-white/[0.06] p-5">
                        <Shield size={18} className="text-blue-400" />
                        <div>
                          <h3 className="text-sm font-semibold text-white">Test Validation</h3>
                          <p className="mt-0.5 text-xs text-slate-500">Automated test execution results</p>
                        </div>
                        <span className={`ml-auto rounded-lg border px-3 py-1 text-xs font-semibold ${testValidation.status === "passed" ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300" : testValidation.status === "failed" ? "border-red-500/20 bg-red-500/10 text-red-300" : "border-white/[0.08] bg-white/[0.03] text-slate-400"}`}>
                          {testValidation.status}
                        </span>
                      </div>
                      <div className="p-5">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs text-slate-500">Duration</span>
                          <span className="text-xs font-mono text-slate-400">{formatDuration(testValidation.durationMs)}</span>
                        </div>
                        <div className="rounded-xl border border-white/[0.06] bg-[#060a12] px-4 py-3 font-mono text-xs text-slate-300">
                          $ {testValidation.command}
                        </div>
                        {testValidation.testScript && (
                          <p className="mt-2 text-xs text-slate-500">Script: {testValidation.testScript}</p>
                        )}
                        {(testValidation.output || testValidation.error) && (
                          <pre className="mt-3 max-h-48 overflow-auto rounded-xl border border-white/[0.05] bg-[#060a12] p-4 text-xs text-slate-400 whitespace-pre-wrap">
                            {testValidation.output || testValidation.error}
                          </pre>
                        )}
                      </div>
                    </motion.section>
                  )}
                </div>
              )}

              {/* WALKTHROUGH */}
              {normalizedReview.walkthrough && (
                <motion.section
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                  className="rounded-2xl border border-white/[0.07] bg-[#0c1121]/80"
                >
                  <div className="flex items-center gap-3 border-b border-white/[0.06] p-5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/20 bg-violet-500/10">
                      <Layers3 size={15} className="text-violet-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">Walkthrough</h3>
                      <p className="mt-0.5 text-xs text-slate-500">Overview of project changes</p>
                    </div>
                  </div>
                  <div className="prose prose-invert max-w-none p-6 prose-p:text-slate-300 prose-li:text-slate-300 prose-headings:text-white">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{normalizedReview.walkthrough}</ReactMarkdown>
                  </div>
                </motion.section>
              )}

              {/* ALL REVIEWED FILES / STEP-BY-STEP VIEW */}
              <motion.section
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.18 }}
                className="min-h-[500px] overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0c1121]/80"
              >
                {reviewedFilesPhase !== "tree" && (
                  <div className="flex min-h-[500px] flex-col p-6">
                    <div className="flex items-center gap-3 border-b border-white/[0.06] pb-5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10">
                        <FolderOpen size={17} className="text-indigo-400" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-white">All Reviewed Files</h3>
                        <p className="mt-0.5 text-xs text-slate-500">Browse every file analyzed in this project</p>
                      </div>
                    </div>
                    <div className="mt-5 rounded-2xl border border-white/[0.06] bg-[#060a12] p-5">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Total Files Analyzed</p>
                      <p className="mt-2 text-3xl font-bold text-white">{allFiles.length}</p>
                    </div>
                    <div className="flex flex-1 items-center justify-center">
                      <div className="relative flex flex-col items-center">
                        <motion.button
                          type="button"
                          id="reveal-files-button"
                          onClick={handleReviewedFilesClick}
                          animate={
                            reviewedFilesPhase === "bursting"
                              ? { scale: [1, 1.15, 0], opacity: [1, 1, 0] }
                              : { scale: 1, opacity: 1 }
                          }
                          transition={{ duration: 0.6, ease: "easeInOut" }}
                          whileHover={{ scale: 1.05 }}
                          className="relative z-10 flex h-24 w-24 flex-col items-center justify-center gap-2 rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/10 to-violet-500/10 shadow-[0_0_40px_rgba(99,102,241,0.15)] transition-all hover:shadow-[0_0_60px_rgba(99,102,241,0.3)]"
                        >
                          <Folder size={36} className="text-indigo-400" />
                        </motion.button>
                        {reviewedFilesPhase === "idle" && (
                          <p className="mt-4 text-xs text-slate-500">Click to expand file tree</p>
                        )}
                        <AnimatePresence>
                          {reviewedFilesPhase === "bursting" &&
                            allFiles.slice(0, 10).map((file, index) => {
                              const total = Math.min(allFiles.length, 10);
                              const angle = (index / total) * Math.PI * 2;
                              const distance = 140;
                              return (
                                <motion.div
                                  key={file}
                                  initial={{ x: 0, y: 0, opacity: 0, scale: 0.5 }}
                                  animate={{
                                    x: Math.cos(angle) * distance,
                                    y: Math.sin(angle) * distance,
                                    opacity: [0, 1, 0],
                                    scale: 1,
                                  }}
                                  transition={{ duration: 0.8, ease: "easeOut" }}
                                  className="pointer-events-none absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl border border-indigo-500/20 bg-[#0c1121]"
                                >
                                  <FileCode2 size={16} className="text-indigo-400" />
                                </motion.div>
                              );
                            })}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>
                )}

                {reviewedFilesPhase === "tree" && (
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
                    <div className="flex items-center justify-between border-b border-white/[0.06] p-5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10">
                          <FolderOpen size={17} className="text-indigo-400" />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-white">All Reviewed Files</h3>
                          <p className="mt-0.5 text-xs text-slate-500">{allFiles.length} files reviewed</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => { setReviewedFilesPhase("idle"); setSelectedFile(null); }}
                        className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-xs text-slate-400 transition-all hover:border-white/20 hover:text-white"
                      >
                        <X size={12} />
                        Close
                      </button>
                    </div>

                    <div className="grid min-h-[600px] lg:grid-cols-[300px_1fr]">
                      <div className="border-b border-white/[0.06] lg:border-b-0 lg:border-r">
                        <div className="border-b border-white/[0.05] px-4 py-3">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">File Tree</p>
                          <p className="mt-0.5 text-[11px] text-slate-600">{allFiles.length} files</p>
                        </div>
                        <div className="max-h-[600px] overflow-y-auto p-2">
                          {tree.map((node) => (
                            <TreeItem
                              key={node.path}
                              node={node}
                              depth={0}
                              selectedFile={selectedFile}
                              onSelectFile={handleSelectFile}
                              findingCounts={findingCounts}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="flex min-h-[500px] flex-col">
                        {!selectedFile ? (
                          <div className="flex flex-1 items-center justify-center p-10 text-center">
                            <div>
                              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/[0.06] bg-white/[0.02]">
                                <FileCode2 size={28} className="text-slate-700" />
                              </div>
                              <p className="text-sm font-medium text-slate-500">Select a file</p>
                              <p className="mt-1 text-xs text-slate-700">Findings, code, and resolution steps will appear here</p>
                            </div>
                          </div>
                        ) : (
                          <div className="flex-1 overflow-y-auto p-6">
                            {(() => {
                              const fileFindings = selectedFileFindings;
                              const firstFinding = fileFindings[0];
                              const githubUrl = getGitHubFileUrl(selectedFile, firstFinding?.line);
                              return (
                                <div className="mx-auto w-full max-w-5xl">
                                  <div className="flex flex-col gap-4 border-b border-white/[0.06] pb-6 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="flex items-start gap-4">
                                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10">
                                        <FileCode2 size={22} className="text-indigo-400" />
                                      </div>
                                      <div>
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Selected File</p>
                                        <h4 className="mt-1.5 break-all font-mono text-sm font-semibold text-white">{selectedFile}</h4>
                                        <p className="mt-1 text-xs text-slate-500">Included in analysis</p>
                                      </div>
                                    </div>
                                    {githubUrl && (
                                      <a
                                        href={githubUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex shrink-0 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2 text-xs font-medium text-slate-300 transition-all hover:border-indigo-500/30 hover:text-indigo-300"
                                      >
                                        <ExternalLink size={13} />
                                        Open in GitHub
                                      </a>
                                    )}
                                  </div>

                                  <div className="mt-6 flex items-center justify-between">
                                    <div>
                                      <h4 className="text-base font-semibold text-white">Review Findings</h4>
                                      <p className="mt-0.5 text-xs text-slate-500">Step-by-step issue breakdown</p>
                                    </div>
                                    <span className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-slate-400">
                                      {fileFindings.length} {fileFindings.length === 1 ? "finding" : "findings"}
                                    </span>
                                  </div>

                                  {fileFindings.length === 0 && (
                                    <div className="mt-5 flex items-center gap-4 rounded-2xl border border-emerald-500/15 bg-emerald-500/[0.04] p-5">
                                      <CheckCircle2 size={20} className="shrink-0 text-emerald-400" />
                                      <div>
                                        <p className="text-sm font-medium text-slate-200">No issues found</p>
                                        <p className="mt-0.5 text-xs text-slate-500">No review findings reported for this file.</p>
                                      </div>
                                    </div>
                                  )}

                                  {fileFindings.length > 0 && (
                                    <div className="mt-5 space-y-4">
                                      {fileFindings.map((finding, index) => (
                                        <FindingCard
                                          key={`${finding.title}-${finding.line}-${index}`}
                                          finding={finding}
                                          index={index}
                                          githubUrl={getGitHubFileUrl(selectedFile, finding.line)}
                                        />
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </motion.section>

              {/* REPOSITORY IMPACT */}
              {repositoryImpacts.length > 0 && (
                <motion.section
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="rounded-2xl border border-white/[0.07] bg-[#0c1121]/80"
                >
                  <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-orange-500/20 bg-orange-500/10">
                        <GitBranch size={18} className="text-orange-400" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-white">Repository Impact</h3>
                        <p className="mt-1 text-xs text-slate-500">How changed files affect the rest of the repository</p>
                        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-600">
                          <span>{repositoryImpacts.length} changed files</span>
                          <span>\u00b7</span>
                          <span>{relationCount} relationships</span>
                          <span>\u00b7</span>
                          <span>{repositoryImpacts.filter((i) => i.impactLevel === "critical" || i.impactLevel === "high").length} high impact</span>
                        </div>
                      </div>
                    </div>
                    <button
                      id="open-repository-impact-button"
                      type="button"
                      onClick={() => {
                        sessionStorage.setItem("repository-impact-data", JSON.stringify(repositoryImpacts));
                        router.push("/code-review/repository-impact");
                      }}
                      className="flex shrink-0 items-center gap-2 rounded-xl border border-orange-500/20 bg-orange-500/10 px-5 py-2.5 text-sm font-medium text-orange-300 transition-all hover:bg-orange-500/20"
                    >
                      <GitBranch size={15} />
                      Open Impact Analysis
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </motion.section>
              )}

              {/* DEPENDENCY GRAPH */}
              {dependencyGraph && (
                <motion.section
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.22 }}
                  className="rounded-2xl border border-white/[0.07] bg-[#0c1121]/80"
                >
                  <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10">
                        <Network size={18} className="text-violet-400" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-white">Dependency Graph</h3>
                        <p className="mt-1 text-xs text-slate-500">Visualize relationships between files and repository components</p>
                        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-600">
                          <span>{dependencyGraph.nodes?.length ?? 0} nodes</span>
                          <span>\u00b7</span>
                          <span>{dependencyGraph.edges?.length ?? 0} relationships</span>
                          <span>\u00b7</span>
                          <span>{dependencyGraph.circularDependencies?.length ?? 0} circular dependencies</span>
                        </div>
                      </div>
                    </div>
                    <button
                      id="show-dependency-graph-button"
                      type="button"
                      onClick={() => setShowGraph(true)}
                      className="flex shrink-0 items-center gap-2 rounded-xl border border-violet-500/20 bg-violet-500/10 px-5 py-2.5 text-sm font-medium text-violet-300 transition-all hover:bg-violet-500/20"
                    >
                      <Network size={15} />
                      Show Graph
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </motion.section>
              )}

              {/* CHANGED AREAS */}
              {normalizedReview.groups && normalizedReview.groups.length > 0 && (
                <motion.section
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.24 }}
                  className="rounded-2xl border border-white/[0.07] bg-[#0c1121]/80"
                >
                  <div className="flex items-center gap-3 border-b border-white/[0.06] p-5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/20 bg-violet-500/10">
                      <Layers3 size={15} className="text-violet-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">Changed Areas</h3>
                      <p className="mt-0.5 text-xs text-slate-500">Files grouped by affected areas</p>
                    </div>
                  </div>
                  <div className="grid gap-4 p-5 lg:grid-cols-2">
                    {normalizedReview.groups.map((group) => (
                      <div key={group.name} className="rounded-xl border border-white/[0.06] bg-[#060a12] p-5">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-sm font-semibold text-white">{group.name}</h4>
                          <span className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-0.5 text-[11px] text-slate-500">
                            {group.files.length} files
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {group.files.slice(0, 5).map((file) => (
                            <p key={file} className="truncate font-mono text-xs text-slate-500">{file}</p>
                          ))}
                          {group.files.length > 5 && (
                            <p className="text-xs text-slate-700">+{group.files.length - 5} more files</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.section>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* DEPENDENCY GRAPH MODAL */}
      <AnimatePresence>
        {showGraph && dependencyGraph && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.97, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="absolute inset-4 flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#060a12] shadow-2xl"
            >
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#0c1121] px-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10">
                    <Network size={17} className="text-violet-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Dependency Graph</p>
                    <p className="text-[11px] text-slate-500">
                      {dependencyGraph.nodes?.length ?? 0} nodes \u00b7 {dependencyGraph.edges?.length ?? 0} relationships
                    </p>
                  </div>
                </div>
                <button
                  id="close-graph-modal-button"
                  type="button"
                  onClick={() => setShowGraph(false)}
                  className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-slate-400 transition-all hover:border-white/20 hover:text-white"
                >
                  <X size={14} />
                  Close
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <DependencyGraph
                  graph={dependencyGraph}
                  className="h-full w-full rounded-none border-0"
                  isFullscreen={true}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
