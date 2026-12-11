
import { NextResponse } from "next/server";
import { clearGitHubSession } from "@/lib/auth/github-session";

export async function POST() {
  await clearGitHubSession();

  return NextResponse.json({
    success: true,
    message: "GitHub account disconnected.",
  });
}
