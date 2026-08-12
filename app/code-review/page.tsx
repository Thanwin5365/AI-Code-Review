"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Code2,
  ExternalLink,
  FileCode2,
  GitBranch,
  GitPullRequest,
  Info,
  Layers3,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  XCircle,
} from "lucide-react";

type ReviewStatus =
  | "idle"
  | "fetching"
  | "context"
  | "analyzing"
  | "verifying"
  | "completed"
  | "failed";

type Severity = "critical" | "high" | "medium" | "low";

type Finding = {
  severity?: Severity;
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
};

type ChangeGroup = {
  name: string;
  files: string[];
};

type Review = {
  summary?: string;
  riskLevel?: Severity;
  walkthrough?: string;
  findings?: Finding[];
  positivePoints?: string[];
  groups?: ChangeGroup[];
};

type ReviewResponse = {
  success?: boolean;
  repository?: string;
  pr?: {
    number?: number;
    title?: string;
    author?: string;
    repository?: string;
    url?: string;
    state?: string;
    changedFiles?: number;
    headSha?: string;
  };
  review?: Review;
  error?: string;
};

const WORKFLOW = [
  {
    key: "fetching",
    title: "Fetching pull request",
    description: "Reading pull request details from GitHub.",
  },
  {
    key: "context",
    title: "Building review context",
    description: "Selecting the relevant changed files.",
  },
  {
    key: "analyzing",
    title: "Analyzing changes",
    description: "Reviewing the code with Gemini.",
  },
  {
    key: "verifying",
    title: "Verifying findings",
    description: "Checking findings against the changed code.",
  },
  {
    key: "completed",
    title: "Review complete",
    description: "The review is ready.",
  },
];

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeReview(data: ReviewResponse): Review {
  return data.review || {};
}

function severityRank(severity?: Severity) {
  switch (severity) {
    case "critical":
      return 4;
    case "high":
      return 3;
    case "medium":
      return 2;
    case "low":
      return 1;
    default:
      return 0;
  }
}

function severityLabel(severity?: Severity) {
  return severity ? severity.toUpperCase() : "MEDIUM";
}

function severityClasses(severity?: Severity) {
  switch (severity) {
    case "critical":
      return {
        text: "text-red-300",
        muted: "text-red-300/70",
        border: "border-red-500/20",
        bg: "bg-red-500/10",
        dot: "bg-red-400",
      };

    case "high":
      return {
        text: "text-orange-300",
        muted: "text-orange-300/70",
        border: "border-orange-500/20",
        bg: "bg-orange-500/10",
        dot: "bg-orange-400",
      };

    case "low":
      return {
        text: "text-blue-300",
        muted: "text-blue-300/70",
        border: "border-blue-500/20",
        bg: "bg-blue-500/10",
        dot: "bg-blue-400",
      };

    default:
      return {
        text: "text-amber-300",
        muted: "text-amber-300/70",
        border: "border-amber-500/20",
        bg: "bg-amber-500/10",
        dot: "bg-amber-400",
      };
  }
}

function riskClasses(risk?: Severity) {
  switch (risk) {
    case "critical":
      return "border-red-500/20 bg-red-500/10 text-red-300";

    case "high":
      return "border-orange-500/20 bg-orange-500/10 text-orange-300";

    case "low":
      return "border-blue-500/20 bg-blue-500/10 text-blue-300";

    default:
      return "border-amber-500/20 bg-amber-500/10 text-amber-300";
  }
}

function getFindingDescription(finding: Finding) {
  return (
    finding.problem ||
    finding.description ||
    "The reviewer identified a potential issue in this change."
  );
}

function getFindingImpact(finding: Finding) {
  return (
    finding.why_it_matters ||
    finding.impact ||
    "This could affect the reliability, security, or maintainability of the application."
  );
}

function getGitHubFileUrl(
  repository: string | undefined,
  sha: string | undefined,
  file: string | undefined,
  line?: number,
) {
  if (!repository || !file) {
    return "#";
  }

  const encodedFile = file
    .split("/")
    .map(encodeURIComponent)
    .join("/");

  const ref = sha || "main";

  const lineNumber =
    line && line > 0 ? `#L${line}` : "";

  return `https://github.com/${repository}/blob/${ref}/${encodedFile}${lineNumber}`;
}

