"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useRouter } from "next/navigation";
import DependencyGraph from "@/components/code-review/DependencyGraph";

import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  File,
  FileCode2,
  Folder,
  FolderOpen,
  GitBranch,
  GitPullRequest,
  Info,
  Layers3,
  Network,
  X,
  XCircle,
} from "lucide-react";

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

  // Add these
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
  nodes: {
    id: string;
    type: string;
  }[];

  edges: {
    from: string;
    to: string;
    type: string;
    details?: string;
  }[];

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
};

type TreeNode = {
  name: string;
  path: string;
  type: "folder" | "file";
  children: TreeNode[];
};

type Status = "idle" | "loading" | "completed" | "error";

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
  function getNodeFindingCount(currentNode: TreeNode): number {
    if (currentNode.type === "file") {
      return findingCounts[currentNode.path] || 0;
    }

    return currentNode.children.reduce(
      (total, child) => total + getNodeFindingCount(child),
      0,
    );
  }

  const nodeFindingCount =
    node.type === "file" ? findingCounts[node.path] || 0 : 0;

  if (node.type === "folder") {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          className="flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-xs text-slate-400 transition hover:bg-white/[0.04]"
          style={{
            paddingLeft: `${depth * 14 + 8}px`,
          }}
        >
          {open ? (
            <ChevronDown size={12} className="shrink-0" />
          ) : (
            <ChevronRight size={12} className="shrink-0" />
          )}

          {open ? (
            <FolderOpen size={13} className="shrink-0 text-slate-500" />
          ) : (
            <Folder size={13} className="shrink-0 text-slate-500" />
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
      className={`relative flex w-full items-center gap-1.5 rounded-r-md px-2 py-2 text-left text-xs transition ${
        isSelected
          ? "border-l-2 border-amber-400 bg-amber-500/15 text-amber-300 shadow-[inset_0_0_20px_rgba(245,158,11,0.08)]"
          : "border-l-2 border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
      }`}
      style={{
        paddingLeft: `${depth * 14 + 26}px`,
      }}
    >
      <File size={13} className="shrink-0" />

      <span className="truncate font-mono">{node.name}</span>

      {nodeFindingCount > 0 && (
        <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-md border border-orange-500/20 bg-orange-500/10 px-1.5 text-[10px] font-semibold text-orange-300">
          {nodeFindingCount}
        </span>
      )}
    </button>
  );
}

function riskClasses(level?: Severity) {
  switch (level) {
    case "critical":
      return "border-red-500/30 bg-red-500/10 text-red-400";

    case "high":
      return "border-orange-500/30 bg-orange-500/10 text-orange-400";

    case "medium":
      return "border-yellow-500/30 bg-yellow-500/10 text-yellow-400";

    case "low":
      return "border-blue-500/30 bg-blue-500/10 text-blue-400";

    default:
      return "border-zinc-700 bg-zinc-800 text-zinc-300";
  }
}

function impactClasses(level?: string) {
  switch (level?.toLowerCase()) {
    case "critical":
      return "border-red-500/30 bg-red-500/10 text-red-400";

    case "high":
      return "border-orange-500/30 bg-orange-500/10 text-orange-400";

    case "medium":
      return "border-yellow-500/30 bg-yellow-500/10 text-yellow-400";

    case "low":
      return "border-blue-500/30 bg-blue-500/10 text-blue-400";

    default:
      return "border-zinc-700 bg-zinc-800 text-zinc-300";
  }
}

function formatDuration(durationMs?: number) {
  if (!durationMs) {
    return "0.0s";
  }

  if (durationMs < 1000) {
    return `${durationMs}ms`;
  }

  return `${(durationMs / 1000).toFixed(1)}s`;
}
export default function CodeReviewPage() {
  const router = useRouter();

  const resultsRef = useRef<HTMLDivElement>(null);
  const [fileContent, setFileContent] = useState<string>("");
  const [fileLoading, setFileLoading] = useState(false);

  const [status, setStatus] = useState<Status>("idle");

  const [repository, setRepository] = useState("");

  const [prNumber, setPrNumber] = useState("");

  const [review, setReview] = useState<ReviewResult | null>(null);

  const [error, setError] = useState("");

  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [showGraph, setShowGraph] = useState(false);

  const [reviewedFilesPhase, setReviewedFilesPhase] = useState<
    "idle" | "bursting" | "tree"
  >("idle");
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

  const normalizedReview = useMemo<ReviewData>(() => {
    return review?.review || {};
  }, [review]);

  const pr = review?.pr;

  const findings = normalizedReview.findings || [];
  const findingCounts = useMemo(() => {
    const counts: Record<string, number> = {};

    for (const finding of findings) {
      if (!finding.file) {
        continue;
      }

      const normalizedPath = finding.file
        .replace(/^\.?\//, "")
        .replace(/\\/g, "/");

      counts[normalizedPath] = (counts[normalizedPath] || 0) + 1;
    }

    return counts;
  }, [findings]);

  const repositoryImpacts = review?.repositoryImpacts || [];

  const dependencyGraph = review?.dependencyGraph;

  const buildValidation = review?.buildValidation;

  const testValidation = review?.testValidation;

  /*
    ALL FILES

    Files are collected from:
    1. Change groups
    2. Findings

    Findings are ONLY used to collect
    missing file names.

    NO FINDINGS ARE DISPLAYED
    IN THE ALL FILES SECTION.
  */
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

    return Array.from(files).sort();
  }, [normalizedReview.groups, findings]);

  const tree = useMemo(() => {
    return buildTree(allFiles);
  }, [allFiles]);

  const counts = useMemo(() => {
    return {
      critical: findings.filter((finding) => finding.severity === "critical")
        .length,

      high: findings.filter((finding) => finding.severity === "high").length,

      medium: findings.filter((finding) => finding.severity === "medium")
        .length,

      low: findings.filter((finding) => finding.severity === "low").length,
    };
  }, [findings]);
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
    if (!selectedFile) {
      return [];
    }

    const normalizedSelectedFile = normalizeFilePath(selectedFile);

    return findings.filter((finding) => {
      const normalizedFindingFile = normalizeFilePath(finding.file);

      if (!normalizedFindingFile) {
        return false;
      }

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
    if (reviewedFilesPhase !== "idle") {
      return;
    }

    setReviewedFilesPhase("bursting");

    setTimeout(() => {
      setReviewedFilesPhase("tree");
    }, 900);
  }

  function getGitHubFileUrl(filePath: string, line?: number) {
    if (!pr?.url) {
      return "";
    }

    const branch = pr.headSha || "main";

    const repositoryUrl = pr.url.replace(/\/pull\/\d+$/, "");

    const lineHash = line ? `#L${line}` : "";

    return `${repositoryUrl}/blob/${branch}/${filePath}${lineHash}`;
  }

  function handleSelectFile(path: string) {
    console.log("SELECTED FILE:", path);

    console.log(
      "ALL FINDING FILES:",
      findings.map((finding) => ({
        file: finding.file,
        title: finding.title,
        severity: finding.severity,
      })),
    );

    setSelectedFile(path);
  }

  async function handleStartReview() {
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

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          repository: repository.trim(),
          prNumber: Number(prNumber),
        }),
      });

      const data = (await response.json()) as ReviewResult;

      if (!response.ok) {
        throw new Error(
          (data as { error?: string }).error ||
            "Failed to review pull request.",
        );
      }

      setReview(data);

      sessionStorage.setItem("code-review-result", JSON.stringify(data));

      setStatus("completed");

      setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
    } catch (err) {
      setStatus("error");

      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <div className="min-h-screen bg-[#090d14] text-slate-200">
      <main className="mx-auto max-w-[1700px] px-5 py-10">
        {/* PAGE HEADER */}

        <div className="mb-8 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/[0.08]">
            <GitPullRequest size={22} className="text-emerald-400" />
          </div>

          <div>
            <h1 className="text-2xl font-semibold text-white">Code Review</h1>

            <p className="mt-1 text-sm text-slate-500">
              Review GitHub pull requests using AI analysis.
            </p>
          </div>
        </div>

        {/* REVIEW FORM */}

        <section className="rounded-2xl border border-white/[0.08] bg-[#0d121b]">
          <div className="border-b border-white/[0.07] p-5">
            <h2 className="text-sm font-semibold text-white">
              Review a Pull Request
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Enter a GitHub repository and pull request number.
            </p>
          </div>

          <div className="grid gap-4 p-5 lg:grid-cols-[1fr_200px_auto]">
            <div>
              <label className="mb-2 block text-xs text-slate-400">
                Repository
              </label>

              <input
                value={repository}
                onChange={(event) => setRepository(event.target.value)}
                placeholder="owner/repository"
                className="w-full rounded-lg border border-white/[0.08] bg-[#090d14] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-500/40"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs text-slate-400">
                PR Number
              </label>

              <input
                value={prNumber}
                onChange={(event) => setPrNumber(event.target.value)}
                placeholder="1"
                type="number"
                className="w-full rounded-lg border border-white/[0.08] bg-[#090d14] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-500/40"
              />
            </div>

            <button
              type="button"
              onClick={handleStartReview}
              disabled={status === "loading"}
              className="self-end rounded-lg border border-emerald-500/20 bg-emerald-500/[0.1] px-6 py-3 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/[0.16] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status === "loading" ? "Reviewing..." : "Start Review"}
            </button>
          </div>

          {error && (
            <div className="mx-5 mb-5 rounded-lg border border-red-500/20 bg-red-500/[0.06] px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}
        </section>

        {/* RESULTS */}

        {review && (
          <div ref={resultsRef} className="mt-9 space-y-6">
            {/* REVIEW SUMMARY */}

            <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0d121b]">
              <div className="flex flex-col gap-5 border-b border-white/[0.07] p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/[0.08]">
                    <GitPullRequest size={20} className="text-emerald-400" />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-lg font-semibold text-white">
                        {pr?.title || "Code review"}
                      </h2>

                      <span className="rounded-full border border-emerald-500/20 bg-emerald-500/[0.08] px-2.5 py-1 text-xs font-medium text-emerald-300">
                        {pr?.state || "open"}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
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

                      <span>•</span>

                      <span>{totalFiles} files changed</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {pr?.url && (
                    <a
                      href={pr.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 rounded-lg border border-white/[0.1] px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/[0.05]"
                    >
                      <ExternalLink size={14} />
                      Open GitHub
                    </a>
                  )}

                  <span
                    className={`rounded-lg border px-4 py-2.5 text-xs font-semibold ${riskClasses(
                      normalizedReview.riskLevel,
                    )}`}
                  >
                    {(normalizedReview.riskLevel || "medium").toUpperCase()}{" "}
                    RISK
                  </span>
                </div>
              </div>

              {/* COUNTS */}

              <div className="grid grid-cols-2 border-b border-white/[0.07] lg:grid-cols-4">
                <div className="border-b border-r border-white/[0.07] p-5 lg:border-b-0">
                  <p className="text-xs text-slate-500">Critical</p>

                  <p className="mt-2 text-2xl font-semibold text-red-300">
                    {counts.critical}
                  </p>
                </div>

                <div className="border-b border-white/[0.07] p-5 lg:border-b-0 lg:border-r">
                  <p className="text-xs text-slate-500">High</p>

                  <p className="mt-2 text-2xl font-semibold text-orange-300">
                    {counts.high}
                  </p>
                </div>

                <div className="border-r border-white/[0.07] p-5">
                  <p className="text-xs text-slate-500">Medium</p>

                  <p className="mt-2 text-2xl font-semibold text-yellow-300">
                    {counts.medium}
                  </p>
                </div>

                <div className="p-5">
                  <p className="text-xs text-slate-500">Low</p>

                  <p className="mt-2 text-2xl font-semibold text-blue-300">
                    {counts.low}
                  </p>
                </div>
              </div>

              <div className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Summary
                </p>

                <p className="mt-3 max-w-5xl text-sm leading-7 text-slate-300">
                  {normalizedReview.summary ||
                    "The pull request was reviewed successfully."}
                </p>
              </div>
            </section>

            {/* BUILD + TEST */}

            <div className="grid gap-6 lg:grid-cols-2">
              {/* BUILD */}

              {buildValidation && (
                <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                  <div className="flex items-start gap-3 border-b border-white/[0.07] p-5">
                    {buildValidation.status === "passed" ? (
                      <CheckCircle2 size={20} className="text-emerald-400" />
                    ) : (
                      <XCircle size={20} className="text-red-400" />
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
                        className={`rounded-md border px-3 py-1 text-xs font-medium ${
                          buildValidation.status === "passed"
                            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                            : "border-red-500/20 bg-red-500/10 text-red-300"
                        }`}
                      >
                        {buildValidation.status}
                      </span>

                      <span className="text-xs text-slate-500">
                        {formatDuration(buildValidation.durationMs)}
                      </span>
                    </div>

                    <div className="mt-4 rounded-lg border border-white/[0.06] bg-[#090d14] p-4 font-mono text-xs text-slate-300">
                      $ {buildValidation.command}
                    </div>

                    {(buildValidation.output || buildValidation.error) && (
                      <pre className="mt-4 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-[#090d14] p-4 text-xs text-slate-400">
                        {buildValidation.output || buildValidation.error}
                      </pre>
                    )}
                  </div>
                </section>
              )}

              {/* TEST */}

              {testValidation && (
                <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                  <div className="flex items-start gap-3 border-b border-white/[0.07] p-5">
                    <Info size={20} className="text-blue-400" />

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
                        className={`rounded-md border px-3 py-1 text-xs font-medium ${
                          testValidation.status === "passed"
                            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                            : testValidation.status === "failed"
                              ? "border-red-500/20 bg-red-500/10 text-red-300"
                              : "border-white/[0.08] bg-white/[0.04] text-slate-400"
                        }`}
                      >
                        {testValidation.status}
                      </span>

                      <span className="text-xs text-slate-500">
                        {formatDuration(testValidation.durationMs)}
                      </span>
                    </div>

                    <div className="mt-4 rounded-lg border border-white/[0.06] bg-[#090d14] p-4 font-mono text-xs text-slate-300">
                      $ {testValidation.command}
                    </div>

                    {testValidation.testScript && (
                      <p className="mt-3 text-xs text-slate-500">
                        Script: {testValidation.testScript}
                      </p>
                    )}

                    {(testValidation.output || testValidation.error) && (
                      <pre className="mt-4 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-[#090d14] p-4 text-xs text-slate-400">
                        {testValidation.output || testValidation.error}
                      </pre>
                    )}
                  </div>
                </section>
              )}
            </div>

            {/* WALKTHROUGH */}

            {normalizedReview.walkthrough && (
              <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                <div className="flex items-center gap-3 border-b border-white/[0.07] p-5">
                  <Layers3 size={20} className="text-violet-400" />

                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Walkthrough
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Overview of the changes in this pull request.
                    </p>
                  </div>
                </div>

                <div className="prose prose-invert max-w-none p-5 prose-p:text-slate-300 prose-li:text-slate-300">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {normalizedReview.walkthrough}
                  </ReactMarkdown>
                </div>
              </section>
            )}

            {/* ALL REVIEWED FILES */}

            <section className="min-h-[650px] rounded-xl border border-white/[0.08] bg-[#0d121b]">
              {/* FOLDER SCREEN */}

              {reviewedFilesPhase !== "tree" && (
                <div className="flex min-h-[650px] flex-col p-5">
                  <div className="flex items-center gap-3 border-b border-white/[0.07] pb-5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10">
                      <FolderOpen size={19} className="text-emerald-400" />
                    </div>

                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        All Reviewed Files
                      </h2>

                      <p className="mt-1 text-xs text-slate-500">
                        Browse every file reviewed in this pull request.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 rounded-xl border border-white/[0.07] bg-[#080d15] p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Total Reviewed Files
                    </p>

                    <p className="mt-2 text-3xl font-semibold text-white">
                      {allFiles.length}
                    </p>
                  </div>

                  <div className="flex flex-1 items-center justify-center">
                    <div className="relative flex flex-col items-center">
                      <motion.button
                        type="button"
                        onClick={handleReviewedFilesClick}
                        animate={
                          reviewedFilesPhase === "bursting"
                            ? {
                                scale: [1, 1.15, 0],

                                opacity: [1, 1, 0],
                              }
                            : {
                                scale: 1,
                                opacity: 1,
                              }
                        }
                        transition={{
                          duration: 0.6,
                          ease: "easeInOut",
                        }}
                        className="relative z-10 flex h-24 w-24 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#080d15] transition hover:border-emerald-400/30 hover:bg-emerald-500/[0.04]"
                      >
                        <Folder size={44} className="text-emerald-400" />
                      </motion.button>

                      {reviewedFilesPhase === "idle" && (
                        <p className="mt-4 text-xs text-slate-500">
                          Click the folder to reveal all reviewed files
                        </p>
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
                                initial={{
                                  x: 0,
                                  y: 0,
                                  opacity: 0,
                                  scale: 0.5,
                                }}
                                animate={{
                                  x: Math.cos(angle) * distance,

                                  y: Math.sin(angle) * distance,

                                  opacity: [0, 1, 0],

                                  scale: 1,
                                }}
                                transition={{
                                  duration: 0.8,
                                  ease: "easeOut",
                                }}
                                className="pointer-events-none absolute left-1/2 top-1/2 flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0d121b]"
                              >
                                <FileCode2
                                  size={16}
                                  className="text-slate-400"
                                />
                              </motion.div>
                            );
                          })}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              )}

              {/* COMPLETE FILE TREE */}

              {reviewedFilesPhase === "tree" && (
                <motion.div
                  initial={{
                    opacity: 0,
                    y: 12,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                  }}
                  transition={{
                    duration: 0.4,
                  }}
                >
                  <div className="flex items-center justify-between border-b border-white/[0.07] p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10">
                        <FolderOpen size={19} className="text-emerald-400" />
                      </div>

                      <div>
                        <h2 className="text-sm font-semibold text-white">
                          All Reviewed Files
                        </h2>

                        <p className="mt-1 text-xs text-slate-500">
                          {allFiles.length} files reviewed in this pull request.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setReviewedFilesPhase("idle");

                        setSelectedFile(null);
                      }}
                      className="rounded-md border border-white/10 px-3 py-1.5 text-xs text-slate-400 transition hover:bg-white/[0.05] hover:text-white"
                    >
                      Close
                    </button>
                  </div>

                  <div className="grid min-h-[600px] lg:grid-cols-[340px_1fr]">
                    {/* FILE TREE */}

                    <div className="border-b border-white/[0.07] lg:border-b-0 lg:border-r">
                      <div className="border-b border-white/[0.07] px-4 py-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          File Tree
                        </p>

                        <p className="mt-1 text-[11px] text-slate-600">
                          {allFiles.length} files reviewed
                        </p>
                      </div>

                      <div className="max-h-[650px] overflow-y-auto p-2">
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

                    {/* SELECTED FILE */}

                    {/* SELECTED FILE */}

                    <div className="flex min-h-[500px] flex-col">
                      {!selectedFile ? (
                        <div className="flex flex-1 items-center justify-center p-10 text-center">
                          <div>
                            <FileCode2
                              size={40}
                              className="mx-auto text-slate-600"
                            />

                            <p className="mt-4 text-sm text-slate-500">
                              Select a file from the file tree.
                            </p>

                            <p className="mt-1 text-xs text-slate-600">
                              Review findings and suggestions will appear here.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex-1 overflow-y-auto p-8">
                          {(() => {
                            const fileFindings = selectedFileFindings;

                            const firstFinding = fileFindings[0];

                            const githubUrl = getGitHubFileUrl(
                              selectedFile,
                              firstFinding?.line,
                            );

                            return (
                              <div className="mx-auto w-full max-w-6xl">
                                {/* FILE HEADER */}

                                <div className="flex flex-col gap-5 border-b border-white/[0.07] pb-6 sm:flex-row sm:items-start sm:justify-between">
                                  <div className="flex items-start gap-4">
                                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/[0.08]">
                                      <File
                                        size={25}
                                        className="text-emerald-400"
                                      />
                                    </div>

                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                        Selected File
                                      </p>

                                      <h3 className="mt-2 break-all font-mono text-base font-semibold text-white">
                                        {selectedFile}
                                      </h3>

                                      <p className="mt-3 text-sm text-slate-500">
                                        This file was included in the pull
                                        request review.
                                      </p>
                                    </div>
                                  </div>

                                  {githubUrl && (
                                    <a
                                      href={githubUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="flex shrink-0 items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-emerald-500/30 hover:bg-emerald-500/[0.06] hover:text-emerald-300"
                                    >
                                      <ExternalLink size={15} />
                                      Open in GitHub
                                    </a>
                                  )}
                                </div>

                                {/* FINDINGS HEADER */}

                                <div className="mt-8 flex items-center justify-between">
                                  <div>
                                    <h3 className="text-base font-semibold text-white">
                                      Review Findings
                                    </h3>

                                    <p className="mt-1 text-xs text-slate-500">
                                      Issues and suggestions related to this
                                      file.
                                    </p>
                                  </div>

                                  <span className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-400">
                                    {fileFindings.length}{" "}
                                    {fileFindings.length === 1
                                      ? "finding"
                                      : "findings"}
                                  </span>
                                </div>

                                {/* NO FINDINGS */}

                                {fileFindings.length === 0 && (
                                  <div className="mt-5 rounded-xl border border-emerald-500/10 bg-emerald-500/[0.03] p-6">
                                    <div className="flex items-center gap-3">
                                      <CheckCircle2
                                        size={20}
                                        className="text-emerald-400"
                                      />

                                      <div>
                                        <p className="text-sm font-medium text-slate-200">
                                          No issues found
                                        </p>

                                        <p className="mt-1 text-xs text-slate-500">
                                          No review findings were reported for
                                          this file.
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* FINDINGS */}

                                {fileFindings.length > 0 && (
                                  <div className="mt-5 space-y-5">
                                    {fileFindings.map((finding, index) => {
                                      const findingGitHubUrl = getGitHubFileUrl(
                                        selectedFile,
                                        finding.line,
                                      );

                                      return (
                                        <div
                                          key={`${finding.title}-${finding.line}-${index}`}
                                          className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#090d14]"
                                        >
                                          {/* FINDING TOP */}

                                          <div className="flex flex-col gap-4 border-b border-white/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between">
                                            <div className="flex flex-wrap items-center gap-3">
                                              <span
                                                className={`rounded-md border px-3 py-1 text-xs font-semibold ${riskClasses(
                                                  finding.severity,
                                                )}`}
                                              >
                                                {(
                                                  finding.severity || "medium"
                                                ).toUpperCase()}
                                              </span>

                                              {finding.category && (
                                                <span className="text-xs text-slate-500">
                                                  {finding.category}
                                                </span>
                                              )}

                                              {finding.line && (
                                                <span className="font-mono text-xs text-slate-500">
                                                  Line {finding.line}
                                                </span>
                                              )}
                                            </div>

                                            {findingGitHubUrl && (
                                              <a
                                                href={findingGitHubUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="flex items-center gap-2 text-xs font-medium text-emerald-400 transition hover:text-emerald-300"
                                              >
                                                <ExternalLink size={14} />
                                                View highlighted line
                                              </a>
                                            )}
                                          </div>

                                          {/* TITLE */}

                                          <div className="p-5">
                                            <h4 className="text-base font-semibold text-white">
                                              {finding.title ||
                                                "Review finding"}
                                            </h4>
                                            {/* HIGHLIGHTED CODE */}

                                            {finding.code &&
                                              finding.code.length > 0 && (
                                                <div className="mt-6 overflow-hidden rounded-xl border border-red-500/30 bg-[#080c12]">
                                                  <div className="flex items-center justify-between border-b border-red-500/20 bg-red-500/[0.05] px-4 py-3">
                                                    <p className="text-xs font-semibold uppercase tracking-wider text-red-400">
                                                      Highlighted Code
                                                    </p>

                                                    <span className="text-xs text-slate-500">
                                                      Line {finding.line}
                                                    </span>
                                                  </div>

                                                  <div className="overflow-x-auto font-mono text-xs">
                                                    {finding.code.map(
                                                      (codeLine, index) => {
                                                        const lineNumber =
                                                          (finding.codeStartLine ??
                                                            1) + index;

                                                        const isProblemLine =
                                                          lineNumber ===
                                                          finding.line;

                                                        return (
                                                          <div
                                                            key={`${lineNumber}-${index}`}
                                                            className={`flex min-w-max border-l-2 ${
                                                              isProblemLine
                                                                ? "border-red-500 bg-red-500/20"
                                                                : "border-transparent"
                                                            }`}
                                                          >
                                                            {/* Line number */}
                                                            <span
                                                              className={`w-14 shrink-0 select-none border-r border-white/5 px-4 py-2 text-right ${
                                                                isProblemLine
                                                                  ? "bg-red-500/10 text-red-300"
                                                                  : "text-slate-600"
                                                              }`}
                                                            >
                                                              {lineNumber}
                                                            </span>

                                                            {/* Code */}
                                                            <pre
                                                              className={`m-0 flex-1 whitespace-pre px-4 py-2 ${
                                                                isProblemLine
                                                                  ? "text-red-200"
                                                                  : "text-slate-300"
                                                              }`}
                                                            >
                                                              {codeLine || " "}
                                                            </pre>
                                                          </div>
                                                        );
                                                      },
                                                    )}
                                                  </div>
                                                </div>
                                              )}
                                            {/* PROBLEM */}

                                            {(finding.problem ||
                                              finding.description) && (
                                              <div className="mt-6">
                                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                                  Problem
                                                </p>

                                                <p className="mt-3 text-sm leading-7 text-slate-300">
                                                  {finding.problem ||
                                                    finding.description}
                                                </p>
                                              </div>
                                            )}

                                            {/* WHY IT MATTERS */}

                                            {finding.why_it_matters && (
                                              <div className="mt-6">
                                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                                  Why It Matters
                                                </p>

                                                <p className="mt-3 text-sm leading-7 text-slate-300">
                                                  {finding.why_it_matters}
                                                </p>
                                              </div>
                                            )}

                                            {/* IMPACT */}

                                            {finding.impact && (
                                              <div className="mt-6">
                                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                                  Impact
                                                </p>

                                                <p className="mt-3 text-sm leading-7 text-slate-300">
                                                  {finding.impact}
                                                </p>
                                              </div>
                                            )}

                                            {/* SUGGESTED FIX */}

                                            {(finding.suggested_fix ||
                                              finding.suggestion) && (
                                              <div className="mt-6 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-5">
                                                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                                                  Suggested Fix
                                                </p>

                                                <p className="mt-3 text-sm leading-7 text-slate-200">
                                                  {finding.suggested_fix ||
                                                    finding.suggestion}
                                                </p>
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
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
            </section>

            {/* REPOSITORY IMPACT */}

            {/* REPOSITORY IMPACT */}

            {repositoryImpacts.length > 0 && (
              <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
                  {/* Left Side */}
                  <div className="flex items-start gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-orange-500/20 bg-orange-500/10">
                      <GitBranch size={20} className="text-orange-400" />
                    </div>

                    <div>
                      <h2 className="text-base font-semibold text-white">
                        Repository Impact
                      </h2>

                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        Analyze how changed files affect the rest of the
                        repository.
                      </p>

                      <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-slate-500">
                        <span>{repositoryImpacts.length} changed files</span>

                        <span>{relationCount} relationships</span>

                        <span>
                          {
                            repositoryImpacts.filter(
                              (impact) =>
                                impact.impactLevel === "critical" ||
                                impact.impactLevel === "high",
                            ).length
                          }{" "}
                          high impact
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Open Button */}
                  <button
                    type="button"
                    onClick={() => {
                      sessionStorage.setItem(
                        "repository-impact-data",
                        JSON.stringify(repositoryImpacts),
                      );

                      router.push("/code-review/repository-impact");
                    }}
                    className="flex shrink-0 items-center justify-center gap-2 rounded-lg border border-orange-500/20 bg-orange-500/10 px-4 py-2.5 text-sm font-medium text-orange-300 transition hover:bg-orange-500/20"
                  >
                    <GitBranch size={16} />
                    Open Repository Impact
                    <ChevronRight size={16} />
                  </button>
                </div>
              </section>
            )}

            {/* DEPENDENCY GRAPH - RESTORED */}

            {/* DEPENDENCY GRAPH */}

            {dependencyGraph && (
              <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
                  {/* Left side */}
                  <div className="flex items-start gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10">
                      <Network size={20} className="text-violet-400" />
                    </div>

                    <div>
                      <h2 className="text-base font-semibold text-white">
                        Dependency Graph
                      </h2>

                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        Visualize relationships between files and repository
                        components.
                      </p>

                      <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-slate-500">
                        <span>{dependencyGraph.nodes?.length ?? 0} nodes</span>

                        <span>
                          {dependencyGraph.edges?.length ?? 0} relationships
                        </span>

                        <span>
                          {dependencyGraph.circularDependencies?.length ?? 0}{" "}
                          circular dependencies
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Show Graph Button */}
                  <button
                    type="button"
                    onClick={() => setShowGraph(true)}
                    className="flex shrink-0 items-center justify-center gap-2 rounded-lg border border-violet-500/20 bg-violet-500/10 px-4 py-2.5 text-sm font-medium text-violet-300 transition hover:bg-violet-500/20"
                  >
                    <Network size={16} />
                    Show Dependency Graph
                    <ChevronRight size={16} />
                  </button>
                </div>
              </section>
            )}

            {/* CHANGED AREAS */}

            {normalizedReview.groups && normalizedReview.groups.length > 0 && (
              <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                <div className="flex items-center gap-3 border-b border-white/[0.07] p-5">
                  <Layers3 size={20} className="text-violet-400" />

                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Changed Areas
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Files grouped by the areas affected by this pull request.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 p-5 lg:grid-cols-2">
                  {normalizedReview.groups.map((group) => (
                    <div
                      key={group.name}
                      className="rounded-xl border border-white/[0.07] bg-[#090d14] p-5"
                    >
                      <h3 className="text-sm font-medium text-white">
                        {group.name}
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        {group.files.length} files
                      </p>

                      <div className="mt-4 space-y-2">
                        {group.files.slice(0, 5).map((file) => (
                          <p
                            key={file}
                            className="truncate font-mono text-xs text-slate-400"
                          >
                            {file}
                          </p>
                        ))}

                        {group.files.length > 5 && (
                          <p className="text-xs text-slate-600">
                            +{group.files.length - 5} more files
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
      {showGraph && dependencyGraph && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm">
          <div className="absolute inset-4 flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#080c12] shadow-2xl">
            {/* Header */}
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0d121b] px-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-violet-500/20 bg-violet-500/10">
                  <Network size={18} className="text-violet-400" />
                </div>

                <div>
                  <p className="text-sm font-semibold text-white">
                    Dependency Graph
                  </p>

                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {dependencyGraph.nodes?.length ?? 0} nodes ·{" "}
                    {dependencyGraph.edges?.length ?? 0} relationships
                  </p>
                </div>
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setShowGraph(false)}
                className="flex items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-xs text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                <X size={15} />
                Close
              </button>
            </div>

            {/* Graph Area */}
            <div className="min-h-0 flex-1">
              <DependencyGraph
                graph={dependencyGraph}
                className="h-full w-full rounded-none border-0"
                isFullscreen={true}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
