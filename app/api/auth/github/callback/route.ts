
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  saveGitHubSession,
  type GitHubSession,
} from "@/lib/auth/github-session";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const code = searchParams.get("code");
  const returnedState = searchParams.get("state");
  const oauthError = searchParams.get("error");

  const cookieStore = await cookies();
  const savedState = cookieStore.get("github_oauth_state")?.value;

  cookieStore.delete("github_oauth_state");

  const appUrl =
    process.env.GITHUB_CALLBACK_URL?.replace(
      "/api/auth/github/callback",
      "",
    ) || new URL(request.url).origin;

  if (oauthError) {
    return NextResponse.redirect(
      new URL("/code-review?github=denied", appUrl),
    );
  }

  if (
    !code ||
    !returnedState ||
    !savedState ||
    returnedState !== savedState
  ) {
    return NextResponse.redirect(
      new URL("/code-review?github=invalid_state", appUrl),
    );
  }

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  const callbackUrl = process.env.GITHUB_CALLBACK_URL;

  if (!clientId || !clientSecret || !callbackUrl) {
    return NextResponse.json(
      { error: "GitHub OAuth configuration is missing." },
      { status: 500 },
    );
  }

  try {
    const tokenResponse = await fetch(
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
          code,
          redirect_uri: callbackUrl,
        }),
        cache: "no-store",
      },
    );

    const tokenData = await tokenResponse.json();
    console.log("GitHub OAuth token response:", {
  status: tokenResponse.status,
  hasAccessToken: Boolean(tokenData.access_token),
  hasRefreshToken: Boolean(tokenData.refresh_token),
  expiresIn: tokenData.expires_in ?? null,
  refreshTokenExpiresIn:
    tokenData.refresh_token_expires_in ?? null,
  error: tokenData.error ?? null,
  errorDescription: tokenData.error_description ?? null,
});

    if (
      !tokenResponse.ok ||
      !tokenData.access_token ||
      !tokenData.refresh_token
    ) {
      console.error("GitHub token exchange failed:", tokenData.error);

      return NextResponse.redirect(
        new URL("/code-review?github=token_error", appUrl),
      );
    }

    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      cache: "no-store",
    });

    if (!userResponse.ok) {
      throw new Error("Unable to retrieve GitHub user profile.");
    }

    
    const user = await userResponse.json();

// Check whether the connected GitHub account can access the repository
const repoResponse = await fetch(
  "https://api.github.com/repos/Thanwin5365/EmployeeManagementSystem",
  {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  },
);

console.log("GitHub repository permission check:", {
  status: repoResponse.status,
  accessible: repoResponse.ok,
});

// Continue creating the session
const session: GitHubSession = {
  accessToken: tokenData.access_token,
  refreshToken: tokenData.refresh_token,
  accessTokenExpiresAt:
    Date.now() + Number(tokenData.expires_in ?? 0) * 1000,
  refreshTokenExpiresAt:
    Date.now() + Number(tokenData.refresh_token_expires_in ?? 0) * 1000,
  login: user.login,
  name: user.name ?? null,
  avatarUrl: user.avatar_url ?? null,
};

   

    await saveGitHubSession(session);

    return NextResponse.redirect(
      new URL("/code-review?github=connected", appUrl),
    );
  } catch (error) {
    console.error("GitHub OAuth callback error:", error);

    return NextResponse.redirect(
      new URL("/code-review?github=error", appUrl),
    );
  }
}
