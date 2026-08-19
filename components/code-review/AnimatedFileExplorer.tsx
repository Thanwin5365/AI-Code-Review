"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  FileCode2,
  Folder,
  FolderOpen,
} from "lucide-react";
import { useState } from "react";

export type Severity = "critical" | "high" | "medium" | "low";

export type Finding = {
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

type Props = {
  findings: Finding[];
};

type FileItem = {
  name: string;
  path: string;
  findings: Finding[];
};

type FolderItem = {
  name: string;
  files: FileItem[];
};

function getSeverityClasses(severity?: Severity) {
  switch (severity) {
    case "critical":
      return "border-red-500/30 bg-red-500/10 text-red-400";

    case "high":
      return "border-orange-500/30 bg-orange-500/10 text-orange-400";

    case "medium":
      return "border-yellow-500/30 bg-yellow-500/10 text-yellow-400";

    default:
      return "border-blue-500/30 bg-blue-500/10 text-blue-400";
  }
}

function buildFolders(findings: Finding[]): FolderItem[] {
  const fileMap = new Map<string, Finding[]>();

  findings.forEach((finding) => {
    const filePath = finding.file || "Unknown file";

    if (!fileMap.has(filePath)) {
      fileMap.set(filePath, []);
    }

    fileMap.get(filePath)?.push(finding);
  });

  const folderMap = new Map<string, FileItem[]>();

  fileMap.forEach((fileFindings, path) => {
    const parts = path.split("/");
    const fileName = parts.pop() || path;

    const folderName =
      parts.length > 0 ? parts.join("/") : "Root files";

    if (!folderMap.has(folderName)) {
      folderMap.set(folderName, []);
    }

    folderMap.get(folderName)?.push({
      name: fileName,
      path,
      findings: fileFindings,
    });
  });

  return Array.from(folderMap.entries()).map(([name, files]) => ({
    name,
    files,
  }));
}

export default function AnimatedFileExplorer({ findings }: Props) {
  const [opened, setOpened] = useState(false);
  const [openFolders, setOpenFolders] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<FileItem | null>(null);

  const folders = buildFolders(findings);

  function openFolder() {
    setOpened(true);

    setTimeout(() => {
      setOpenFolders(folders.map((folder) => folder.name));
    }, 700);
  }

  return (
    <div className="space-y-8">
      {/* FOLDER ANIMATION */}

      {!opened && (
        <motion.div
          className="flex min-h-[500px] flex-col items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <p className="mb-8 text-sm text-slate-400">
            Click the folder to reveal the reviewed files
          </p>

          <motion.button
            type="button"
            onClick={openFolder}
            className="group flex flex-col items-center"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.95 }}
          >
            <motion.div
              animate={{
                rotate: [0, -2, 2, 0],
              }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
              }}
              className="flex h-40 w-48 items-center justify-center rounded-3xl border border-cyan-400/20 bg-cyan-500/10 shadow-[0_0_60px_rgba(34,211,238,0.12)]"
            >
              <Folder className="h-24 w-24 text-cyan-400 transition group-hover:text-cyan-300" />
            </motion.div>

            <span className="mt-6 text-lg font-medium text-white">
              Reviewed Repository
            </span>

            <span className="mt-1 text-sm text-slate-500">
              {findings.length} findings detected
            </span>
          </motion.button>
        </motion.div>
      )}

      {/* EXPANDED FILE STRUCTURE */}

      {opened && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="grid gap-6 lg:grid-cols-[420px_minmax(0,1fr)]"
        >
          {/* FILE TREE */}

          <div className="rounded-2xl border border-white/10 bg-[#111827]">
            <div className="border-b border-white/10 p-5">
              <div className="flex items-center gap-3">
                <FolderOpen className="text-cyan-400" size={22} />

                <div>
                  <h2 className="font-semibold text-white">
                    Reviewed Files
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Select a file to view its findings
                  </p>
                </div>
              </div>
            </div>

            <div className="max-h-[700px] overflow-y-auto p-3">
              {folders.map((folder, folderIndex) => {
                const isFolderOpen = openFolders.includes(folder.name);

                return (
                  <motion.div
                    key={folder.name}
                    initial={{ opacity: 0, x: -30 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      delay: folderIndex * 0.12,
                    }}
                    className="mb-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOpenFolders((current) =>
                          current.includes(folder.name)
                            ? current.filter(
                                (name) => name !== folder.name,
                              )
                            : [...current, folder.name],
                        );
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-300 transition hover:bg-white/[0.05]"
                    >
                      {isFolderOpen ? (
                        <ChevronDown size={16} />
                      ) : (
                        <ChevronRight size={16} />
                      )}

                      {isFolderOpen ? (
                        <FolderOpen
                          size={17}
                          className="text-cyan-400"
                        />
                      ) : (
                        <Folder
                          size={17}
                          className="text-cyan-400"
                        />
                      )}

                      <span className="truncate">
                        {folder.name}
                      </span>

                      <span className="ml-auto text-xs text-slate-600">
                        {folder.files.length}
                      </span>
                    </button>

                    {isFolderOpen && (
                      <div className="ml-5 border-l border-white/10 pl-2">
                        {folder.files.map((file, fileIndex) => (
                          <motion.button
                            key={file.path}
                            type="button"
                            initial={{
                              opacity: 0,
                              x: -20,
                            }}
                            animate={{
                              opacity: 1,
                              x: 0,
                            }}
                            transition={{
                              delay:
                                folderIndex * 0.1 +
                                fileIndex * 0.06,
                            }}
                            onClick={() =>
                              setSelectedFile(file)
                            }
                            className={`mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                              selectedFile?.path ===
                              file.path
                                ? "bg-cyan-500/10 text-cyan-300"
                                : "text-slate-400 hover:bg-white/[0.05] hover:text-white"
                            }`}
                          >
                            <FileCode2 size={16} />

                            <span className="min-w-0 flex-1 truncate">
                              {file.name}
                            </span>

                            {file.findings.length > 0 && (
                              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-500/15 px-1.5 text-[10px] text-orange-400">
                                {file.findings.length}
                              </span>
                            )}
                          </motion.button>
                        ))}
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* FINDINGS */}

          <div className="min-w-0">
            {!selectedFile && (
              <div className="flex min-h-[500px] items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#111827]/60">
                <div className="text-center">
                  <FileCode2
                    size={42}
                    className="mx-auto mb-4 text-slate-600"
                  />

                  <h3 className="text-lg font-medium text-white">
                    Select a file
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    Choose any file from the structure to see
                    its review findings.
                  </p>
                </div>
              </div>
            )}

            {selectedFile && (
              <motion.div
                key={selectedFile.path}
                initial={{
                  opacity: 0,
                  y: 15,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                className="space-y-5"
              >
                <div className="rounded-2xl border border-white/10 bg-[#111827] p-6">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-cyan-500/10 p-2">
                      <FileCode2
                        size={22}
                        className="text-cyan-400"
                      />
                    </div>

                    <div>
                      <p className="text-xs uppercase tracking-wider text-slate-500">
                        Selected file
                      </p>

                      <h2 className="mt-1 break-all text-xl font-semibold text-white">
                        {selectedFile.path}
                      </h2>

                      <p className="mt-2 text-sm text-slate-400">
                        {selectedFile.findings.length} finding
                        {selectedFile.findings.length !== 1
                          ? "s"
                          : ""}{" "}
                        found in this file
                      </p>
                    </div>
                  </div>
                </div>

                {selectedFile.findings.map(
                  (finding, index) => (
                    <motion.div
                      key={`${selectedFile.path}-${index}`}
                      initial={{
                        opacity: 0,
                        y: 15,
                      }}
                      animate={{
                        opacity: 1,
                        y: 0,
                      }}
                      transition={{
                        delay: index * 0.08,
                      }}
                      className="overflow-hidden rounded-2xl border border-white/10 bg-[#111827]"
                    >
                      <div className="border-b border-white/10 p-5">
                        <div className="flex flex-wrap items-center gap-3">
                          <span
                            className={`rounded-md border px-2.5 py-1 text-xs font-semibold uppercase ${getSeverityClasses(
                              finding.severity,
                            )}`}
                          >
                            {finding.severity || "low"}
                          </span>

                          <span className="text-xs text-slate-500">
                            {finding.category || "review"}
                          </span>

                          {finding.line && (
                            <span className="ml-auto text-xs text-slate-500">
                              Line {finding.line}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-4 text-lg font-semibold text-white">
                          {finding.title ||
                            "Review finding"}
                        </h3>
                      </div>

                      <div className="space-y-6 p-5">
                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-red-400">
                            Problem
                          </p>

                          <p className="leading-7 text-slate-300">
                            {finding.problem ||
                              finding.description ||
                              "No problem description available."}
                          </p>
                        </div>

                        {finding.why_it_matters && (
                          <div>
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
                              Why it matters
                            </p>

                            <p className="leading-7 text-slate-300">
                              {finding.why_it_matters}
                            </p>
                          </div>
                        )}

                        {finding.suggestion && (
                          <div>
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
                              Suggested fix
                            </p>

                            <p className="leading-7 text-slate-300">
                              {finding.suggestion}
                            </p>
                          </div>
                        )}

                        {finding.suggested_fix && (
                          <pre className="overflow-x-auto rounded-xl border border-white/10 bg-black/30 p-4 text-sm leading-6 text-emerald-300">
                            <code>
                              {finding.suggested_fix}
                            </code>
                          </pre>
                        )}
                      </div>
                    </motion.div>
                  ),
                )}
              </motion.div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}