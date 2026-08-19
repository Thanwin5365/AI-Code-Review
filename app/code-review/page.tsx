"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import FindingDetailPanel from "@/components/code-review/FindingDetailPanel";
import DependencyGraph from "@/components/code-review/DependencyGraph";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Code2,
  ExternalLink,
  File,
  FileCode2,
  Folder,
  FolderOpen,
  GitBranch,
  GitPullRequest,
  Info,
  Layers3,
  Maximize2,
  MessageSquare,
  Search,
  ShieldCheck,
  ThumbsUp,
  XCircle,
} from "lucide-react";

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
  code?: string[] | string;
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
  status: "passed" | "failed";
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

type DependencyEdge = {
  from: string;
  to: string;
  type: string;
};

type DependencyGraphData = {
  nodes: unknown[];
  edges: DependencyEdge[];
  circularDependencies: string[][];
};
type ReviewCheck = {
  name: string;
  status: string;
  message?: string;
}; 
type ReviewData = {
  summary?: string;
  riskLevel?: Severity;
  walkthrough?: string;

  findings?: Finding[];
  positivePoints?: string[];
  groups?: ChangeGroup[];

  checks?: ReviewCheck[];

  analysis?: {
    bugs?: boolean;
    security?: boolean;
    performance?: boolean;
    codeQuality?: boolean;
    tests?: boolean;
  };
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
};

type TreeNode = {
  name: string;
  path: string;
  type: "folder" | "file";
  children: TreeNode[];
};

type Status =
  | "idle"
  | "loading"
  | "completed"
  | "error";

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

function severityStyles(severity?: Severity) {
  switch (severity) {
    case "critical":
      return "border-red-500/20 bg-red-500/10 text-red-400";

    case "high":
      return "border-orange-500/20 bg-orange-500/10 text-orange-400";

    case "medium":
      return "border-yellow-500/20 bg-yellow-500/10 text-yellow-400";

    default:
      return "border-blue-500/20 bg-blue-500/10 text-blue-400";
  }
}

function severityDot(severity?: Severity) {
  switch (severity) {
    case "critical":
      return "bg-red-500";

    case "high":
      return "bg-orange-500";

    case "medium":
      return "bg-yellow-400";

    default:
      return "bg-blue-400";
  }
}

function riskClasses(level?: Severity) {
  switch (level) {
    case "critical":
      return "border-red-500/30 bg-red-500/10 text-red-300";

    case "high":
      return "border-orange-500/30 bg-orange-500/10 text-orange-300";

    case "medium":
      return "border-amber-500/30 bg-amber-500/10 text-amber-300";

    default:
      return "border-blue-500/30 bg-blue-500/10 text-blue-300";
  }
}

function formatDuration(durationMs?: number) {
  if (!durationMs) {
    return "0.0s";
  }

  return `${(durationMs / 1000).toFixed(1)}s`;
}

