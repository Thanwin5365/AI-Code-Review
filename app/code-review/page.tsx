"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";

// ─── Icons ─────────────────────────────────────────────────────────
// Using only essential icons, carefully chosen
import {
  ArrowLeft,
  GitPullRequest,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileCode,
  GitBranch,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Clock,
  ChevronDown,
  ChevronRight,
  Check,
  Copy,
  ExternalLink,
  ThumbsUp,
  Shield,
  Zap,
  Eye,
  BookOpen,
  Layers,
  Terminal,
  Code2,
} from "lucide-react";

// ─── Types ──────────────────────────────────────────────────────────

type ReviewStatus =
  | "idle"
  | "starting"
  | "fetching"
  | "context"
  | "analyzing"
  | "verifying"
  | "completed"
  | "failed";

type Finding = {
  id?: string;
  title: string;
  description?: string;
  problem?: string;
  why_it_matters?: string;
  severity?: "critical" | "high" | "medium" | "low";
  category?: string;
  file?: string;
  line?: number;
  impact?: string;
  suggestion?: string;
  suggested_fix?: string;
  code?: string;
};

type ReviewResult = {
  summary?: string;
  walkthrough?: string;
  positivePoints?: string[];
  findings?: Finding[];
  pr?: {
  number?: number;
  title?: string;
  repository?: string;
  changedFiles?: number;
  headSha?: string;
};
  groups?: {
    name: string;
    files: string[];
  }[];
};

// ─── Helpers ───────────────────────────────────────────────────────

function getSeverityColor(severity?: string) {
  const s = (severity || "medium").toLowerCase();
  if (s === "critical" || s === "high") return "danger";
  if (s === "low") return "info";
  return "warning";
}

function severityBadge(severity?: string) {
  const color = getSeverityColor(severity);
  const map = {
    danger: "bg-rose-500/10 text-rose-400 border-rose-500/20",
    warning: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    info: "bg-sky-500/10 text-sky-400 border-sky-500/20",
  };
  return map[color as keyof typeof map] || map.warning;
}

function normalizeReview(data: any): ReviewResult {
  const result = data?.review || data?.result || data || {};

  return {
    summary: result.summary || "",
    walkthrough: result.walkthrough || result.summary || "",
    positivePoints: result.positivePoints || result.positives || [],
    findings: result.findings || result.issues || [],

    pr: data?.pr || result.pr || {
      number: result.prNumber,
      title: result.title,
      repository: result.repository,
      changedFiles: result.changedFiles || result.filesChanged,
      url: result.url,
      headSha: result.headSha,
    },

    groups: result.groups || [],
  };
}
function getGitHubFileUrl(
  repository: string | undefined,
  sha: string | undefined,
  file: string | undefined,
  line?: number,
) {
  if (!repository || !sha || !file) {
    return "#";
  }

  const encodedFile = file.split("/").map(encodeURIComponent).join("/");

  const lineNumber = line && line > 0 ? `#L${line}` : "";

  return `https://github.com/${repository}/blob/${sha}/${encodedFile}${lineNumber}`;
}

// ─── Workflow Data ────────────────────────────────────────────────

const STEPS = [
  { key: "fetching", label: "Receiving PR", desc: "Pull request received" },
  { key: "context", label: "Gathering context", desc: "Fetching repo changes" },
  { key: "analyzing", label: "AI analysis", desc: "Scanning code" },
  { key: "verifying", label: "Verification", desc: "Checking findings" },
  { key: "completed", label: "Done", desc: "Review complete" },
];

const STEP_ORDER = [
  "fetching",
  "context",
  "analyzing",
  "verifying",
  "completed",
] as const;

function getStepState(stepKey: string, status: ReviewStatus) {
  if (status === "failed") {
    return stepKey === "fetching" ? "failed" : "waiting";
  }
  if (status === "completed") return "done";
  const idx = STEP_ORDER.indexOf(stepKey as any);
  const cur = STEP_ORDER.indexOf(status as any);
  if (idx < cur) return "done";
  if (idx === cur) return "active";
  return "waiting";
}

// ─── Component ─────────────────────────────────────────────────────

