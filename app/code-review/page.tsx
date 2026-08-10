"use client";

import { useState } from "react";
import {
  GitPullRequest,
  CheckCircle2,
  Circle,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Bug,
  Zap,
  Code2,
  RefreshCw,
  Send,
  FileCode2,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

type ReviewStatus =
  | "idle"
  | "starting"
  | "fetching"
  | "analyzing"
  | "verifying"
  | "completed"
  | "error";

type Finding = {
  id: number;
  type: string;
  severity: string;
  title: string;
  description: string;
  file?: string;
  line?: number;
};

type ReviewResult = {
  summary?: string;
  findings?: Finding[];
  suggestions?: string[];
};

export default function CodeReview() {
  const [repository, setRepository] = useState("");
  const [pullRequest, setPullRequest] = useState("");

  const [status, setStatus] = useState<ReviewStatus>("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ReviewResult | null>(null);

  const [expandedFinding, setExpandedFinding] = useState<number | null>(null);

  const startReview = async () => {
    if (!repository.trim() || !pullRequest.trim()) {
      setError("Please enter the GitHub repository and Pull Request number.");
      return;
    }

    setError("");
    setResult(null);

    try {
      setStatus("starting");

      await delay(500);
      setStatus("fetching");

      /*
       * Existing API:
       *
       * POST /api/code-review
       *
       * We send the repository and PR number.
       */
      const response = await fetch("/api/code-review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          repository: repository.trim(),
          pullRequest: Number(pullRequest),
        }),
      });

      if (!response.ok) {
        let message = "Code review request failed.";

        try {
          const errorData = await response.json();

          message =
            errorData?.error ||
            errorData?.message ||
            message;
        } catch {
          // Keep default message
        }

        throw new Error(message);
      }

      setStatus("analyzing");

      const data = await response.json();

      /*
       * Give the UI time to display the workflow.
       */
      await delay(500);

      setStatus("verifying");

      await delay(500);

      /*
       * Accept different possible response structures
       * from the existing API.
       */
      const reviewData: ReviewResult = {
        summary:
          data?.summary ||
          data?.analysis?.summary ||
          data?.review?.summary ||
          "Code review completed successfully.",

        findings:
          data?.findings ||
          data?.analysis?.findings ||
          data?.review?.findings ||
          [],

        suggestions:
          data?.suggestions ||
          data?.analysis?.suggestions ||
          data?.review?.suggestions ||
          [],
      };

      setResult(reviewData);

      setStatus("completed");
    } catch (err) {
      console.error("CODE REVIEW ERROR:", err);

      setStatus("error");

      setError(
        err instanceof Error
          ? err.message
          : "Unable to process the code review."
      );
    }
  };

  const resetReview = () => {
    setRepository("");
    setPullRequest("");
    setStatus("idle");
    setError("");
    setResult(null);
    setExpandedFinding(null);
  };

  return (
    <main className="min-h-screen bg-[#050914] text-white">

      {/* ================= HEADER ================= */}

      <header className="border-b border-gray-800 bg-[#080D1A]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">

          <div className="flex items-center gap-4">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/10 border border-cyan-500/20">
              <GitPullRequest className="h-6 w-6 text-cyan-400" />
            </div>

            <div>
              <h1 className="text-xl font-bold">
                AI Code Review
              </h1>

              <p className="text-sm text-gray-400">
                Automated Pull Request Analysis
              </p>
            </div>

          </div>

          <div className="flex items-center gap-2 rounded-full border border-green-500/20 bg-green-500/10 px-4 py-2">

            <span className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />

            <span className="text-sm text-green-400">
              Review Engine Online
            </span>

          </div>

        </div>
      </header>


      {/* ================= MAIN ================= */}

      <div className="mx-auto max-w-7xl px-6 py-8">

        {/* ================= INPUT ================= */}

        <section className="rounded-2xl border border-gray-800 bg-[#0B1220] p-6">

          <div className="mb-6 flex items-center gap-3">

            <GitPullRequest className="h-6 w-6 text-gray-300" />

            <div>
              <h2 className="text-lg font-semibold">
                Start a Pull Request Review
              </h2>

              <p className="text-sm text-gray-400">
                Enter the repository and Pull Request you want to review.
              </p>
            </div>

          </div>


          <div className="grid gap-5 md:grid-cols-2">

            {/* Repository */}

            <div>

              <label className="mb-2 block text-sm font-medium text-gray-300">
                GitHub Repository
              </label>

              <input
                type="text"
                value={repository}
                onChange={(e) => setRepository(e.target.value)}
                placeholder="owner/repository"
                disabled={status !== "idle" && status !== "error"}
                className="w-full rounded-xl border border-gray-700 bg-[#111827] px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 disabled:opacity-50"
              />

            </div>


            {/* Pull Request */}

            <div>

              <label className="mb-2 block text-sm font-medium text-gray-300">
                Pull Request Number
              </label>

              <input
                type="number"
                value={pullRequest}
                onChange={(e) => setPullRequest(e.target.value)}
                placeholder="123"
                disabled={status !== "idle" && status !== "error"}
                className="w-full rounded-xl border border-gray-700 bg-[#111827] px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 disabled:opacity-50"
              />

            </div>

          </div>


          {/* Error */}

          {error && (

            <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4">

              <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-400" />

              <div>
                <p className="font-medium text-red-400">
                  Review failed
                </p>

                <p className="mt-1 text-sm text-gray-300">
                  {error}
                </p>
              </div>

            </div>

          )}


          {/* Button */}

          <div className="mt-6 flex gap-3">

            <button
              onClick={startReview}
              disabled={
                status !== "idle" &&
                status !== "error"
              }
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 px-6 py-3 font-semibold text-white transition hover:shadow-lg hover:shadow-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-50"
            >

              {status !== "idle" &&
              status !== "error" ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Reviewing...
                </>
              ) : (
                <>
                  <GitPullRequest className="h-5 w-5" />
                  Start Code Review
                </>
              )}

            </button>


            {(status === "completed" ||
              status === "error") && (

              <button
                onClick={resetReview}
                className="flex items-center gap-2 rounded-xl border border-gray-700 bg-gray-800/50 px-5 py-3 text-sm font-medium text-gray-300 transition hover:bg-gray-800"
              >

                <RefreshCw className="h-4 w-4" />

                New Review

              </button>

            )}

          </div>

        </section>


        {/* ================= WORKFLOW ================= */}

        <section className="mt-8 rounded-2xl border border-gray-800 bg-[#0B1220] p-6">

          <div className="mb-6">

            <h2 className="text-lg font-semibold">
              Review Workflow
            </h2>

            <p className="text-sm text-gray-400">
              Follow the AI code review process in real time.
            </p>

          </div>


          <div className="space-y-4">

            <WorkflowStep
              title="Pull Request Received"
              description="The review request has been received."
              active={status !== "idle"}
              complete={
                status === "fetching" ||
                status === "analyzing" ||
                status === "verifying" ||
                status === "completed"
              }
              loading={status === "starting"}
              icon={<GitPullRequest className="h-5 w-5" />}
            />


            <WorkflowStep
              title="Fetching Repository Changes"
              description="Getting Pull Request files, commits and code changes."
              active={
                status === "fetching" ||
                status === "analyzing" ||
                status === "verifying" ||
                status === "completed"
              }
              complete={
                status === "analyzing" ||
                status === "verifying" ||
                status === "completed"
              }
              loading={status === "fetching"}
              icon={<GitPullRequest className="h-5 w-5" />}
            />


            <WorkflowStep
              title="Code Analysis"
              description="Analyzing bugs, security, performance and code quality."
              active={
                status === "analyzing" ||
                status === "verifying" ||
                status === "completed"
              }
              complete={
                status === "verifying" ||
                status === "completed"
              }
              loading={status === "analyzing"}
              icon={<Code2 className="h-5 w-5" />}
            />


            <WorkflowStep
              title="Verification"
              description="Checking findings and removing potential false positives."
              active={
                status === "verifying" ||
                status === "completed"
              }
              complete={status === "completed"}
              loading={status === "verifying"}
              icon={<ShieldCheck className="h-5 w-5" />}
            />


            <WorkflowStep
              title="Review Completed"
              description="Review results are ready for the developer."
              active={status === "completed"}
              complete={status === "completed"}
              loading={false}
              icon={<CheckCircle2 className="h-5 w-5" />}
            />

          </div>

        </section>


        {/* ================= RESULTS ================= */}

        {status === "completed" && result && (

          <section className="mt-8 rounded-2xl border border-gray-800 bg-[#0B1220] p-6">

            <div className="mb-6 flex items-center gap-3">

              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-500/10">

                <CheckCircle2 className="h-5 w-5 text-green-400" />

              </div>

              <div>

                <h2 className="text-lg font-semibold">
                  Review Results
                </h2>

                <p className="text-sm text-gray-400">
                  AI analysis of the Pull Request
                </p>

              </div>

            </div>


            {/* Summary */}

            {result.summary && (

              <div className="rounded-xl border border-cyan-500/10 bg-[#101B2D] p-5">

                <h3 className="mb-3 font-semibold text-cyan-400">
                  Summary
                </h3>

                <p className="text-sm leading-7 text-gray-300">
                  {result.summary}
                </p>

              </div>

            )}


            {/* Findings */}

            <div className="mt-6">

              <h3 className="mb-4 font-semibold">
                Findings
              </h3>


              {result.findings &&
              result.findings.length > 0 ? (

                <div className="space-y-3">

                  {result.findings.map((finding, index) => (

                    <div
                      key={finding.id ?? index}
                      className="overflow-hidden rounded-xl border border-gray-800 bg-[#101827]"
                    >

                      <button
                        onClick={() =>
                          setExpandedFinding(
                            expandedFinding === index
                              ? null
                              : index
                          )
                        }
                        className="flex w-full items-center gap-4 p-4 text-left"
                      >

                        {expandedFinding === index ? (
                          <ChevronDown className="h-4 w-4 text-gray-400" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-gray-400" />
                        )}


                        <FindingIcon type={finding.type} />


                        <div className="min-w-0 flex-1">

                          <p className="font-medium text-gray-200">
                            {finding.title}
                          </p>

                          <div className="mt-1 flex items-center gap-3 text-xs text-gray-500">

                            {finding.file && (
                              <span className="flex items-center gap-1">
                                <FileCode2 className="h-3 w-3" />
                                {finding.file}
                              </span>
                            )}

                            {finding.line && (
                              <span>
                                Line {finding.line}
                              </span>
                            )}

                          </div>

                        </div>


                        <SeverityBadge
                          severity={finding.severity}
                        />

                      </button>


                      {expandedFinding === index && (

                        <div className="border-t border-gray-800 px-12 py-4">

                          <p className="text-sm leading-6 text-gray-400">
                            {finding.description}
                          </p>

                        </div>

                      )}

                    </div>

                  ))}

                </div>

              ) : (

                <div className="rounded-xl border border-green-500/20 bg-green-500/5 p-5">

                  <div className="flex items-center gap-3">

                    <CheckCircle2 className="h-5 w-5 text-green-400" />

                    <div>

                      <p className="font-medium text-green-400">
                        No issues found
                      </p>

                      <p className="mt-1 text-sm text-gray-400">
                        The AI reviewer did not identify any problems in this Pull Request.
                      </p>

                    </div>

                  </div>

                </div>

              )}

            </div>


            {/* Suggestions */}

            {result.suggestions &&
            result.suggestions.length > 0 && (

              <div className="mt-6">

                <h3 className="mb-4 font-semibold">
                  Suggestions
                </h3>

                <div className="space-y-2">

                  {result.suggestions.map(
                    (suggestion, index) => (

                      <div
                        key={index}
                        className="flex gap-3 rounded-xl border border-gray-800 bg-[#101827] p-4"
                      >

                        <Zap className="mt-0.5 h-4 w-4 flex-shrink-0 text-yellow-400" />

                        <p className="text-sm leading-6 text-gray-300">
                          {suggestion}
                        </p>

                      </div>

                    )
                  )}

                </div>

              </div>

            )}


            {/* GitHub */}

            <div className="mt-8 flex items-center justify-between rounded-xl border border-gray-800 bg-[#101827] p-4">

              <div className="flex items-center gap-3">

                <GitPullRequest className="h-5 w-5 text-gray-300" />

                <div>

                  <p className="text-sm font-medium">
                    Pull Request Review
                  </p>

                  <p className="text-xs text-gray-500">
                    {repository} #{pullRequest}
                  </p>

                </div>

              </div>


              <button
                disabled
                className="flex cursor-not-allowed items-center gap-2 rounded-lg bg-gray-800 px-4 py-2 text-xs text-gray-500"
              >

                <Send className="h-3.5 w-3.5" />

                Post to GitHub

              </button>

            </div>

          </section>

        )}


        {/* ================= ERROR ================= */}

        {status === "error" && (

          <section className="mt-8 rounded-2xl border border-red-500/20 bg-red-500/5 p-6">

            <div className="flex items-center gap-4">

              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10">

                <AlertCircle className="h-5 w-5 text-red-400" />

              </div>

              <div>

                <h3 className="font-semibold text-red-400">
                  Code Review Failed
                </h3>

                <p className="mt-1 text-sm text-gray-400">
                  {error || "The review could not be completed."}
                </p>

              </div>

            </div>

          </section>

        )}

      </div>

    </main>
  );
}


