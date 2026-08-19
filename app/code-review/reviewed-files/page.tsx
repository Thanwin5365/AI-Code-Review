"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import FindingDetailPanel from "@/components/code-review/FindingDetailPanel";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  File,
  FileCode2,
  Folder,
  FolderOpen,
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
};

type ChangeGroup = {
  name: string;
  files: string[];
};

type ReviewData = {
  pr?: {
    repository?: string;
    headSha?: string;
  };
  repository?: string;
  review?: {
    findings?: Finding[];
    groups?: ChangeGroup[];
  };
};

type TreeNode = {
  name: string;
  path: string;
  type: "folder" | "file";
  children: TreeNode[];
};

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
      return "text-red-400 bg-red-500/10 border-red-500/20";
    case "high":
      return "text-orange-400 bg-orange-500/10 border-orange-500/20";
    case "medium":
      return "text-yellow-400 bg-yellow-500/10 border-yellow-500/20";
    default:
      return "text-blue-400 bg-blue-500/10 border-blue-500/20";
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
          className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-xs text-slate-400 transition hover:bg-white/[0.04]"
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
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
      className={`flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-xs transition ${
        isSelected
          ? "bg-amber-500/10 text-amber-300"
          : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
      }`}
      style={{ paddingLeft: `${depth * 14 + 26}px` }}
    >
      <File size={13} className="shrink-0" />

      <span className="truncate font-mono">{node.name}</span>

      {count > 0 && (
        <span className="ml-auto flex shrink-0 items-center gap-1 rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-300">
          {count}
        </span>
      )}
    </button>
  );
}

export default function ReviewedFilesPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<"idle" | "bursting" | "tree">("idle");
  const [data, setData] = useState<ReviewData | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem("code-review-result");

    if (stored) {
      try {
        setData(JSON.parse(stored) as ReviewData);
      } catch {
        setData(null);
      }
    }
  }, []);

  const groups = data?.review?.groups || [];

  const allFiles = useMemo(() => {
    const files = new Set<string>();

    for (const group of groups) {
      for (const file of group.files) {
        files.add(file);
      }
    }

    return Array.from(files);
  }, [groups]);

  const findings = data?.review?.findings || [];

  const findingCounts = useMemo(() => {
    const counts = new Map<string, number>();

    for (const finding of findings) {
      if (!finding.file) {
        continue;
      }

      counts.set(finding.file, (counts.get(finding.file) || 0) + 1);
    }

    return counts;
  }, [findings]);

  const tree = useMemo(() => buildTree(allFiles), [allFiles]);

  const fileFindings = useMemo(() => {
    if (!selectedFile) {
      return [];
    }

    return findings
      .filter((finding) => finding.file === selectedFile)
      .sort((a, b) => severityRank(b.severity) - severityRank(a.severity));
  }, [findings, selectedFile]);

  function handleFolderClick() {
    if (phase !== "idle") {
      return;
    }

    setPhase("bursting");

    setTimeout(() => {
      setPhase("tree");
    }, 900);
  }

  function handleSelectFile(path: string) {
    setSelectedFile(path);

    const fileFindingsForPath = findings.filter(
      (finding) => finding.file === path,
    );

    setSelectedFinding(fileFindingsForPath[0] || null);
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090d14] text-slate-200">
        <div className="text-center">
          <p className="text-sm text-slate-400">
            No review data found. Run a review first.
          </p>

          <Link
            href="/code-review"
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-white/10 px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowLeft size={13} />
            Back to code review
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090d14] text-slate-200">
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#090d14]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-5">
          <Link
  href="/code-review"
  className="flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
>
  <ArrowLeft size={16} />
  Back