function getStepState(
  stepKey: string,
  status: ReviewStatus,
): "waiting" | "active" | "done" | "failed" {
  if (status === "failed") {
    return "failed";
  }

  if (status === "completed") {
    return "done";
  }

  const currentIndex = WORKFLOW.findIndex((step) => step.key === status);

  const stepIndex = WORKFLOW.findIndex((step) => step.key === stepKey);

  if (stepIndex < currentIndex) {
    return "done";
  }

  if (stepIndex === currentIndex) {
    return "active";
  }

  return "waiting";
}

export default function CodeReviewPage() {
  const [repository, setRepository] = useState("Thanwin5365/React-project");

  const [prNumber, setPrNumber] = useState("1");

  const [status, setStatus] = useState<ReviewStatus>("idle");

  const [statusMessage, setStatusMessage] = useState("");

  const [error, setError] = useState("");

  const [review, setReview] = useState<ReviewResponse | null>(null);

  const [expandedFinding, setExpandedFinding] = useState<number | null>(null);

  const [findingFilter, setFindingFilter] = useState<"all" | Severity>("all");

  const [search, setSearch] = useState("");

  const resultsRef = useRef<HTMLDivElement>(null);

  async function handleStartReview() {
    if (!repository.trim()) {
      setError("Enter a GitHub repository.");
      return;
    }

    if (!prNumber.trim()) {
      setError("Enter a pull request number.");
      return;
    }

    setError("");
    setReview(null);
    setExpandedFinding(null);
    setFindingFilter("all");
    setSearch("");

    try {
      setStatus("fetching");
      setStatusMessage("Fetching pull request from GitHub...");

      const response = await fetch("/api/code-review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          repository: repository.trim(),
          prNumber: Number(prNumber),
        }),
      });

      const data = (await response.json()) as ReviewResponse;

      if (!response.ok) {
        throw new Error(
          data.error || `Code review failed (${response.status}).`,
        );
      }

      setStatus("context");
      setStatusMessage("Building the review context...");
      await sleep(350);

      setStatus("analyzing");
      setStatusMessage("Gemini is analyzing the changed code...");
      await sleep(350);

      setStatus("verifying");
      setStatusMessage("Verifying review findings...");
      await sleep(350);

      setReview(data);
      setStatus("completed");
      setStatusMessage("Review complete.");

      setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 250);
    } catch (err) {
      console.error(err);

      setStatus("failed");

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while reviewing the pull request.",
      );
    }
  }

  function resetReview() {
    setStatus("idle");
    setStatusMessage("");
    setError("");
    setReview(null);
    setExpandedFinding(null);
    setFindingFilter("all");
    setSearch("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  const normalizedReview = useMemo(
    () => normalizeReview(review || {}),
    [review],
  );

  const findings = normalizedReview.findings || [];

  const positives = normalizedReview.positivePoints || [];

  const filteredFindings = useMemo(() => {
    return findings
      .filter((finding) => {
        if (findingFilter === "all") {
          return true;
        }

        return finding.severity === findingFilter;
      })
      .filter((finding) => {
        if (!search.trim()) {
          return true;
        }

        const value = search.toLowerCase().trim();

        return (
          finding.title?.toLowerCase().includes(value) ||
          finding.file?.toLowerCase().includes(value) ||
          finding.category?.toLowerCase().includes(value)
        );
      })
      .sort((a, b) => severityRank(b.severity) - severityRank(a.severity));
  }, [findings, findingFilter, search]);

  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,

    high: findings.filter((f) => f.severity === "high").length,

    medium: findings.filter((f) => f.severity === "medium").length,

    low: findings.filter((f) => f.severity === "low").length,
  };

  const totalFindings = findings.length;

  const pr = review?.pr;

  return (
    <div className="min-h-screen bg-[#090d14] text-slate-200">
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#090d14]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
            >
              <ArrowLeft size={16} />
              Back
            </Link>

            <div className="h-5 w-px bg-white/10" />

            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-500">
                <GitPullRequest size={15} className="text-black" />
              </div>

              <div>
                <p className="text-sm font-semibold text-white">Code Review</p>
              </div>
            </div>
          </div>

          {review && (
            <button
              onClick={resetReview}
              className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/[0.07] hover:text-white"
            >
              <RefreshCw size={13} />
              New review
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8">
        {!review && (
          <div className="mx-auto max-w-3xl">
            <div className="mb-8">
              <div className="mb-3 flex items-center gap-2 text-xs font-medium text-amber-400">
                <Sparkles size={14} />
                AI-powered pull request review
              </div>

              <h1 className="text-3xl font-semibold tracking-tight text-white">
                Review a GitHub pull request
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                Connect a pull request and get a focused review of the actual
                changes, including bugs, security issues, reliability risks and
                maintainability concerns.
              </p>
            </div>

            <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
              <div className="border-b border-white/[0.07] px-5 py-4">
                <p className="text-sm font-medium text-white">Pull request</p>

                <p className="mt-1 text-xs text-slate-500">
                  Enter the repository and PR number you want to review.
                </p>
              </div>

              <div className="space-y-4 p-5">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-400">
                    Repository
                  </label>

                  <div className="relative">
                    <GitBranch
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
                    />

                    <input
                      value={repository}
                      onChange={(e) => setRepository(e.target.value)}
                      placeholder="owner/repository"
                      className="h-10 w-full rounded-md border border-white/10 bg-[#080c12] pl-9 pr-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-amber-500/50"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-400">
                    Pull request
                  </label>

                  <input
                    value={prNumber}
                    onChange={(e) => setPrNumber(e.target.value)}
                    type="number"
                    min="1"
                    className="h-10 w-full rounded-md border border-white/10 bg-[#080c12] px-3 text-sm text-white outline-none transition focus:border-amber-500/50"
                  />
                </div>

                <button
                  onClick={handleStartReview}
                  disabled={status !== "idle" && status !== "failed"}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-amber-500 px-4 text-sm font-semibold text-black transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {status !== "idle" && status !== "failed" ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      Reviewing...
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} />
                      Start review
                    </>
                  )}
                </button>

                {error && (
                  <div className="flex gap-3 rounded-md border border-red-500/20 bg-red-500/10 p-3">
                    <XCircle
                      size={17}
                      className="mt-0.5 shrink-0 text-red-400"
                    />

                    <div>
                      <p className="text-sm font-medium text-red-300">
                        Review failed
                      </p>

                      <p className="mt-1 text-xs leading-5 text-red-300/70">
                        {error}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {(status !== "idle" || review) && (
          <section className="mx-auto mt-8 max-w-3xl rounded-xl border border-white/[0.08] bg-[#0d121b]">
            <div className="border-b border-white/[0.07] px-5 py-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Review progress
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {statusMessage || "Processing pull request..."}
                  </p>
                </div>

                {status === "completed" && (
                  <CheckCircle2 size={18} className="text-emerald-400" />
                )}
              </div>
            </div>

            <div className="p-5">
              <div className="space-y-1">
                {WORKFLOW.map((step, index) => {
                  const state = getStepState(step.key, status);

                  return (
                    <div key={step.key} className="relative flex gap-4">
                      {index < WORKFLOW.length - 1 && (
                        <div
                          className={`absolute left-[11px] top-7 h-[calc(100%-8px)] w-px ${
                            state === "done"
                              ? "bg-emerald-500/30"
                              : "bg-white/[0.07]"
                          }`}
                        />
                      )}

                      <div
                        className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                          state === "done"
                            ? "border-emerald-500/30 bg-emerald-500/10"
                            : state === "active"
                              ? "border-amber-500/30 bg-amber-500/10"
                              : state === "failed"
                                ? "border-red-500/30 bg-red-500/10"
                                : "border-white/10 bg-white/[0.03]"
                        }`}
                      >
                        {state === "done" && (
                          <Check size={13} className="text-emerald-400" />
                        )}

                        {state === "active" && (
                          <Loader2
                            size={13}
                            className="animate-spin text-amber-400"
                          />
                        )}

                        {state === "failed" && (
                          <XCircle size={13} className="text-red-400" />
                        )}

                        {state === "waiting" && (
                          <CircleDot size={10} className="text-slate-700" />
                        )}
                      </div>

                      <div className="pb-4">
                        <p
                          className={`text-sm font-medium ${
                            state === "waiting"
                              ? "text-slate-600"
                              : "text-white"
                          }`}
                        >
                          {step.title}
                        </p>

                        <p className="mt-0.5 text-xs text-slate-500">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {review && status === "completed" && (
          <div ref={resultsRef} className="mt-8 space-y-5">
            <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
              <div className="flex flex-col gap-5 border-b border-white/[0.07] p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10">
                    <GitPullRequest size={19} className="text-emerald-400" />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-lg font-semibold text-white">
                        {pr?.title || "Pull request review"}
                      </h1>

                      <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                        {pr?.state || "open"}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span>
                        {pr?.repository || review.repository || repository}
                      </span>

                      <span>•</span>

                      <span>PR #{pr?.number || prNumber}</span>

                      {pr?.author && (
                        <>
                          <span>•</span>
                          <span>opened by {pr.author}</span>
                        </>
                      )}

                      {pr?.changedFiles && (
                        <>
                          <span>•</span>
                          <span>{pr.changedFiles} files changed</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {pr?.url && (
                    <a
                      href={pr.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
                    >
                      <ExternalLink size={13} />
                      Open GitHub
                    </a>
                  )}

                  <div
                    className={`rounded-md border px-3 py-2 text-xs font-semibold ${riskClasses(
                      normalizedReview.riskLevel,
                    )}`}
                  >
                    {(normalizedReview.riskLevel || "medium").toUpperCase()}{" "}
                    RISK
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 border-b border-white/[0.07] sm:grid-cols-4">
                <Stat
                  label="Critical"
                  value={counts.critical}
                  color="text-red-300"
                />

                <Stat
                  label="High"
                  value={counts.high}
                  color="text-orange-300"
                />

                <Stat
                  label="Medium"
                  value={counts.medium}
                  color="text-amber-300"
                />

                <Stat label="Low" value={counts.low} color="text-blue-300" />
              </div>

              <div className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Summary
                </p>

                <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-300">
                  {normalizedReview.summary ||
                    "The pull request was reviewed successfully."}
                </p>
              </div>
            </section>

            <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
              <div className="space-y-5">
                <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                  <div className="border-b border-white/[0.07] p-5">
                    <div className="flex items-center gap-2">
                      <Code2 size={16} className="text-sky-400" />

                      <h2 className="text-sm font-semibold text-white">
                        Walkthrough
                      </h2>
                    </div>

                    <p className="mt-1 text-xs text-slate-500">
                      A quick explanation of what changed.
                    </p>
                  </div>

                  <div className="p-5">
                    <div className="rounded-lg border border-white/[0.06] bg-[#0a0f17] px-5 py-4">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          p: ({ children }) => (
                            <p className="mb-3 text-[14px] leading-6 text-slate-300 last:mb-0">
                              {children}
                            </p>
                          ),

                          strong: ({ children }) => (
                            <strong className="font-semibold text-white">
                              {children}
                            </strong>
                          ),

                          ul: ({ children }) => (
                            <ul className="mb-4 ml-5 list-disc space-y-1.5 text-[14px] leading-6 text-slate-300">
                              {children}
                            </ul>
                          ),

                          li: ({ children }) => (
                            <li className="pl-1 leading-6">{children}</li>
                          ),

                          code: ({ children }) => (
                            <code className="rounded border border-white/[0.08] bg-white/[0.05] px-1.5 py-0.5 font-mono text-[12px] text-sky-300">
                              {children}
                            </code>
                          ),

                          h2: ({ children }) => (
                            <h2 className="mb-2 mt-5 text-[15px] font-semibold text-white first:mt-0">
                              {children}
                            </h2>
                          ),

                          h3: ({ children }) => (
                            <h3 className="mb-2 mt-4 text-sm font-semibold text-sky-300">
                              {children}
                            </h3>
                          ),
                        }}
                      >
                        {normalizedReview.walkthrough ||
                          normalizedReview.summary ||
                          "No walkthrough available."}
                      </ReactMarkdown>
                    </div>
                  </div>
                </section>

                <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                  <div className="border-b border-white/[0.07] p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <AlertTriangle size={16} className="text-amber-400" />

                          <h2 className="text-sm font-semibold text-white">
                            Findings
                          </h2>

                          <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] text-slate-400">
                            {totalFindings}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-slate-500">
                          Review comments that need attention.
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ["all", "All"],
                            ["critical", "Critical"],
                            ["high", "High"],
                            ["medium", "Medium"],
                            ["low", "Low"],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            onClick={() => setFindingFilter(key)}
                            className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium transition ${
                              findingFilter === key
                                ? "bg-white/10 text-white"
                                : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-300"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="relative mt-4">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
                      />

                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search findings..."
                        className="h-9 w-full rounded-md border border-white/10 bg-[#080c12] pl-9 pr-3 text-xs text-white outline-none placeholder:text-slate-600 focus:border-white/20"
                      />
                    </div>
                  </div>

                  <div className="divide-y divide-white/[0.06]">
                    {filteredFindings.length === 0 ? (
                      <div className="p-10 text-center">
                        <CheckCircle2
                          size={30}
                          className="mx-auto text-emerald-400"
                        />

                        <p className="mt-3 text-sm font-medium text-white">
                          No findings
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Nothing matches the current filter.
                        </p>
                      </div>
                    ) : (
                      filteredFindings.map((finding, index) => {
                        const severity = finding.severity || "medium";

                        const colors = severityClasses(severity);

                        const isOpen = expandedFinding === index;

                        const file = finding.file || "Unknown file";

                        const line = finding.line || 1;

                        const githubUrl = getGitHubFileUrl(
                          pr?.repository || review.repository || repository,
                          pr?.headSha,
                          file,
                          line,
                        );

                        return (
                          <article
                            key={`${file}-${line}-${index}`}
                            className="bg-[#0d121b]"
                          >
                            <button
                              onClick={() =>
                                setExpandedFinding(isOpen ? null : index)
                              }
                              className="flex w-full items-start gap-3 p-5 text-left transition hover:bg-white/[0.025]"
                            >
                              <div
                                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${colors.dot}`}
                              />

                              <div className="min-w-0 flex-1">
                                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${colors.border} ${colors.bg} ${colors.text}`}
                                  >
                                    {severityLabel(severity)}
                                  </span>

                                  <span className="text-[10px] text-slate-600">
                                    {finding.category || "code"}
                                  </span>
                                </div>

                                <h3 className="text-sm font-medium text-white">
                                  {finding.title || "Potential issue"}
                                </h3>

                                <p className="mt-1 flex items-center gap-1.5 truncate font-mono text-[11px] text-slate-500">
                                  <FileCode2 size={11} />
                                  {file}
                                  <span className="text-slate-700">:</span>
                                  {line}
                                </p>
                              </div>

                              {isOpen ? (
                                <ChevronDown
                                  size={16}
                                  className="mt-1 shrink-0 text-slate-600"
                                />
                              ) : (
                                <ChevronRight
                                  size={16}
                                  className="mt-1 shrink-0 text-slate-600"
                                />
                              )}
                            </button>

                            {isOpen && (
                              <div className="border-t border-white/[0.06] bg-[#0a0f17] px-5 py-5">
                                <div className="space-y-4">
                                  <FindingBlock
                                    title="Problem"
                                    text={getFindingDescription(finding)}
                                  />

                                  <FindingBlock
                                    title="Why this matters"
                                    text={getFindingImpact(finding)}
                                  />

                                  {finding.suggestion && (
                                    <FindingBlock
                                      title="Suggested approach"
                                      text={finding.suggestion}
                                    />
                                  )}

                                  {finding.suggested_fix && (
                                    <div>
                                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        Suggested fix
                                      </p>

                                      <pre className="overflow-x-auto rounded-lg border border-white/[0.07] bg-[#070b11] p-4 text-[13px] leading-6 text-slate-300">
                                        <code>{finding.suggested_fix}</code>
                                      </pre>
                                    </div>
                                  )}

                                  <div className="flex flex-wrap items-center gap-2">
                                    <a
                                      href={githubUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-2 rounded-md bg-white/[0.06] px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                                    >
                                      <ExternalLink size={13} />
                                      Open on GitHub
                                    </a>

                                    <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-600">
                                      <FileCode2 size={11} />
                                      {file}:{line}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              </div>

              <aside className="space-y-5">
                {positives.length > 0 && (
                  <section className="rounded-xl border border-emerald-500/15 bg-[#0d121b]">
                    <div className="border-b border-white/[0.07] p-4">
                      <div className="flex items-center gap-2">
                        <ThumbsUp size={15} className="text-emerald-400" />

                        <h2 className="text-sm font-semibold text-white">
                          What went well
                        </h2>
                      </div>
                    </div>

                    <div className="space-y-2 p-4">
                      {positives.map((point, index) => (
                        <div
                          key={index}
                          className="flex gap-2.5 rounded-md border border-emerald-500/10 bg-emerald-500/[0.04] p-3"
                        >
                          <Check
                            size={13}
                            className="mt-0.5 shrink-0 text-emerald-400"
                          />

                          <p className="text-xs leading-5 text-slate-300">
                            {point}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                  <div className="border-b border-white/[0.07] p-4">
                    <div className="flex items-center gap-2">
                      <Layers3 size={15} className="text-indigo-400" />

                      <h2 className="text-sm font-semibold text-white">
                        Changed areas
                      </h2>
                    </div>
                  </div>

                  <div className="space-y-2 p-4">
                    {(normalizedReview.groups || []).map((group) => (
                      <details
                        key={group.name}
                        className="group rounded-md border border-white/[0.06] bg-white/[0.015]"
                      >
                        <summary className="flex cursor-pointer list-none items-center gap-2 p-3 text-xs font-medium text-slate-300">
                          <ChevronRight
                            size={13}
                            className="transition group-open:rotate-90"
                          />

                          <span>{group.name}</span>

                          <span className="ml-auto text-[10px] text-slate-600">
                            {group.files.length}
                          </span>
                        </summary>

                        <div className="space-y-1 border-t border-white/[0.05] p-3">
                          {group.files.map((file) => (
                            <p
                              key={file}
                              className="truncate font-mono text-[10px] text-slate-600"
                              title={file}
                            >
                              {file}
                            </p>
                          ))}
                        </div>
                      </details>
                    ))}
                  </div>
                </section>

                <section className="rounded-xl border border-white/[0.08] bg-[#0d121b] p-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={15} className="text-emerald-400" />

                    <p className="text-sm font-semibold text-white">
                      Review checks
                    </p>
                  </div>

                  <div className="mt-4 space-y-2">
                    {[
                      "Pull request fetched",
                      "Changed files collected",
                      "Relevant context built",
                      "AI analysis completed",
                      "Findings verified",
                    ].map((check) => (
                      <div
                        key={check}
                        className="flex items-center gap-2 text-xs text-slate-400"
                      >
                        <CheckCircle2 size={13} className="text-emerald-400" />

                        {check}
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-xl border border-white/[0.08] bg-[#0d121b] p-4">
                  <div className="flex items-center gap-2">
                    <MessageSquare size={15} className="text-slate-500" />

                    <p className="text-sm font-semibold text-white">PR chat</p>

                    <span className="ml-auto rounded-full bg-white/[0.05] px-2 py-0.5 text-[9px] font-medium text-slate-600">
                      COMING SOON
                    </span>
                  </div>

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Ask questions about the pull request and its findings.
                  </p>

                  <div className="mt-3 flex gap-2">
                    <input
                      disabled
                      placeholder="Ask about this PR..."
                      className="h-9 min-w-0 flex-1 rounded-md border border-white/[0.07] bg-[#080c12] px-3 text-xs text-slate-600 placeholder:text-slate-700"
                    />

                    <button
                      disabled
                      className="rounded-md border border-white/[0.07] px-3 text-xs text-slate-700"
                    >
                      Ask
                    </button>
                  </div>
                </section>
              </aside>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="border-r border-white/[0.07] p-4 last:border-r-0">
      <p className="text-[10px] uppercase tracking-wider text-slate-600">
        {label}
      </p>

      <p className={`mt-1 text-xl font-semibold ${color}`}>{value}</p>
    </div>
  );
}

function FindingBlock({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </p>

      <p className="text-[14px] leading-6 text-slate-300">{text}</p>
    </div>
  );
}
