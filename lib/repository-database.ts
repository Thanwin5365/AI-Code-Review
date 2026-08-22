import fs from "fs/promises";
import path from "path";
import type { RepositoryFile } from "@/lib/repository-scanner";

export type RepositoryDatabaseFile = RepositoryFile;

export type RepositorySnapshot = {
  repository: string;
  branch: string;
  commitSha: string;

  scannedAt: string;

  files: RepositoryDatabaseFile[];
};

type RepositoryDatabase = {
  repositories: Record<string, RepositorySnapshot>;
};

const DATABASE_DIRECTORY = path.join(
  process.cwd(),
  "data",
);

const DATABASE_PATH = path.join(
  DATABASE_DIRECTORY,
  "repository-database.json",
);

// --------------------------------------------------
// CREATE DATABASE DIRECTORY
// --------------------------------------------------

async function ensureDatabaseDirectory() {
  await fs.mkdir(DATABASE_DIRECTORY, {
    recursive: true,
  });
}

// --------------------------------------------------
// LOAD DATABASE
// --------------------------------------------------

async function loadDatabase(): Promise<RepositoryDatabase> {
  await ensureDatabaseDirectory();

  try {
    const databaseContent = await fs.readFile(
      DATABASE_PATH,
      "utf8",
    );

    return JSON.parse(databaseContent) as RepositoryDatabase;
  } catch (error: any) {
    if (error.code === "ENOENT") {
      return {
        repositories: {},
      };
    }

    throw error;
  }
}

// --------------------------------------------------
// SAVE DATABASE
// --------------------------------------------------

async function saveDatabase(
  database: RepositoryDatabase,
) {
  await ensureDatabaseDirectory();

  await fs.writeFile(
    DATABASE_PATH,
    JSON.stringify(database, null, 2),
    "utf8",
  );
}

// --------------------------------------------------
// CREATE UNIQUE REPOSITORY KEY
// --------------------------------------------------

function createRepositoryKey(
  repository: string,
  branch: string,
) {
  return `${repository}:${branch}`;
}

// --------------------------------------------------
// GET REPOSITORY SNAPSHOT
// --------------------------------------------------

export async function getRepositorySnapshot(
  repository: string,
  branch: string,
): Promise<RepositorySnapshot | null> {
  const database = await loadDatabase();

  const key = createRepositoryKey(
    repository,
    branch,
  );

  return database.repositories[key] || null;
}

// --------------------------------------------------
// CHECK IF REPOSITORY VERSION EXISTS
// --------------------------------------------------

export async function getCachedRepository(
  repository: string,
  branch: string,
  commitSha: string,
): Promise<RepositorySnapshot | null> {
  const snapshot = await getRepositorySnapshot(
    repository,
    branch,
  );

  if (!snapshot) {
    return null;
  }

  if (snapshot.commitSha !== commitSha) {
    return null;
  }

  return snapshot;
}

// --------------------------------------------------
// SAVE / UPDATE REPOSITORY
// --------------------------------------------------

export async function saveRepositorySnapshot(
  repository: string,
  branch: string,
  commitSha: string,
  files: RepositoryDatabaseFile[],
): Promise<RepositorySnapshot> {
  const database = await loadDatabase();

  const key = createRepositoryKey(
    repository,
    branch,
  );

  const snapshot: RepositorySnapshot = {
    repository,
    branch,
    commitSha,

    scannedAt: new Date().toISOString(),

    files,
  };

  database.repositories[key] = snapshot;

  await saveDatabase(database);

  return snapshot;
}

// --------------------------------------------------
// DELETE REPOSITORY CACHE
// --------------------------------------------------

export async function deleteRepositorySnapshot(
  repository: string,
  branch: string,
) {
  const database = await loadDatabase();

  const key = createRepositoryKey(
    repository,
    branch,
  );

  delete database.repositories[key];

  await saveDatabase(database);
}

// --------------------------------------------------
// GET DATABASE INFORMATION
// --------------------------------------------------

export async function getRepositoryDatabaseInfo() {
  const database = await loadDatabase();

  return Object.values(
    database.repositories,
  ).map((repository) => ({
    repository: repository.repository,

    branch: repository.branch,

    commitSha: repository.commitSha,

    scannedAt: repository.scannedAt,

    files: repository.files.length,
  }));
}
// --------------------------------------------------
// UPDATE REPOSITORY SNAPSHOT
// --------------------------------------------------

export async function updateRepositorySnapshot(
  repository: string,
  branch: string,
  commitSha: string,
  files: RepositoryDatabaseFile[],
): Promise<RepositorySnapshot> {
  const database = await loadDatabase();

  const key = createRepositoryKey(
    repository,
    branch,
  );

  const snapshot: RepositorySnapshot = {
    repository,
    branch,
    commitSha,

    scannedAt: new Date().toISOString(),

    files,
  };

  database.repositories[key] = snapshot;

  await saveDatabase(database);

  return snapshot;
}