</Link>
          <div className="h-5 w-px bg-white/10" />

          <p className="text-sm font-semibold text-white">Reviewed files</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-10">
        {phase !== "tree" && (
  <div className="flex min-h-[calc(100vh-8rem)] flex-col">
    {/* CODE REVIEW SUMMARY - TOP */}
    <div className="rounded-2xl border border-white/[0.08] bg-[#0d121b] p-6">
      {/* Header */}
      <div className="flex flex-col gap-5 border-b border-white/[0.07] pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-500/[0.08]">
            <FileCode2 size={24} className="text-emerald-400" />
          </div>

          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-semibold text-white">
                Code review test
              </h1>

              <span className="rounded-full border border-emerald-400/20 bg-emerald-500/[0.08] px-2.5 py-1 text-xs font-medium text-emerald-300">
                open
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
              <span>
                {data?.pr?.repository || data?.repository || "Repository"}
              </span>

              <span>•</span>

              <span>PR #1</span>

              <span>•</span>

              <span>opened by Thanwin5365</span>

              <span>•</span>

              <span>{allFiles.length} files changed</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            className="rounded-lg border border-white/[0.1] px-4 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/[0.05]"
          >
            Open GitHub
          </button>

          <span className="rounded-lg border border-orange-500/30 bg-orange-500/[0.08] px-4 py-3 text-sm font-semibold text-orange-300">
            HIGH RISK
          </span>
        </div>
      </div>

      {/* Severity Counts */}
      <div className="mt-5 grid grid-cols-2 overflow-hidden rounded-xl border border-white/[0.07] lg:grid-cols-4">
        <div className="border-b border-white/[0.07] p-5 lg:border-b-0 lg:border-r">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Critical
          </p>

          <p className="mt-2 text-3xl font-semibold text-red-300">
            {findings.filter(
              (finding) => finding.severity === "critical",
            ).length}
          </p>
        </div>

        <div className="border-b border-l border-white/[0.07] p-5 lg:border-b-0 lg:border-l-0 lg:border-r">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            High
          </p>

          <p className="mt-2 text-3xl font-semibold text-orange-300">
            {findings.filter(
              (finding) => finding.severity === "high",
            ).length}
          </p>
        </div>

        <div className="border-b border-white/[0.07] p-5 lg:border-b-0 lg:border-r">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Medium
          </p>

          <p className="mt-2 text-3xl font-semibold text-yellow-300">
            {findings.filter(
              (finding) => finding.severity === "medium",
            ).length}
          </p>
        </div>

        <div className="border-l border-white/[0.07] p-5 lg:border-l-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Low
          </p>

          <p className="mt-2 text-3xl font-semibold text-blue-300">
            {findings.filter(
              (finding) => finding.severity === "low",
            ).length}
          </p>
        </div>
      </div>

      {/* Summary */}
      <div className="mt-5 rounded-xl border border-white/[0.07] p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Summary
        </p>

        <p className="mt-4 max-w-5xl text-base leading-8 text-slate-300">
          This PR adds various AI-powered features including AI interview
          preparation, document and resume intelligence analysis, automated
          GitHub code review endpoints, and interactive chat interfaces.
        </p>
      </div>
    </div>

    {/* EMPTY SPACE + FOLDER AT BOTTOM */}
    <div className="flex flex-1 flex-col items-center justify-end pb-10 pt-20">
      <motion.button
        type="button"
        onClick={handleFolderClick}
        animate={
          phase === "bursting"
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
        className="flex h-24 w-24 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0d121b] transition hover:border-emerald-400/30 hover:bg-emerald-500/[0.04]"
      >
        <Folder size={44} className="text-emerald-400" />
      </motion.button>

      {phase === "idle" && (
        <p className="mt-4 text-xs text-slate-500">
          Click the folder to reveal the file tree
        </p>
      )}

      <AnimatePresence>
        {phase === "bursting" &&
          allFiles.slice(0, 10).map((file, index) => {
            const angle = (index / 10) * Math.PI * 2;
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
                className="pointer-events-none absolute flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0d121b]"
              >
                <FileCode2 size={16} className="text-slate-400" />
              </motion.div>
            );
          })}
      </AnimatePresence>
    </div>
  </div>
)}

        {phase === "tree" && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="grid gap-5 lg:grid-cols-[300px_1fr]"
          >
            <div className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
              <div className="border-b border-white/[0.07] px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  File tree
                </p>

                <p className="mt-1 text-[11px] text-slate-600">
                  {allFiles.length} files reviewed
                </p>
              </div>

              <div className="max-h-[70vh] overflow-y-auto p-2">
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

            {!selectedFile ? (
              <div className="flex items-center justify-center rounded-xl border border-white/[0.08] bg-[#0d121b] p-10">
                <p className="text-sm text-slate-500">
                  Select a file to see its findings.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 lg:grid-cols-[minmax(280px,0.9fr)_minmax(360px,1.1fr)]">
                <div className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                  <div className="border-b border-white/[0.07] px-4 py-3">
                    <p className="truncate font-mono text-xs text-white">
                      {selectedFile}
                    </p>

                    <p className="mt-1 text-[11px] text-slate-500">
                      {fileFindings.length} finding
                      {fileFindings.length === 1 ? "" : "s"}, ranked by severity
                    </p>
                  </div>

                  <div className="max-h-[65vh] overflow-y-auto">
                    {fileFindings.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        No findings for this file.
                      </div>
                    ) : (
                      fileFindings.map((finding, index) => {
                        const isSelected = selectedFinding === finding;

                        return (
                          <button
                            key={`${finding.file}-${finding.line}-${index}`}
                            type="button"
                            onClick={() => setSelectedFinding(finding)}
                            className={`w-full border-b border-white/[0.06] p-4 text-left transition ${
                              isSelected
                                ? "bg-white/[0.045]"
                                : "hover:bg-white/[0.025]"
                            }`}
                          >
                            <div className="flex gap-2.5">
                              <span
                                className={`mt-1 block h-2.5 w-2.5 shrink-0 rounded-full ${severityDot(
                                  finding.severity,
                                )}`}
                              />

                              <div className="min-w-0 flex-1">
                                <span
                                  className={`rounded-md border px-2 py-0.5 text-[9px] font-semibold ${severityStyles(
                                    finding.severity,
                                  )}`}
                                >
                                  {(finding.severity || "low").toUpperCase()}
                                </span>

                                <p className="mt-2 text-sm font-medium text-white">
                                  {finding.title || "Code review finding"}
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
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#0d121b]">
                  <FindingDetailPanel
                    finding={selectedFinding}
                    repository={data?.pr?.repository || data?.repository || ""}
                    commitSha={data?.pr?.headSha || ""}
                  />
                </div>
              </div>
            )}
          </motion.div>
        )}
      </main>
    </div>
  );
}