/* ============================================================
   WORKFLOW STEP
============================================================ */

function WorkflowStep({
  title,
  description,
  active,
  complete,
  loading,
  icon,
}: {
  title: string;
  description: string;
  active: boolean;
  complete: boolean;
  loading: boolean;
  icon: React.ReactNode;
}) {
  return (
    <div
      className={`flex items-center gap-4 rounded-xl border p-4 transition ${
        active
          ? "border-cyan-500/20 bg-cyan-500/5"
          : "border-gray-800 bg-[#101827]"
      }`}
    >

      <div
        className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl ${
          complete
            ? "bg-green-500/10 text-green-400"
            : loading
            ? "bg-cyan-500/10 text-cyan-400"
            : "bg-gray-800 text-gray-500"
        }`}
      >

        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : complete ? (
          <CheckCircle2 className="h-5 w-5" />
        ) : (
          icon
        )}

      </div>


      <div className="flex-1">

        <p
          className={`font-medium ${
            active ? "text-white" : "text-gray-500"
          }`}
        >
          {title}
        </p>

        <p className="mt-1 text-xs text-gray-500">
          {description}
        </p>

      </div>


      <div>

        {complete ? (
          <span className="text-xs font-medium text-green-400">
            Complete
          </span>
        ) : loading ? (
          <span className="text-xs font-medium text-cyan-400">
            Processing
          </span>
        ) : (
          <Circle className="h-4 w-4 text-gray-700" />
        )}

      </div>

    </div>
  );
}


/* ============================================================
   FINDING ICON
============================================================ */

function FindingIcon({ type }: { type?: string }) {
  const value = type?.toLowerCase() || "";

  if (value.includes("security")) {
    return (
      <ShieldCheck className="h-5 w-5 text-red-400" />
    );
  }

  if (value.includes("performance")) {
    return (
      <Zap className="h-5 w-5 text-yellow-400" />
    );
  }

  if (value.includes("bug")) {
    return (
      <Bug className="h-5 w-5 text-orange-400" />
    );
  }

  return (
    <Code2 className="h-5 w-5 text-cyan-400" />
  );
}


/* ============================================================
   SEVERITY BADGE
============================================================ */

function SeverityBadge({
  severity,
}: {
  severity?: string;
}) {
  const value = severity?.toLowerCase() || "info";

  let className =
    "border-gray-700 bg-gray-800 text-gray-400";

  if (value.includes("critical")) {
    className =
      "border-red-500/20 bg-red-500/10 text-red-400";
  } else if (value.includes("high")) {
    className =
      "border-orange-500/20 bg-orange-500/10 text-orange-400";
  } else if (value.includes("medium")) {
    className =
      "border-yellow-500/20 bg-yellow-500/10 text-yellow-400";
  } else if (value.includes("low")) {
    className =
      "border-blue-500/20 bg-blue-500/10 text-blue-400";
  }

  return (
    <span
      className={`rounded-full border px-3 py-1 text-[10px] font-semibold uppercase ${className}`}
    >
      {severity || "Info"}
    </span>
  );
}


/* ============================================================
   DELAY
============================================================ */

function delay(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}