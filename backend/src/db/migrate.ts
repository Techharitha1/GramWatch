import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import dotenv from "dotenv";
import type { PoolClient } from "pg";
import { closePool, getPool } from "./pool";

dotenv.config();

const migrationNames = [
  "001_initial_schema.sql",
  "002_gram_panchayats_and_officer_assignments.sql",
  "003_public_works_projects.sql",
  "004_project_expenditure_progress_milestones.sql",
  "005_complaint_project_link.sql",
  "006_allow_hindi_complaint_language.sql",
  "007_project_inspections.sql",
] as const;

async function applyMigrations(): Promise<void> {
  let client: PoolClient | undefined;
  let transactionStarted = false;
  let discardClient = false;
  const appliedMigrations: string[] = [];
  const skippedMigrations: string[] = [];

  try {
    client = await getPool().connect();

    await client.query("BEGIN");
    transactionStarted = true;
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      "gramwatch:schema-migrations",
    ]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS gramwatch_schema_migrations (
        migration_name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    for (const migrationName of migrationNames) {
      const migrationPath = resolve(
        process.cwd(),
        "migrations",
        migrationName,
      );
      const migrationSql = await readFile(migrationPath, "utf8");
      const existingMigration = await client.query(
        "SELECT 1 FROM gramwatch_schema_migrations WHERE migration_name = $1",
        [migrationName],
      );

      if (existingMigration.rowCount) {
        skippedMigrations.push(migrationName);
        continue;
      }

      await client.query(migrationSql);
      await client.query(
        "INSERT INTO gramwatch_schema_migrations (migration_name) VALUES ($1)",
        [migrationName],
      );
      appliedMigrations.push(migrationName);
    }

    await client.query("COMMIT");
    transactionStarted = false;
    for (const migrationName of skippedMigrations) {
      console.log(`Migration ${migrationName} was already applied; skipped.`);
    }
    for (const migrationName of appliedMigrations) {
      console.log(`Applied migration ${migrationName}.`);
    }
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch {
        discardClient = true;
        console.error(
          "Migration rollback failed; inspect the database before retrying.",
        );
      }
    }

    throw error;
  } finally {
    client?.release(discardClient);
    await closePool();
  }
}

void applyMigrations().catch((error: unknown) => {
  if (error instanceof Error && error.message === "DATABASE_URL is required") {
    console.error(
      "Migration not run: DATABASE_URL is required. Set it in backend/.env.",
    );
  } else {
    console.error(
      "Migration failed and was rolled back. Check DATABASE_URL, PostgreSQL availability, and database permissions. Error details are omitted to protect credentials.",
    );
  }

  process.exitCode = 1;
});
