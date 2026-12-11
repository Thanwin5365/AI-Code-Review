
"use client";

import { useEffect, useState } from "react";

type GitHubStatus = {
  connected: boolean;
  user: {
    login: string;
    name: string | null;
    avatarUrl: string | null;
  } | null;
};

export default function GitHubConnectButton() {
  const [status, setStatus] = useState<GitHubStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [disconnecting, setDisconnecting] = useState(false);

  async function loadStatus() {
    try {
      const response = await fetch("/api/auth/github/me", {
        cache: "no-store",
      });

      if (!response.ok) throw new Error("Unable to check GitHub status.");

      const data = (await response.json()) as GitHubStatus;
      setStatus(data);
    } catch {
      setStatus({ connected: false, user: null });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  function connectGitHub() {
    window.location.assign("/api/auth/github/login");
  }

  async function disconnectGitHub() {
    setDisconnecting(true);

    try {
      const response = await fetch("/api/auth/github/logout", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Unable to disconnect GitHub.");
      }

      setStatus({ connected: false, user: null });
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Unable to disconnect GitHub.",
      );
    } finally {
      setDisconnecting(false);
    }
  }

  if (loading) {
    return (
      <button disabled className="rounded-lg border px-4 py-2 opacity-60">
        Checking GitHub...
      </button>
    );
  }

  if (status?.connected && status.user) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          {status.user.avatarUrl ? (
            <img
              src={status.user.avatarUrl}
              alt=""
              className="h-8 w-8 rounded-full"
            />
          ) : null}

          <span className="text-sm">
            Connected as <strong>@{status.user.login}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={disconnectGitHub}
          disabled={disconnecting}
          className="rounded-lg border border-red-500/40 px-4 py-2 text-sm text-red-500 disabled:opacity-50"
        >
          {disconnecting ? "Disconnecting..." : "Disconnect"}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={connectGitHub}
      className="rounded-lg bg-black px-5 py-3 text-sm font-semibold text-white hover:bg-gray-800"
    >
      Connect GitHub
    </button>
  );
}