function buildTree(files: string[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const filePath of files) {
    const segments = filePath.split("/").filter(Boolean);

    let currentLevel = root;
    let currentPath = "";

    segments.forEach((segment, index) => {
      currentPath = currentPath
        ? `${currentPath}/${segment}`
        : segment;

      const isFile = index === segments.length - 1;

      let existing = currentLevel.find(
        (node) => node.name === segment,
      );

      if (!existing) {
        existing = {
          name: segment,
          path: currentPath,
          type: isFile ? "file" : "folder",
          children: [],
        };

        currentLevel.push(existing);
      }

      currentLevel = existing.children;
    });
  }

  function sortTree(nodes: TreeNode[]) {
    nodes.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === "folder" ? -1 : 1;
      }

      return a.name.localeCompare(b.name);
    });

    for (const node of nodes) {
      sortTree(node.children);
    }
  }

  sortTree(root);

  return root;
}
function TreeItem({
  node,
  depth,
  findingCounts,
  selectedFile,
  onSelectFile,
}: {
  node: TreeNode;
  depth: number;
  findingCounts: Map<string, number>;
  selectedFile: string | null;
  onSelectFile: (path: string) => void;
}) {
  const [open, setOpen] = useState(true);

  const count = findingCounts.get(node.path) || 0;

  if (node.type === "folder") {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          className="flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-xs text-slate-400 transition hover:bg-white/[0.04]"
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
        >
          {open ? (
            <ChevronDown size={12} className="shrink-0" />
          ) : (
            <ChevronRight size={12} className="shrink-0" />
          )}

          {open ? (
            <FolderOpen
              size={14}
              className="shrink-0 text-amber-400"
            />
          ) : (
            <Folder
              size={14}
              className="shrink-0 text-slate-500"
            />
          )}

          <span className="truncate">{node.name}</span>
        </button>

        {open && (
          <div>
            {node.children.map((child) => (
              <TreeItem
                key={child.path}
                node={child}
                depth={depth + 1}
                findingCounts={findingCounts}
                selectedFile={selectedFile}
                onSelectFile={onSelectFile}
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
      className={`flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-xs transition ${
        isSelected
          ? "bg-amber-500/10 text-amber-300"
          : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
      }`}
      style={{ paddingLeft: `${depth * 14 + 26}px` }}
    >
      <File size={13} className="shrink-0" />

      <span className="truncate font-mono">{node.name}</span>

      {count > 0 && (
        <span className="ml-auto flex shrink-0 items-center justify-center rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-slate-300">
          {count}
        </span>
      )}
    </button>
  );
}
export default function CodeReviewPage() {
  const resultsRef = useRef<HTMLDivElement>(null);

  const [status, setStatus] = useState<Status>("idle");

  const [repository, setRepository] = useState("");
  const [prNumber, setPrNumber] = useState("");

  const [review, setReview] = useState<ReviewResult | null>(null);

  const [selectedFile, setSelectedFile] = useState<string | null>(null);

  const [selectedFinding, setSelectedFinding] =
    useState<Finding | null>(null);

  const [showReviewedFiles, setShowReviewedFiles] = useState(false);

  const normalizedReview = useMemo<ReviewData>(() => {
    return review?.review || {};
  }, [review]);

  const pr = review?.pr;

  const findings = useMemo(() => {
    return normalizedReview.findings || [];
  }, [normalizedReview]);

  const positives = useMemo(() => {
    return normalizedReview.positivePoints || [];
  }, [normalizedReview]);

  const repositoryImpacts = useMemo(() => {
    return review?.repositoryImpacts || [];
  }, [review]);

  const dependencyGraph = review?.dependencyGraph;

  const allFiles = useMemo(() => {
    const files = new Set<string>();

    for (const group of normalizedReview.groups || []) {
      for (const file of group.files || []) {
        files.add(file);
      }
    }

    for (const finding of findings) {
      if (finding.file) {
        files.add(finding.file);
      }
    }

    return Array.from(files);
  }, [normalizedReview.groups, findings]);

  const findingCounts = useMemo(() => {
    const counts = new Map<string, number>();

    for (const finding of findings) {
      if (!finding.file) {
        continue;
      }

      counts.set(
        finding.file,
        (counts.get(finding.file) || 0) + 1,
      );
    }

    return counts;
  }, [findings]);

  const tree = useMemo(() => {
    return buildTree(allFiles);
  }, [allFiles]);

  const fileFindings = useMemo(() => {
    if (!selectedFile) {
      return [];
    }

    return findings
      .filter((finding) => finding.file === selectedFile)
      .sort(
        (a, b) =>
          severityRank(b.severity) -
          severityRank(a.severity),
      );
  }, [findings, selectedFile]);

  const counts = useMemo(() => {
    return {
      critical: findings.filter(
        (finding) => finding.severity === "critical",
      ).length,

      high: findings.filter(
        (finding) => finding.severity === "high",
      ).length,

      medium: findings.filter(
        (finding) => finding.severity === "medium",
      ).length,

      low: findings.filter(
        (finding) => finding.severity === "low",
      ).length,
    };
  }, [findings]);

  function handleSelectFile(path: string) {
    setSelectedFile(path);

    const findingsForFile = findings
      .filter((finding) => finding.file === path)
      .sort(
        (a, b) =>
          severityRank(b.severity) -
          severityRank(a.severity),
      );

    setSelectedFinding(findingsForFile[0] || null);
  }

  function openReviewedFiles() {
    setShowReviewedFiles(true);

    if (!selectedFile && allFiles.length > 0) {
      handleSelectFile(allFiles[0]);
    }
  }

  function closeReviewedFiles() {
    setShowReviewedFiles(false);
  }
    async function handleReview() {
    if (!repository.trim() || !prNumber.trim()) {
      return;
    }

    try {
      setStatus("loading");
      setReview(null);
      setSelectedFile(null);
      setSelectedFinding(null);
      setShowReviewedFiles(false);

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

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result?.error || "Failed to review pull request.");
      }

      setReview(result);
      setStatus("completed");

      sessionStorage.setItem(
        "code-review-result",
        JSON.stringify(result),
      );

      setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
    } catch (error) {
      console.error(error);
      setStatus("error");
    }
  }

  return (
    <main className="min-h-screen bg-[#080d15] text-white">
      <div className="mx-auto max-w-[1500px] px-6 py-8">
        {/* PAGE HEADER */}
        <div className="mb-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10">
              <GitPullRequest
                size={21}
                className="text-emerald-400"
              />
            </div>

            <div>
              <h1 className="text-xl font-semibold text-white">
                Code Review
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Review GitHub pull requests using AI analysis.
              </p>
            </div>
          </div>
        </div>

        {/* REVIEW FORM */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
          <div className="border-b border-white/[0.07] p-5">
            <h2 className="text-sm font-semibold text-white">
              Review a Pull Request
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Enter a GitHub repository and pull request number.
            </p>
          </div>

          <div className="grid gap-4 p-5 lg:grid-cols-[1fr_180px_auto]">
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-400">
                Repository
              </label>

              <input
                value={repository}
                onChange={(e) => setRepository(e.target.value)}
                placeholder="owner/repository"
                className="h-11 w-full rounded-md border border-white/10 bg-[#080c12] px-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-emerald-500/40"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-slate-400">
                PR Number
              </label>

              <input
                value={prNumber}
                onChange={(e) => setPrNumber(e.target.value)}
                placeholder="123"
                type="number"
                min="1"
                className="h-11 w-full rounded-md border border-white/10 bg-[#080c12] px-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-emerald-500/40"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={handleReview}
                disabled={
                  status === "loading" ||
                  !repository.trim() ||
                  !prNumber.trim()
                }
                className="h-11 w-full rounded-md border border-emerald-500/20 bg-emerald-500/10 px-5 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 lg:w-auto"
              >
                {status === "loading"
                  ? "Reviewing..."
                  : "Start Review"}
              </button>
            </div>
          </div>

          {status === "error" && (
            <div className="border-t border-red-500/15 bg-red-500/[0.04] px-5 py-4">
              <div className="flex items-center gap-2 text-xs text-red-300">
                <XCircle size={14} />
                Review failed. Please check the repository and PR number.
              </div>
            </div>
          )}
        </section>

        {/* RESULTS START */}
        {review && status === "completed" && (
          <div ref={resultsRef} className="mt-8 space-y-5">
            {/* PR HEADER */}
            <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
              <div className="flex flex-col gap-5 border-b border-white/[0.07] p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10">
                    <GitPullRequest
                      size={19}
                      className="text-emerald-400"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-white">
                        {pr?.title || "Pull request review"}
                      </h2>

                      <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                        {pr?.state || "open"}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span>
                        {pr?.repository ||
                          review.repository ||
                          repository}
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
                          <span>
                            {pr.changedFiles} files changed
                          </span>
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

              {/* FINDING COUNTS */}
              <div className="grid grid-cols-2 border-b border-white/[0.07] sm:grid-cols-4">
                <div className="border-r border-white/[0.07] p-4">
                  <p className="text-[11px] text-slate-500">
                    Critical
                  </p>
                  <p className="mt-1 text-lg font-semibold text-red-300">
                    {counts.critical}
                  </p>
                </div>

                <div className="border-r border-white/[0.07] p-4">
                  <p className="text-[11px] text-slate-500">
                    High
                  </p>
                  <p className="mt-1 text-lg font-semibold text-orange-300">
                    {counts.high}
                  </p>
                </div>

                <div className="border-r border-white/[0.07] p-4">
                  <p className="text-[11px] text-slate-500">
                    Medium
                  </p>
                  <p className="mt-1 text-lg font-semibold text-amber-300">
                    {counts.medium}
                  </p>
                </div>

                <div className="p-4">
                  <p className="text-[11px] text-slate-500">
                    Low
                  </p>
                  <p className="mt-1 text-lg font-semibold text-blue-300">
                    {counts.low}
                  </p>
                </div>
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
                        {/* BUILD AND TEST VALIDATION */}
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                <div className="flex items-center gap-3 border-b border-white/[0.07] p-5">
                  {review.buildValidation?.status === "passed" ? (
                    <CheckCircle2
                      size={18}
                      className="text-emerald-400"
                    />
                  ) : (
                    <XCircle
                      size={18}
                      className="text-red-400"
                    />
                  )}

                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Build Validation
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Build status and validation results.
                    </p>
                  </div>
                </div>

                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <span
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        review.buildValidation?.status === "passed"
                          ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                          : "border-red-500/20 bg-red-500/10 text-red-300"
                      }`}
                    >
                      {review.buildValidation?.status === "passed"
                        ? "Passed"
                        : "Failed"}
                    </span>

                    <span className="text-xs text-slate-500">
                      {formatDuration(
                        review.buildValidation?.durationMs,
                      )}
                    </span>
                  </div>

                  {review.buildValidation?.command && (
                    <div className="mt-4 rounded-lg border border-white/[0.06] bg-[#080d15] p-3">
                      <p className="font-mono text-xs text-slate-400">
                        $ {review.buildValidation.command}
                      </p>
                    </div>
                  )}

                  {(review.buildValidation?.error ||
                    review.buildValidation?.output) && (
                    <pre className="mt-3 max-h-40 overflow-auto rounded-lg border border-white/[0.06] bg-[#080d15] p-3 text-[11px] leading-5 text-slate-500">
                      {review.buildValidation.error ||
                        review.buildValidation.output}
                    </pre>
                  )}
                </div>
              </section>

              <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                <div className="flex items-center gap-3 border-b border-white/[0.07] p-5">
                  {review.testValidation?.status === "passed" ? (
                    <CheckCircle2
                      size={18}
                      className="text-emerald-400"
                    />
                  ) : review.testValidation?.status === "skipped" ? (
                    <Info
                      size={18}
                      className="text-slate-400"
                    />
                  ) : (
                    <XCircle
                      size={18}
                      className="text-red-400"
                    />
                  )}

                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Test Validation
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Automated test execution results.
                    </p>
                  </div>
                </div>

                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <span
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        review.testValidation?.status === "passed"
                          ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                          : review.testValidation?.status === "skipped"
                            ? "border-white/[0.08] bg-white/[0.04] text-slate-400"
                            : "border-red-500/20 bg-red-500/10 text-red-300"
                      }`}
                    >
                      {(review.testValidation?.status || "skipped")
                        .charAt(0)
                        .toUpperCase() +
                        (review.testValidation?.status || "skipped").slice(1)}
                    </span>

                    <span className="text-xs text-slate-500">
                      {formatDuration(
                        review.testValidation?.durationMs,
                      )}
                    </span>
                  </div>

                  {review.testValidation?.command && (
                    <div className="mt-4 rounded-lg border border-white/[0.06] bg-[#080d15] p-3">
                      <p className="font-mono text-xs text-slate-400">
                        $ {review.testValidation.command}
                      </p>
                    </div>
                  )}

                  {review.testValidation?.testScript && (
                    <p className="mt-3 text-xs text-slate-500">
                      Script:{" "}
                      <span className="font-mono text-slate-400">
                        {review.testValidation.testScript}
                      </span>
                    </p>
                  )}

                  {(review.testValidation?.error ||
                    review.testValidation?.output) && (
                    <pre className="mt-3 max-h-40 overflow-auto rounded-lg border border-white/[0.06] bg-[#080d15] p-3 text-[11px] leading-5 text-slate-500">
                      {review.testValidation.error ||
                        review.testValidation.output}
                    </pre>
                  )}
                </div>
              </section>
            </div>

            {/* WALKTHROUGH */}
            {normalizedReview.walkthrough && (
              <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                <div className="flex items-center gap-3 border-b border-white/[0.07] p-5">
                  <Layers3
                    size={17}
                    className="text-violet-400"
                  />

                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Walkthrough
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Overview of the changes in this pull request.
                    </p>
                  </div>
                </div>

                <div className="prose prose-invert max-w-none p-5 prose-p:text-sm prose-p:leading-6 prose-p:text-slate-300">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {normalizedReview.walkthrough}
                  </ReactMarkdown>
                </div>
              </section>
            )}

            {/* REVIEWED FILES BUTTON */}
            {allFiles.length > 0 && (
              <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/10">
                      <FolderOpen
                        size={19}
                        className="text-amber-400"
                      />
                    </div>

                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        Reviewed Files
                      </h2>

                      <p className="mt-1 text-xs text-slate-500">
                        Browse reviewed files and inspect findings like
                        CodeRabbit.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={openReviewedFiles}
                    className="flex items-center justify-center gap-2 rounded-md border border-amber-500/20 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
                  >
                    <FolderOpen size={14} />
                    Show Reviewed Files
                  </button>
                </div>
              </section>
            )}

            {/* REVIEWED FILES / FINDINGS PANEL */}
            {showReviewedFiles && (
              <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                <div className="flex items-center justify-between border-b border-white/[0.07] p-5">
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Reviewed Files & Findings
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Select a file, then select a finding to inspect it.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={closeReviewedFiles}
                    className="rounded-md border border-white/10 px-3 py-1.5 text-xs text-slate-400 transition hover:bg-white/[0.05] hover:text-white"
                  >
                    Close
                  </button>
                </div>

                <div className="grid min-h-[600px] lg:grid-cols-[280px_minmax(260px,0.8fr)_minmax(360px,1.2fr)]">
                  {/* FILE TREE */}
                  <div className="border-b border-white/[0.07] lg:border-b-0 lg:border-r">
                    <div className="border-b border-white/[0.07] px-4 py-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Files
                      </p>

                      <p className="mt-1 text-[11px] text-slate-600">
                        {allFiles.length} files reviewed
                      </p>
                    </div>

                    <div className="max-h-[600px] overflow-y-auto p-2">
                      {tree.map((node) => (
                        <TreeItem
                          key={node.path}
                          node={node}
                          depth={0}
                          findingCounts={findingCounts}
                          selectedFile={selectedFile}
                          onSelectFile={handleSelectFile}
                        />
                      ))}
                    </div>
                  </div>

                  {/* FINDINGS LIST */}
                  <div className="border-b border-white/[0.07] lg:border-b-0 lg:border-r">
                    {!selectedFile ? (
                      <div className="flex h-full min-h-[300px] items-center justify-center p-6 text-center">
                        <p className="text-sm text-slate-500">
                          Select a file to view its findings.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="border-b border-white/[0.07] px-4 py-3">
                          <p className="truncate font-mono text-xs text-white">
                            {selectedFile}
                          </p>

                          <p className="mt-1 text-[11px] text-slate-500">
                            {fileFindings.length} finding
                            {fileFindings.length === 1 ? "" : "s"}
                          </p>
                        </div>

                        <div className="max-h-[600px] overflow-y-auto">
                          {fileFindings.length === 0 ? (
                            <div className="p-6 text-center text-xs text-slate-500">
                              No findings for this file.
                            </div>
                          ) : (
                            fileFindings.map((finding, index) => {
                              const isSelected =
                                selectedFinding === finding;

                              return (
                                <button
                                  key={`${finding.file}-${finding.line}-${index}`}
                                  type="button"
                                  onClick={() =>
                                    setSelectedFinding(finding)
                                  }
                                  className={`w-full border-b border-white/[0.06] p-4 text-left transition ${
                                    isSelected
                                      ? "bg-white/[0.05]"
                                      : "hover:bg-white/[0.025]"
                                  }`}
                                >
                                  <div className="flex gap-2.5">
                                    <span
                                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${severityDot(
                                        finding.severity,
                                      )}`}
                                    />

                                    <div className="min-w-0 flex-1">
                                      <span
                                        className={`inline-flex rounded-md border px-2 py-0.5 text-[9px] font-semibold ${severityStyles(
                                          finding.severity,
                                        )}`}
                                      >
                                        {(
                                          finding.severity || "low"
                                        ).toUpperCase()}
                                      </span>

                                      <p className="mt-2 text-sm font-medium leading-5 text-white">
                                        {finding.title ||
                                          "Code review finding"}
                                      </p>

                                      {finding.line && (
                                        <p className="mt-1 text-[10px] text-slate-600">
                                          Line {finding.line}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {/* FINDING DETAIL */}
                  <div className="min-h-[400px]">
                    <FindingDetailPanel
                      finding={selectedFinding}
                      repository={
                        pr?.repository ||
                        review.repository ||
                        repository
                      }
                      commitSha={pr?.headSha || ""}
                    />
                  </div>
                </div>
              </section>
            )}
                        {/* REPOSITORY IMPACT */}
            {repositoryImpacts.length > 0 && (
              <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                <div className="flex flex-col gap-4 border-b border-white/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-orange-500/20 bg-orange-500/10">
                      <GitBranch
                        size={18}
                        className="text-orange-400"
                      />
                    </div>

                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        Repository Impact
                      </h2>

                      <p className="mt-1 text-xs text-slate-500">
                        Analyze how changed files affect the rest of the
                        repository.
                      </p>
                    </div>
                  </div>

                  <Link
                    href="/code-review/repository-impact"
                    className="flex items-center justify-center gap-2 rounded-md border border-orange-500/20 bg-orange-500/10 px-4 py-2.5 text-xs font-semibold text-orange-300 transition hover:bg-orange-500/20"
                  >
                    <GitBranch size={14} />
                    Show Repository Impact
                    <ChevronRight size={14} />
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
                  <div className="rounded-lg border border-red-500/10 bg-red-500/[0.04] p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Critical
                    </p>

                    <p className="mt-2 text-xl font-semibold text-red-300">
                      {
                        repositoryImpacts.filter(
                          (impact) =>
                            impact.impactLevel === "critical",
                        ).length
                      }
                    </p>
                  </div>

                  <div className="rounded-lg border border-orange-500/10 bg-orange-500/[0.04] p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      High
                    </p>

                    <p className="mt-2 text-xl font-semibold text-orange-300">
                      {
                        repositoryImpacts.filter(
                          (impact) =>
                            impact.impactLevel === "high",
                        ).length
                      }
                    </p>
                  </div>

                  <div className="rounded-lg border border-amber-500/10 bg-amber-500/[0.04] p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Medium
                    </p>

                    <p className="mt-2 text-xl font-semibold text-amber-300">
                      {
                        repositoryImpacts.filter(
                          (impact) =>
                            impact.impactLevel === "medium",
                        ).length
                      }
                    </p>
                  </div>

                  <div className="rounded-lg border border-blue-500/10 bg-blue-500/[0.04] p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Low
                    </p>

                    <p className="mt-2 text-xl font-semibold text-blue-300">
                      {
                        repositoryImpacts.filter(
                          (impact) =>
                            impact.impactLevel === "low",
                        ).length
                      }
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* CHANGE GROUPS */}
            {normalizedReview.groups &&
              normalizedReview.groups.length > 0 && (
                <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                  <div className="border-b border-white/[0.07] p-5">
                    <div className="flex items-center gap-3">
                      <Layers3
                        size={17}
                        className="text-violet-400"
                      />

                      <div>
                        <h2 className="text-sm font-semibold text-white">
                          Changed Areas
                        </h2>

                        <p className="mt-1 text-xs text-slate-500">
                          Files grouped by the areas affected by this pull
                          request.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 p-5 md:grid-cols-2">
                    {normalizedReview.groups.map(
                      (group, groupIndex) => (
                        <div
                          key={`${group.name}-${groupIndex}`}
                          className="rounded-lg border border-white/[0.06] bg-[#080d15] p-4"
                        >
                          <p className="text-sm font-medium text-white">
                            {group.name}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {group.files.length} file
                            {group.files.length === 1 ? "" : "s"}
                          </p>

                          <div className="mt-3 space-y-1.5">
                            {group.files.slice(0, 5).map((file) => (
                              <p
                                key={file}
                                className="truncate font-mono text-[11px] text-slate-500"
                              >
                                {file}
                              </p>
                            ))}

                            {group.files.length > 5 && (
                              <p className="text-[11px] text-slate-600">
                                +{group.files.length - 5} more files
                              </p>
                            )}
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                </section>
              )}

            {/* POSITIVE POINTS */}
            {positives.length > 0 && (
              <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                <div className="flex items-center gap-3 border-b border-white/[0.07] p-5">
                  <CheckCircle2
                    size={17}
                    className="text-emerald-400"
                  />

                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Positive Points
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Good practices identified during the review.
                    </p>
                  </div>
                </div>

                <div className="space-y-3 p-5">
                  {positives.map((point, index) => (
                    <div
                      key={index}
                      className="flex gap-3 rounded-lg border border-emerald-500/10 bg-emerald-500/[0.03] p-4"
                    >
                      <CheckCircle2
                        size={15}
                        className="mt-0.5 shrink-0 text-emerald-400"
                      />

                      <p className="text-sm leading-6 text-slate-300">
                        {point}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* REVIEW CHECKS */}
            {normalizedReview.checks &&
              normalizedReview.checks.length > 0 && (
                <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                  <div className="border-b border-white/[0.07] p-5">
                    <h2 className="text-sm font-semibold text-white">
                      Review Checks
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Automated checks performed during the review.
                    </p>
                  </div>

                  <div className="divide-y divide-white/[0.06]">
                    {normalizedReview.checks.map(
                      (check, index) => {
                        const passed =
                          check.status === "passed" ||
                          check.status === "pass";

                        return (
                          <div
                            key={`${check.name}-${index}`}
                            className="flex items-center gap-3 p-4"
                          >
                            {passed ? (
                              <CheckCircle2
                                size={16}
                                className="shrink-0 text-emerald-400"
                              />
                            ) : (
                              <XCircle
                                size={16}
                                className="shrink-0 text-red-400"
                              />
                            )}

                            <div className="min-w-0 flex-1">
                              <p className="text-sm text-slate-300">
                                {check.name}
                              </p>

                              {check.message && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {check.message}
                                </p>
                              )}
                            </div>

                            <span
                              className={`rounded-md border px-2 py-1 text-[10px] font-semibold uppercase ${
                                passed
                                  ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                                  : "border-red-500/20 bg-red-500/10 text-red-300"
                              }`}
                            >
                              {check.status}
                            </span>
                          </div>
                        );
                      },
                    )}
                  </div>
                </section>
              )}
          </div>
        )}
      </div>
    </main>
  );
}