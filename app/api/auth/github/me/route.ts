
import { NextResponse } from "next/server";
import { readGitHubSession } from "@/lib/auth/github-session";

export async function GET() {
  const session = await readGitHubSession();

  if (!session) {
    return NextResponse.json({
      connected: false,
      user: null,
    });
  }

  return NextResponse.json({
    connected: true,
    user: {
      login: session.login,
      name: session.name,
      avatarUrl: session.avatarUrl,
    },
  });
}
