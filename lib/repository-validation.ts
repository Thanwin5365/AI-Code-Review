
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import os from "os";
import path from "path";

const execFileAsync = promisify(execFile);

export type ValidationStatus =
  | "passed"
  | "failed"
  | "skipped";

export type BuildValidationResult = {
  status: ValidationStatus;
  command: string;
  durationMs: number;
  output: string;
  error?: string;
};

export type TestValidationResult = {
  status: ValidationStatus;
  command: string;
  durationMs: number;
  output: string;
  error?: string;
  testScript?: string;
};

function getRepositoryUrl(repository: string): string {
  return `https://github.com/${repository}.git`;
}

/**
 * Configure Git authentication without placing the token
 * in the Git command-line arguments.
 *
 * GitHub accepts a token as the password in HTTP Basic auth.
 */
function getGitAuthEnvironment(
  githubToken: string,
): NodeJS.ProcessEnv {
  const credentials = Buffer.from(
    `x-access-token:${githubToken}`,
  ).toString("base64");

  return {
    ...process.env,
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "http.extraheader",
    GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${credentials}`,
    GIT_TERMINAL_PROMPT: "0",
  };
}

async function runCommand(
  command: string,
  args: string[],
  cwd: string,
  timeout = 300_000,
  env?: NodeJS.ProcessEnv,
) {
  try {
    const result = await execFileAsync(
      command,
      args,
      {
        cwd,
        timeout,
        maxBuffer: 10 * 1024 * 1024,
        windowsHide: true,
        env: env ?? process.env,
      },
    );

    return {
      success: true,
      output: [
        result.stdout || "",
        result.stderr || "",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  } catch (error: unknown) {
    const commandError = error as {
      stdout?: string;
      stderr?: string;
      message?: string;
    };

    return {
      success: false,
      output: [
        commandError.stdout || "",
        commandError.stderr || "",
      ]
        .filter(Boolean)
        .join("\n"),
      error:
        commandError.message ||
        "Command execution failed.",
    };
  }
}

async function detectPackageManager(
  repositoryPath: string,
): Promise<"npm" | "pnpm" | "yarn"> {
  try {
    await fs.access(
      path.join(repositoryPath, "pnpm-lock.yaml"),
    );

    return "pnpm";
  } catch {}

  try {
    await fs.access(
      path.join(repositoryPath, "yarn.lock"),
    );

    return "yarn";
  } catch {}

  return "npm";
}

async function installDependencies(
  repositoryPath: string,
  packageManager: "npm" | "pnpm" | "yarn",
) {
  if (packageManager === "pnpm") {
    return runCommand(
      "pnpm",
      ["install", "--frozen-lockfile"],
      repositoryPath,
    );
  }

  if (packageManager === "yarn") {
    return runCommand(
      "yarn",
      ["install", "--frozen-lockfile"],
      repositoryPath,
    );
  }

  try {
    await fs.access(
      path.join(repositoryPath, "package-lock.json"),
    );

    return runCommand(
      "npm",
      ["ci"],
      repositoryPath,
    );
  } catch {
    return runCommand(
      "npm",
      ["install"],
      repositoryPath,
    );
  }
}

function skippedTests(
  reason: string,
): TestValidationResult {
  return {
    status: "skipped",
    command: "test",
    durationMs: 0,
    output: reason,
  };
}

async function runRepositoryTests(
  repositoryPath: string,
  packageManager: "npm" | "pnpm" | "yarn",
): Promise<TestValidationResult> {
  const startedAt = Date.now();

  let packageJson: {
    scripts?: {
      test?: string;
    };
  };

  try {
    const packageJsonPath = path.join(
      repositoryPath,
      "package.json",
    );

    const packageJsonContent = await fs.readFile(
      packageJsonPath,
      "utf-8",
    );

    packageJson = JSON.parse(packageJsonContent);
  } catch {
    return {
      status: "skipped",
      command: "test",
      durationMs: Date.now() - startedAt,
      output:
        "Tests skipped because package.json could not be read.",
    };
  }

  const testScript = packageJson.scripts?.test;

  if (!testScript) {
    return {
      status: "skipped",
      command: "test",
      durationMs: Date.now() - startedAt,
      output:
        "Tests skipped because the repository does not define a test script.",
    };
  }

  let command: string;
  let args: string[];

  if (packageManager === "pnpm") {
    command = "pnpm";
    args = ["test"];
  } else if (packageManager === "yarn") {
    command = "yarn";
    args = ["test"];
  } else {
    command = "npm";
    args = ["test"];
  }

  console.log("Running repository tests...");
  console.log("Test script:", testScript);

  const result = await runCommand(
    command,
    args,
    repositoryPath,
    600_000,
  );

  return {
    status: result.success ? "passed" : "failed",
    command: `${command} ${args.join(" ")}`,
    durationMs: Date.now() - startedAt,
    output: result.output,
    error: result.success
      ? undefined
      : result.error || "Test execution failed.",
    testScript,
  };
}

export async function validateRepositoryBuild(
  repository: string,
  commitSha: string,
  githubToken: string,
): Promise<{
  build: BuildValidationResult;
  tests: TestValidationResult;
}> {
  const startedAt = Date.now();

  const temporaryDirectory = await fs.mkdtemp(
    path.join(os.tmpdir(), "code-review-"),
  );

  const repositoryPath = path.join(
    temporaryDirectory,
    "repository",
  );

  try {
    console.log("========================================");
    console.log("BUILD VALIDATION");
    console.log("========================================");

    console.log("Repository:", repository);
    console.log("Commit:", commitSha);

    if (!githubToken?.trim()) {
      return {
        build: {
          status: "failed",
          command: "git clone",
          durationMs: Date.now() - startedAt,
          output: "",
          error: "GitHub authentication token is missing.",
        },
        tests: skippedTests(
          "Tests skipped because GitHub authentication is missing.",
        ),
      };
    }

    // Prepare authentication for ALL Git network operations.
    const gitEnvironment = getGitAuthEnvironment(githubToken);

    /*
     * STEP 1 - CLONE REPOSITORY
     */

    console.log("Cloning repository...");

    const cloneResult = await runCommand(
      "git",
      [
        "clone",
        "--depth",
        "1",
        "--no-single-branch",
        getRepositoryUrl(repository),
        repositoryPath,
      ],
      temporaryDirectory,
      300_000,
      gitEnvironment,
    );

    if (!cloneResult.success) {
      return {
        build: {
          status: "failed",
          command: "git clone",
          durationMs: Date.now() - startedAt,
          output: cloneResult.output,
          error:
            "Unable to clone repository. Check GitHub access permissions and repository URL.",
        },
        tests: skippedTests(
          "Tests skipped because the repository could not be cloned.",
        ),
      };
    }

    /*
     * STEP 2 - FETCH PR COMMIT
     */

    console.log("Checking out PR commit...");

    const checkoutResult = await runCommand(
      "git",
      [
        "fetch",
        "--depth",
        "1",
        "origin",
        commitSha,
      ],
      repositoryPath,
      300_000,
      gitEnvironment,
    );

    if (!checkoutResult.success) {
      return {
        build: {
          status: "failed",
          command: `git fetch ${commitSha}`,
          durationMs: Date.now() - startedAt,
          output: checkoutResult.output,
          error:
            "Unable to fetch PR commit. The commit may belong to a fork or may not be available from the base repository.",
        },
        tests: skippedTests(
          "Tests skipped because the PR commit could not be fetched.",
        ),
      };
    }

    /*
     * STEP 3 - CHECKOUT EXACT COMMIT
     */

    const checkoutCommitResult = await runCommand(
      "git",
      [
        "checkout",
        "--detach",
        commitSha,
      ],
      repositoryPath,
    );

    if (!checkoutCommitResult.success) {
      return {
        build: {
          status: "failed",
          command: `git checkout ${commitSha}`,
          durationMs: Date.now() - startedAt,
          output: checkoutCommitResult.output,
          error:
            checkoutCommitResult.error ||
            "Unable to checkout PR commit.",
        },
        tests: skippedTests(
          "Tests skipped because the PR commit could not be checked out.",
        ),
      };
    }

    /*
     * STEP 4 - DETECT PACKAGE MANAGER
     */

    const packageManager = await detectPackageManager(
      repositoryPath,
    );

    console.log("Package manager:", packageManager);

    /*
     * STEP 5 - INSTALL DEPENDENCIES
     */

    console.log("Installing dependencies...");

    const installResult = await installDependencies(
      repositoryPath,
      packageManager,
    );

    if (!installResult.success) {
      return {
        build: {
          status: "failed",
          command:
            packageManager === "pnpm"
              ? "pnpm install --frozen-lockfile"
              : packageManager === "yarn"
                ? "yarn install --frozen-lockfile"
                : "npm ci / npm install",
          durationMs: Date.now() - startedAt,
          output: installResult.output,
          error:
            installResult.error ||
            "Dependency installation failed.",
        },
        tests: skippedTests(
          "Tests skipped because dependency installation failed.",
        ),
      };
    }

    /*
     * STEP 6 - RUN PRODUCTION BUILD
     */

    console.log("Running production build...");

    const buildCommand =
      packageManager === "pnpm"
        ? "pnpm"
        : packageManager === "yarn"
          ? "yarn"
          : "npm";

    const buildArgs =
      packageManager === "npm"
        ? ["run", "build"]
        : ["build"];

    const buildResult = await runCommand(
      buildCommand,
      buildArgs,
      repositoryPath,
      600_000,
    );

    const durationMs = Date.now() - startedAt;

    console.log(
      "Build completed:",
      buildResult.success,
    );

    console.log(
      "Build duration:",
      durationMs,
      "ms",
    );

    if (!buildResult.success) {
      return {
        build: {
          status: "failed",
          command: `${buildCommand} ${buildArgs.join(" ")}`,
          durationMs,
          output: buildResult.output,
          error:
            buildResult.error ||
            "Production build failed.",
        },
        tests: skippedTests(
          "Tests skipped because the production build failed.",
        ),
      };
    }

    /*
     * BUILD PASSED
     */

    console.log("Production build passed.");

    const testResult = await runRepositoryTests(
      repositoryPath,
      packageManager,
    );

    console.log(
      "Tests completed:",
      testResult.status,
    );

    return {
      build: {
        status: "passed",
        command: `${buildCommand} ${buildArgs.join(" ")}`,
        durationMs,
        output: buildResult.output,
      },
      tests: testResult,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Build validation failed.";

    return {
      build: {
        status: "failed",
        command: "build validation",
        durationMs: Date.now() - startedAt,
        output: "",
        error: message,
      },
      tests: skippedTests(
        "Tests skipped because build validation failed.",
      ),
    };
  } finally {
    /*
     * CLEANUP
     */

    try {
      await fs.rm(
        temporaryDirectory,
        {
          recursive: true,
          force: true,
        },
      );
    } catch (cleanupError) {
      console.error(
        "Build validation cleanup failed:",
        cleanupError,
      );
    }

    console.log("========================================");
  }
}
