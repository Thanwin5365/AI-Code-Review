
import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { cookies } from "next/headers";

const SESSION_COOKIE = "alpha_github_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export type GitHubSession = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: number;
  refreshTokenExpiresAt: number;
  login: string;
  name: string | null;
  avatarUrl: string | null;
};

function getEncryptionKey(): Buffer {
  const secret = process.env.GITHUB_SESSION_SECRET;

  if (!secret) {
    throw new Error("GITHUB_SESSION_SECRET is missing.");
  }

  return createHash("sha256").update(secret).digest();
}

function encryptSession(session: GitHubSession): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    iv,
  );

  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(session), "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return Buffer.concat([iv, authTag, encrypted]).toString("base64url");
}

function decryptSession(value: string): GitHubSession | null {
  try {
    const data = Buffer.from(value, "base64url");

    if (data.length < 29) return null;

    const iv = data.subarray(0, 12);
    const authTag = data.subarray(12, 28);
    const encrypted = data.subarray(28);

    const decipher = createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      iv,
    );

    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");

    return JSON.parse(decrypted) as GitHubSession;
  } catch {
    return null;
  }
}

function cookieOptions(maxAge = SESSION_MAX_AGE) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export async function saveGitHubSession(
  session: GitHubSession,
): Promise<void> {
  const cookieStore = await cookies();

  const remainingSeconds = Math.max(
    0,
    Math.floor(
      (session.refreshTokenExpiresAt - Date.now()) / 1000,
    ),
  );

  if (remainingSeconds <= 0) {
    throw new Error("GitHub refresh token has expired.");
  }

  cookieStore.set(
    SESSION_COOKIE,
    encryptSession(session),
    cookieOptions(Math.min(SESSION_MAX_AGE, remainingSeconds)),
  );
}

export async function clearGitHubSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function readGitHubSession(): Promise<GitHubSession | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(SESSION_COOKIE)?.value;

  if (!value) return null;

  const session = decryptSession(value);

  if (!session) {
    await clearGitHubSession();
    return null;
  }

  if (session.refreshTokenExpiresAt <= Date.now()) {
    await clearGitHubSession();
    return null;
  }

  return session;
}

export async function getGitHubAccessToken(): Promise<string> {
  const session = await readGitHubSession();

  if (!session) {
    throw new Error(
      "GitHub is not connected. Connect your GitHub account first.",
    );
  }

  // Refresh the access token five minutes before it expires.
  if (session.accessTokenExpiresAt > Date.now() + 5 * 60 * 1000) {
    return session.accessToken;
  }

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("GitHub OAuth environment variables are missing.");
  }

  const response = await fetch(
    "https://github.com/login/oauth/access_token",
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "refresh_token",
        refresh_token: session.refreshToken,
      }),
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (
    !response.ok ||
    !data.access_token ||
    !data.refresh_token
  ) {
    await clearGitHubSession();
    throw new Error(
      "GitHub session expired. Please connect your GitHub account again.",
    );
  }

  const updatedSession: GitHubSession = {
    ...session,
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    accessTokenExpiresAt:
      Date.now() + Number(data.expires_in ?? 0) * 1000,
    refreshTokenExpiresAt:
      Date.now() +
      Number(data.refresh_token_expires_in ?? 0) * 1000,
  };

  await saveGitHubSession(updatedSession);

  return updatedSession.accessToken;
}
