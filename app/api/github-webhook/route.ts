import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { POST as codeReviewPOST } from "@/app/api/code-review/route";

function verifyGithubSignature(
  payload: string,
  signature: string | null,
  secret: string,
) {
  if (!signature) {
    return false;
  }

  const expectedSignature =
    "sha256=" +
    crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");

  if (signature.length !== expectedSignature.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature),
  );
}

export async function POST(request: Request) {
  try {
    console.log("========== GITHUB WEBHOOK START ==========");

    const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;

    if (!webhookSecret) {
      return NextResponse.json(
        {
          success: false,
          error: "GITHUB_WEBHOOK_SECRET is not configured.",
        },
        { status: 500 },
      );
    }

    const payload = await request.text();

    const signature = request.headers.get(
      "x-hub-signature-256",
    );

    if (!verifyGithubSignature(payload, signature, webhookSecret)) {
      console.error("Invalid GitHub webhook signature.");

      return NextResponse.json(
        {
          success: false,
          error: "Invalid webhook signature.",
        },
        { status: 401 },
      );
    }

    const event = request.headers.get("x-github-event");

    console.log("GitHub event:", event);

    const githubPayload = JSON.parse(payload);

    if (event !== "pull_request") {
      console.log("Ignoring event:", event);

      return NextResponse.json({
        success: true,
        ignored: true,
        message: `Event '${event}' is not a pull_request event.`,
      });
    }

    const action = githubPayload.action;

    console.log("Pull Request action:", action);

    const supportedActions = [
      "opened",
      "synchronize",
      "reopened",
    ];

    if (!supportedActions.includes(action)) {
      console.log("Ignoring PR action:", action);

      return NextResponse.json({
        success: true,
        ignored: true,
        message: `Pull Request action '${action}' is not configured for review.`,
      });
    }

    const repository =
      githubPayload.repository?.full_name;

    const prNumber =
      githubPayload.pull_request?.number;

    if (!repository || !prNumber) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid Pull Request webhook payload.",
        },
        { status: 400 },
      );
    }

    console.log("Repository:", repository);
    console.log("PR Number:", prNumber);

    const reviewRequest = new Request(
      "http://internal/api/code-review",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          repository,
          prNumber,
        }),
      },
    );

    const reviewResponse = await codeReviewPOST(
  new NextRequest(reviewRequest),
);

    const reviewData = await reviewResponse.json();

    console.log(
      "Automatic Code Review status:",
      reviewResponse.status,
    );

    console.log("========== GITHUB WEBHOOK COMPLETE ==========");

    return NextResponse.json(
      {
        success: reviewResponse.ok,
        event,
        action,
        repository,
        prNumber,
        review: reviewData,
      },
      {
        status: reviewResponse.ok ? 200 : 500,
      },
    );
  } catch (error) {
    console.error(
      "GITHUB WEBHOOK ERROR:",
      error,
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unexpected GitHub webhook error.",
      },
      { status: 500 },
    );
  }
}