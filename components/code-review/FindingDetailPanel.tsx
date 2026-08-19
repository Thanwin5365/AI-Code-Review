"use client";

type Finding = {
  severity?: string;
  category?: string;
  title?: string;
  file?: string;
  line?: number;
  problem?: string;

  whyItMatters?: string;
  why_it_matters?: string;

  suggestedFix?: string;
  suggested_fix?: string;

  code?: string | string[];
};

type FindingDetailPanelProps = {
  finding: Finding | null;
  repository?: string;
  commitSha?: string;
};

export default function FindingDetailPanel({
  finding,
  repository,
  commitSha,
}: FindingDetailPanelProps) {
  if (!finding) {
    return (
      <div className="flex h-full items-center justify-center bg-[#0b111b] text-gray-500">
        Select a finding to view details
      </div>
    );
  }

  /* ========================================
     SOURCE CODE
  ======================================== */

  const rawSourceCode = finding.code;

  const sourceCode = Array.isArray(rawSourceCode)
    ? rawSourceCode
    : typeof rawSourceCode === "string"
      ? rawSourceCode.split("\n")
      : [
          `import React from "react";`,
          ``,
          `export default function Example() {`,
          `  const value = "example";`,
          ``,
          `  function processData() {`,
          `    return value;`,
          `  }`,
          ``,
          `  return <div>{value}</div>;`,
          `}`,
        ];

  /* ========================================
     FINDING LINE
  ======================================== */

  const problemLine = finding.line ?? 1;

  /*
    If the backend only sends a small code snippet,
    calculate the line numbers around the actual
    problem line.

    Example:
    Finding line = 149
    Code snippet = 6 lines

    Display:
    146
    147
    148
    149
    150
    151
  */

  const startLine = Math.max(
    1,
    problemLine - Math.floor(sourceCode.length / 2),
  );

  /* ========================================
     FINDING DETAILS
  ======================================== */

  const whyItMatters =
    finding.whyItMatters ||
    finding.why_it_matters ||
    "No impact information available.";

  const suggestedFix =
    finding.suggestedFix ||
    finding.suggested_fix ||
    "No suggested fix available.";

  /* ========================================
     GITHUB URL
  ======================================== */

  let githubUrl = "";

  if (repository && finding.file) {
    let repo = repository.trim();

    // Convert GitHub URL into owner/repository format
    repo = repo
      .replace(/^https?:\/\/github\.com\//, "")
      .replace(/^git@github\.com:/, "")
      .replace(/\.git$/, "")
      .replace(/^\/+/, "")
      .replace(/\/+$/, "");

    // Use commit SHA if available.
    // Otherwise fall back to main.
    const ref = commitSha || "main";

    githubUrl = `https://github.com/${repo}/blob/${ref}/${finding.file}`;

    if (finding.line !== undefined) {
      githubUrl += `#L${finding.line}`;
    }
  }

  return (
    <div className="h-full overflow-y-auto bg-[#0b111b]">
      {/* ========================================
          SOURCE CODE HEADER
      ======================================== */}

      <div className="flex items-start justify-between gap-4 border-b border-[#202938] px-7 py-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-slate-500">
            SOURCE CODE
          </p>

          <h2 className="mt-2 text-xl font-semibold text-white">
            {finding.file || "Unknown file"}
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Line {finding.line ?? "N/A"}
          </p>
        </div>

        {/* OPEN IN GITHUB BUTTON */}

        {githubUrl ? (
          <a
            href={githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-[#2a3545] bg-[#111a27] px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:bg-[#172131]"
          >
            <span>Open in GitHub</span>
            <span className="text-base">↗</span>
          </a>
        ) : (
          <div className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-2.5 text-sm font-medium text-red-400">
            GitHub unavailable
          </div>
        )}
      </div>

      {/* ========================================
          CODE VIEWER
      ======================================== */}

      <div className="border-b border-[#202938] py-4">
        <div className="overflow-x-auto font-mono text-sm">
          {sourceCode.map((codeLine, index) => {
            const lineNumber = startLine + index;

            const isProblemLine =
              finding.line !== undefined && lineNumber === finding.line;

            return (
              <div
                key={index}
                className={`flex min-w-max ${
                  isProblemLine
                    ? "border-l-4 border-red-500 bg-red-950/60"
                    : "border-l-4 border-transparent"
                }`}
              >
                {/* LINE NUMBER */}

                <div
                  className={`w-16 shrink-0 select-none px-4 py-1 text-right ${
                    isProblemLine ? "text-red-300" : "text-slate-600"
                  }`}
                >
                  {lineNumber}
                </div>

                {/* CODE */}

                <pre
                  className={`m-0 flex-1 px-4 py-1 ${
                    isProblemLine ? "text-red-200" : "text-slate-300"
                  }`}
                >
                  {codeLine || " "}
                </pre>
              </div>
            );
          })}
        </div>
      </div>

      {/* ========================================
          FINDING DETAILS
      ======================================== */}

      <div className="space-y-8 px-7 py-7">
        {/* PROBLEM */}

        <section>
          <h3 className="text-xs font-bold tracking-widest text-red-400">
            PROBLEM
          </h3>

          <p className="mt-3 text-[15px] leading-7 text-slate-300">
            {finding.problem || "No problem description available."}
          </p>
        </section>

        {/* WHY IT MATTERS */}

        <section>
          <h3 className="text-xs font-bold tracking-widest text-orange-400">
            WHY IT MATTERS
          </h3>

          <p className="mt-3 text-[15px] leading-7 text-slate-300">
            {whyItMatters}
          </p>
        </section>

        {/* SUGGESTED FIX */}

        <section>
          <h3 className="text-xs font-bold tracking-widest text-emerald-400">
            SUGGESTED FIX
          </h3>

          <div className="mt-3 rounded-xl border border-emerald-900/50 bg-emerald-950/20 p-5">
            <p className="mb-4 text-[15px] leading-7 text-slate-300">
              {suggestedFix}
            </p>

            <div className="rounded-lg border border-emerald-900/40 bg-[#0a1515] px-4 py-3 font-mono text-sm text-emerald-300">
              {suggestedFix}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