export default function CodeReviewPage() {
  // ── State ──
  const [repo, setRepo] = useState("Thanwin5365/React-project");
  const [prNum, setPrNum] = useState("1");
  const [status, setStatus] = useState<ReviewStatus>("idle");
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [review, setReview] = useState<ReviewResult | null>(null);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [showWalkthrough, setShowWalkthrough] = useState(true);
  const [showGroups, setShowGroups] = useState(true);
  const [copied, setCopied] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const resultsRef = useRef<HTMLDivElement>(null);

  // ── Scroll to results ──
  useEffect(() => {
    if (status === "completed" && review) {
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 400);
    }
  }, [status, review]);

  // ── Start review ──
  async function handleStartReview() {
    if (!repo.trim()) {
      setError("Repository name is required");
      return;
    }
    if (!prNum.trim()) {
      setError("PR number is required");
      return;
    }

    setError("");
    setStatusMsg("");
    setReview(null);
    setExpandedIdx(null);
    setIsStarting(true);

    try {
      setStatus("fetching");
      setStatusMsg("Connecting to GitHub...");

      const res = await fetch("/api/code-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repository: repo.trim(),
          prNumber: Number(prNum),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data?.error || data?.message || `Request failed (${res.status})`,
        );
      }

      setStatus("context");
      setStatusMsg("Building context...");
      await sleep(400);

      setStatus("analyzing");
      setStatusMsg("AI is reviewing code...");
      await sleep(500);

      setStatus("verifying");
      setStatusMsg("Verifying results...");
      await sleep(400);

      const normalized = normalizeReview(data);
      setReview(normalized);
      setStatus("completed");
      setStatusMsg("Review complete!");
    } catch (err) {
      console.error(err);
      setStatus("failed");
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setIsStarting(false);
    }
  }

  function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // ── Reset ──
  function handleReset() {
    setReview(null);
    setError("");
    setStatusMsg("");
    setStatus("idle");
    setExpandedIdx(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ── Copy ──
  function handleCopy(text: string) {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // ── Computed ──
  const findings = review?.findings || [];
  const positives = review?.positivePoints || [];

  const counts = {
    critical: findings.filter((f) => f.severity?.toLowerCase() === "critical")
      .length,

    high: findings.filter((f) => f.severity?.toLowerCase() === "high").length,

    medium: findings.filter((f) => f.severity?.toLowerCase() === "medium")
      .length,

    low: findings.filter((f) => f.severity?.toLowerCase() === "low").length,

    total: findings.length,
  };

  const changedFiles = review?.pr?.changedFiles || 0;
  const hasGroups = (review?.groups?.length || 0) > 0;

  // ─── Render ──────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#080D1A] text-gray-100 font-sans antialiased">
      {/* ── Background ── */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmZmZmYiIGZpbGwtb3BhY2l0eT0iMC4wMyI+PHBhdGggZD0iTTM2IDM0djItSDI0di0yaDEyek0zNiAyNHYySDI0di0yaDEyeiIvPjwvZz48L2c+PC9zdmc+')] bg-[length:60px_60px]" />
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] rounded-full bg-amber-500/5 blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full bg-indigo-500/5 blur-[100px]" />
      </div>

      {/* ── Header ── */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-[#0B1120]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 text-amber-400 hover:text-amber-300 transition-colors text-sm font-medium"
            >
              <ArrowLeft size={17} />
              <span>Back</span>
            </Link>
            <div className="w-px h-6 bg-white/10" />
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/20">
                <GitPullRequest size={16} className="text-white" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-white">Code Review</h1>
                <p className="text-[10px] text-gray-500">PR analysis</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Ready
            </span>
            {review && (
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/5 text-xs text-gray-400 hover:text-white hover:bg-white/10 transition-all"
              >
                <RefreshCw size={13} />
                New
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="max-w-6xl mx-auto px-5 py-8">
        {/* ── Review Form ── */}
        {!review && (
          <section className="relative rounded-2xl border border-white/5 bg-white/[0.02] p-6 shadow-xl shadow-black/20">
            <div className="flex items-start gap-4 mb-5">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 shadow-lg shadow-amber-500/20">
                <Sparkles size={18} className="text-white" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Run a PR Review
                </h2>
                <p className="text-sm text-gray-500">
                  Connect a GitHub pull request for AI analysis
                </p>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-[1fr_140px_auto]">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Repository
                </label>
                <div className="relative">
                  <GitBranch
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600"
                  />
                  <input
                    value={repo}
                    onChange={(e) => setRepo(e.target.value)}
                    placeholder="owner/repo"
                    className="w-full rounded-lg border border-white/10 bg-[#0F172A] pl-9 pr-3 py-2.5 text-sm text-white outline-none focus:border-amber-500/40 transition-all placeholder:text-gray-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  PR #
                </label>
                <input
                  value={prNum}
                  onChange={(e) => setPrNum(e.target.value)}
                  type="number"
                  min="1"
                  placeholder="1"
                  className="w-full rounded-lg border border-white/10 bg-[#0F172A] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500/40 transition-all placeholder:text-gray-600"
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={handleStartReview}
                  disabled={
                    isStarting || (status !== "idle" && status !== "failed")
                  }
                  className="w-full md:w-auto px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white font-medium text-sm transition-all hover:shadow-lg hover:shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isStarting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Reviewing
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} />
                      Start
                    </>
                  )}
                </button>
              </div>
            </div>

            {statusMsg && !error && (
              <div className="mt-4 flex items-center gap-2.5 px-4 py-3 rounded-lg border border-amber-500/10 bg-amber-500/5 text-sm text-amber-300">
                <Loader2 size={15} className="animate-spin" />
                {statusMsg}
              </div>
            )}

            {error && (
              <div className="mt-4 flex items-start gap-3 px-4 py-3 rounded-lg border border-rose-500/10 bg-rose-500/5 text-sm">
                <XCircle
                  size={18}
                  className="text-rose-400 flex-shrink-0 mt-0.5"
                />
                <div>
                  <p className="font-medium text-rose-300">Failed</p>
                  <p className="text-rose-300/70 text-xs mt-0.5">{error}</p>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ── Workflow ── */}
        {(status !== "idle" || review) && (
          <section className="mt-8 rounded-2xl border border-white/5 bg-white/[0.02] p-6 shadow-xl shadow-black/20">
            <div className="flex items-center gap-3 mb-5">
              <Clock size={17} className="text-amber-400" />
              <div>
                <h3 className="text-sm font-semibold text-white">Workflow</h3>
                <p className="text-xs text-gray-500">Real-time progress</p>
              </div>
            </div>

            <div className="relative pl-12 space-y-3">
              {STEPS.map((step) => {
                const state = getStepState(step.key, status);
                const isActive = state === "active";
                const isDone = state === "done";
                const isFailed = state === "failed";
                const isWaiting = state === "waiting";

                return (
                  <div key={step.key} className="relative">
                    {/* Line connector */}
                    <div
                      className={`absolute left-[-32px] top-5 w-px h-[calc(100%+12px)] ${isDone ? "bg-emerald-500/30" : isActive ? "bg-amber-500/30" : "bg-white/5"}`}
                    />

                    {/* Dot */}
                    <div
                      className={`absolute left-[-40px] top-0.5 w-7 h-7 rounded-full flex items-center justify-center border-2 transition-all ${
                        isDone
                          ? "border-emerald-500/50 bg-emerald-500/10"
                          : isActive
                            ? "border-amber-500/50 bg-amber-500/10 shadow-[0_0_20px_rgba(245,158,11,0.15)]"
                            : isFailed
                              ? "border-rose-500/50 bg-rose-500/10"
                              : "border-white/10 bg-white/5"
                      }`}
                    >
                      {isActive && (
                        <Loader2
                          size={14}
                          className="text-amber-400 animate-spin"
                        />
                      )}
                      {isDone && (
                        <Check size={14} className="text-emerald-400" />
                      )}
                      {isFailed && (
                        <XCircle size={14} className="text-rose-400" />
                      )}
                      {isWaiting && (
                        <div className="w-1.5 h-1.5 rounded-full bg-white/20" />
                      )}
                    </div>

                    <div
                      className={`py-1.5 px-4 rounded-lg border transition-all ${
                        isDone
                          ? "border-emerald-500/10 bg-emerald-500/5"
                          : isActive
                            ? "border-amber-500/20 bg-amber-500/5"
                            : isFailed
                              ? "border-rose-500/10 bg-rose-500/5"
                              : "border-white/5 bg-white/[0.02]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p
                            className={`text-sm font-medium ${isWaiting ? "text-gray-600" : "text-white"}`}
                          >
                            {step.label}
                          </p>
                          <p
                            className={`text-xs ${isWaiting ? "text-gray-700" : "text-gray-500"}`}
                          >
                            {step.desc}
                          </p>
                        </div>
                        {isActive && (
                          <span className="text-[10px] font-medium text-amber-400 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                            running
                          </span>
                        )}
                        {isDone && (
                          <CheckCircle2
                            size={16}
                            className="text-emerald-400 flex-shrink-0"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ── Results ── */}
        {review && status === "completed" && (
          <div ref={resultsRef} className="mt-8 space-y-6">
            {/* ── Overview ── */}
            <section className="rounded-2xl border border-white/5 bg-white/[0.02] p-6 shadow-xl shadow-black/20">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/10">
                    <GitPullRequest size={22} className="text-amber-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap mb-1.5">
                      <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        PR #{review.pr?.number || prNum}
                      </span>
                      {changedFiles > 0 && (
                        <span className="text-xs text-gray-500 flex items-center gap-1">
                          <FileCode size={12} />
                          {changedFiles} files
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl font-bold text-white">
                      {review.pr?.title || "Code review"}
                    </h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {review.pr?.repository || repo}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <div className="px-3 py-2 rounded-lg bg-rose-500/5 border border-rose-500/10 text-center min-w-[56px]">
                    <p className="text-[9px] uppercase tracking-wider text-gray-500">
                      Critical
                    </p>
                    <p className="text-lg font-bold text-rose-400">
                      {counts.critical}
                    </p>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-orange-500/5 border border-orange-500/10 text-center min-w-[56px]">
                    <p className="text-[9px] uppercase tracking-wider text-gray-500">
                      High
                    </p>
                    <p className="text-lg font-bold text-orange-400">
                      {counts.high}
                    </p>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-amber-500/5 border border-amber-500/10 text-center min-w-[56px]">
                    <p className="text-[9px] uppercase tracking-wider text-gray-500">
                      Medium
                    </p>
                    <p className="text-lg font-bold text-amber-400">
                      {counts.medium}
                    </p>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-sky-500/5 border border-sky-500/10 text-center min-w-[56px]">
                    <p className="text-[9px] uppercase tracking-wider text-gray-500">
                      Low
                    </p>
                    <p className="text-lg font-bold text-sky-400">
                      {counts.low}
                    </p>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-emerald-500/5 border border-emerald-500/10 text-center min-w-[56px]">
                    <p className="text-[9px] uppercase tracking-wider text-gray-500">
                      Total
                    </p>
                    <p className="text-lg font-bold text-emerald-400">
                      {counts.total}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* ── Walkthrough ── */}
            <section className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden shadow-xl shadow-black/20">
              <button
                onClick={() => setShowWalkthrough(!showWalkthrough)}
                className="w-full flex items-center justify-between px-6 py-4 hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <BookOpen size={17} className="text-sky-400" />
                  <span className="text-sm font-medium text-white">
                    Walkthrough
                  </span>
                  <span className="text-xs text-gray-500 hidden sm:inline">
                    — what this PR does
                  </span>
                </div>
                {showWalkthrough ? (
                  <ChevronDown size={17} className="text-gray-500" />
                ) : (
                  <ChevronRight size={17} className="text-gray-500" />
                )}
              </button>
              {showWalkthrough && (
                <div className="border-t border-white/5 px-6 py-5">
                  <div className="rounded-lg border border-amber-500/10 bg-amber-500/5 p-5">
                    <p className="text-sm leading-7 text-gray-300">
                      {review.walkthrough ||
                        review.summary ||
                        "No walkthrough available."}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* ── Change Groups ── */}
            {hasGroups && (
              <section className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden shadow-xl shadow-black/20">
                <button
                  onClick={() => setShowGroups(!showGroups)}
                  className="w-full flex items-center justify-between px-6 py-4 hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Layers size={17} className="text-indigo-400" />
                    <span className="text-sm font-medium text-white">
                      Change groups
                    </span>
                    <span className="text-xs text-gray-500 hidden sm:inline">
                      — files grouped by area
                    </span>
                  </div>
                  {showGroups ? (
                    <ChevronDown size={17} className="text-gray-500" />
                  ) : (
                    <ChevronRight size={17} className="text-gray-500" />
                  )}
                </button>
                {showGroups && (
                  <div className="border-t border-white/5 px-6 py-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {review.groups?.map((group, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-white/5 bg-white/[0.02] p-4 hover:bg-white/5 transition-colors"
                        >
                          <div className="flex items-center gap-2 mb-2.5">
                            <Code2 size={14} className="text-amber-400" />
                            <span className="text-sm font-medium text-white">
                              {group.name}
                            </span>
                            <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-gray-500">
                              {group.files.length}
                            </span>
                          </div>
                          <div className="space-y-0.5 max-h-24 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/5">
                            {group.files.slice(0, 5).map((file) => (
                              <div
                                key={file}
                                className="font-mono text-[11px] text-gray-500 truncate"
                              >
                                {file}
                              </div>
                            ))}
                            {group.files.length > 5 && (
                              <div className="text-[10px] text-gray-600">
                                +{group.files.length - 5} more
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* ── Findings ── */}
            <section className="rounded-2xl border border-white/5 bg-white/[0.02] p-6 shadow-xl shadow-black/20">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <AlertTriangle size={18} className="text-amber-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Findings
                    </h3>
                    <p className="text-xs text-gray-500">Issues identified</p>
                  </div>
                </div>
                <span className="text-xs px-3 py-1 rounded-full bg-white/5 text-gray-400 border border-white/5">
                  {findings.length}
                </span>
              </div>

              {findings.length === 0 ? (
                <div className="rounded-xl border border-emerald-500/10 bg-emerald-500/5 py-10 text-center">
                  <CheckCircle2
                    size={32}
                    className="text-emerald-400 mx-auto mb-3"
                  />
                  <p className="font-medium text-emerald-300">All clear</p>
                  <p className="text-sm text-gray-500">No issues found</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {findings.map((finding, idx) => {
                    const severityColor = getSeverityColor(finding.severity);
                    const isOpen = expandedIdx === idx;
                    const badgeClass = severityBadge(finding.severity);
                    const file = finding.file || "unknown";
                    const line = finding.line || "";

                    return (
                      <div
                        key={finding.id || idx}
                        className={`rounded-xl border ${severityColor === "danger" ? "border-rose-500/10 bg-rose-500/5" : severityColor === "warning" ? "border-amber-500/10 bg-amber-500/5" : severityColor === "info" ? "border-sky-500/10 bg-sky-500/5" : "border-white/5 bg-white/[0.02]"} overflow-hidden transition-all`}
                      >
                        <button
                          onClick={() => setExpandedIdx(isOpen ? null : idx)}
                          className="w-full flex items-center gap-3.5 px-4 py-3.5 text-left hover:bg-white/5 transition-colors"
                        >
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center border flex-shrink-0 ${severityColor === "danger" ? "border-rose-500/20 text-rose-400" : severityColor === "warning" ? "border-amber-500/20 text-amber-400" : severityColor === "info" ? "border-sky-500/20 text-sky-400" : "border-white/10 text-gray-400"}`}
                          >
                            <AlertTriangle size={14} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-0.5">
                              <span
                                className={`text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full border ${badgeClass}`}
                              >
                                {finding.severity || "medium"}
                              </span>
                              <span className="text-[10px] text-gray-600">
                                {finding.category || "code"}
                              </span>
                            </div>
                            <p className="text-sm font-medium text-white truncate">
                              {finding.title}
                            </p>
                            <p className="text-[11px] font-mono text-gray-600 truncate">
                              {file}
                              {line ? `:${line}` : ""}
                            </p>
                          </div>
                          {isOpen ? (
                            <ChevronDown
                              size={16}
                              className="text-gray-500 flex-shrink-0"
                            />
                          ) : (
                            <ChevronRight
                              size={16}
                              className="text-gray-500 flex-shrink-0"
                            />
                          )}
                        </button>

                        {isOpen && (
                          <div className="border-t border-white/5 px-5 py-5 bg-black/20">
                            <div className="grid gap-5 md:grid-cols-2">
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                                  Problem
                                </p>
                                <p className="text-sm text-gray-300 leading-relaxed">
                                  {finding.problem ||
                                    finding.description ||
                                    "No description provided."}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                                  Location
                                </p>
                                <div className="rounded-lg border border-white/5 bg-[#0F172A] px-3.5 py-2.5">
                                  <p className="font-mono text-xs text-amber-300 truncate">
                                    {file}
                                  </p>
                                  {line && (
                                    <p className="text-[10px] text-gray-500 mt-0.5">
                                      Line {line}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>

                            {(finding.why_it_matters || finding.impact) && (
                              <div className="mt-4">
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                                  Why it matters
                                </p>

                                <p className="text-sm text-gray-300 leading-relaxed">
                                  {finding.why_it_matters || finding.impact}
                                </p>
                              </div>
                            )}

                            {(finding.suggestion || finding.suggested_fix) && (
                              <div className="mt-4">
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                                  Suggested fix
                                </p>

                                <div className="rounded-lg border border-amber-500/10 bg-amber-500/5 p-4">
                                  <p className="text-sm text-gray-300 leading-relaxed">
                                    {finding.suggestion ||
                                      finding.suggested_fix}
                                  </p>
                                </div>
                              </div>
                            )}

                            {finding.code && (
                              <div className="mt-4">
                                <div className="flex items-center gap-2 mb-1.5">
                                  <Terminal
                                    size={13}
                                    className="text-gray-600"
                                  />
                                  <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-600">
                                    Code snippet
                                  </span>
                                </div>
                                <pre className="overflow-x-auto rounded-lg border border-white/5 bg-[#050B16] p-4 text-xs leading-6 text-gray-300">
                                  <code>{finding.code}</code>
                                </pre>
                              </div>
                            )}

                            <div className="mt-4 flex flex-wrap gap-2">
                              <a
                                href={getGitHubFileUrl(
                                  review.pr?.repository || repo,
                                  review.pr?.headSha,
                                  file,
                                  finding.line,
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3.5 py-1.5 text-xs text-gray-400 hover:text-white hover:border-white/20 transition-colors"
                              >
                                <ExternalLink size={12} />
                                Open on GitHub
                              </a>

                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(
                                    finding.suggested_fix ||
                                      finding.suggestion ||
                                      finding.problem ||
                                      "",
                                  )
                                }
                                className="flex items-center gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3.5 py-1.5 text-xs text-amber-400 hover:bg-amber-500/10 transition-colors"
                              >
                                {copied ? (
                                  <>
                                    <Check size={12} />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy size={12} />
                                    Copy suggestion
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* ── Positive Points ── */}
            {positives.length > 0 && (
              <section className="rounded-2xl border border-emerald-500/10 bg-emerald-500/5 p-6 shadow-xl shadow-black/20">
                <div className="flex items-center gap-3 mb-4">
                  <ThumbsUp size={17} className="text-emerald-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-emerald-300">
                      What went well
                    </h3>
                    <p className="text-xs text-gray-500">
                      Positive aspects of this PR
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  {positives.map((point, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/10"
                    >
                      <Check
                        size={14}
                        className="text-emerald-400 flex-shrink-0 mt-0.5"
                      />
                      <span className="text-sm text-gray-300">{point}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ── Checks ── */}
            <section className="rounded-2xl border border-white/5 bg-white/[0.02] p-6 shadow-xl shadow-black/20">
              <div className="flex items-center gap-3 mb-4">
                <Shield size={17} className="text-emerald-400" />
                <div>
                  <h3 className="text-sm font-semibold text-white">Checks</h3>
                  <p className="text-xs text-gray-500">All steps completed</p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  "PR fetched",
                  "Files collected",
                  "Context built",
                  "AI analysis done",
                  "Findings verified",
                  "Review complete",
                ].map((label) => (
                  <div
                    key={label}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-emerald-500/10 bg-emerald-500/5"
                  >
                    <CheckCircle2 size={13} className="text-emerald-400" />
                    <span className="text-sm text-gray-300">{label}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* ── PR Chat ── */}
            <section className="rounded-2xl border border-white/5 bg-white/[0.02] p-6 shadow-xl shadow-black/20">
              <div className="flex items-center gap-3 mb-4">
                <MessageSquare size={17} className="text-amber-400" />
                <div>
                  <h3 className="text-sm font-semibold text-white">PR Chat</h3>
                  <p className="text-xs text-gray-500">Ask about this PR</p>
                </div>
                <span className="ml-auto text-[10px] px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  Soon
                </span>
              </div>
              <div className="flex gap-2.5">
                <input
                  disabled
                  placeholder="Chat coming soon..."
                  className="flex-1 rounded-lg border border-white/10 bg-[#0F172A] px-4 py-2.5 text-sm text-gray-500 outline-none cursor-not-allowed placeholder:text-gray-600"
                />
                <button
                  disabled
                  className="px-5 py-2.5 rounded-lg bg-white/5 text-gray-500 text-sm cursor-not-allowed border border-white/5"
                >
                  Ask
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
