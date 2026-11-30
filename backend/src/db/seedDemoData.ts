import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import type { PoolClient } from "pg";
import { closePool, getPool } from "./pool";

dotenv.config();

const bcryptRounds = 12;
const officerEmployeeId = "EMP001";
const officerPasswordEnvironmentVariable = "DEMO_EMP001_PASSWORD";

type IdRow = { id: string };
type SeedRecord = Record<string, unknown>;

class DemoDataSeedError extends Error {}

const panchayat = {
  code: "GW-DEMO-GP-001",
  name: "GramWatch Demo Panchayat",
  district: "Demo District",
  state: "Andhra Pradesh",
};

const villages = [
  { code: "GW-DEMO-V001", name: "Demo Village East" },
  { code: "GW-DEMO-V002", name: "Demo Village West" },
] as const;

const projects = [
  {
    reference: "GW-DEMO-ROAD-001",
    name: "Village Internal Road Improvement",
    category: "Roads",
    description:
      "Simulated road improvement project including resurfacing and repairs.",
    location:
      "Demo Village East, Demo District (simulated location)",
    budget: "1250000.00",
    contractor: "Demo Contractor A",
    startDate: "2026-09-01",
    expectedCompletionDate: "2027-02-28",
    status: "in_progress",
    villages: ["GW-DEMO-V001"],
    milestone: {
      title: "Road resurfacing",
      description: "Complete simulated road resurfacing.",
      plannedCompletionDate: "2027-01-31",
      status: "in_progress",
    },
    progress: {
      percentage: "45.00",
      date: "2026-11-20",
      completed:
        "Simulated resurfacing of initial road sections.",
      remaining: "Remaining road sections and finishing work.",
    },
    expenditure: {
      amount: "450000.00",
      date: "2026-11-15",
      purpose: "Simulated road material and construction expenditure",
    },
  },
  {
    reference: "GW-DEMO-DRAIN-001",
    name: "Village Drainage Improvement",
    category: "Drainage",
    description: "Simulated construction of drainage channels.",
    location:
      "Demo Village West, Demo District (simulated location)",
    budget: "850000.00",
    contractor: "Demo Contractor B",
    startDate: "2026-10-01",
    expectedCompletionDate: "2027-03-31",
    status: "in_progress",
    villages: ["GW-DEMO-V002"],
    milestone: {
      title: "Drainage channel construction",
      description: "Complete simulated drainage channels.",
      plannedCompletionDate: "2027-02-28",
      status: "planned",
    },
    progress: {
      percentage: "25.00",
      date: "2026-11-20",
      completed: "Simulated construction of initial drainage sections.",
      remaining: "Remaining drainage channels and finishing.",
    },
    expenditure: {
      amount: "200000.00",
      date: "2026-11-18",
      purpose: "Simulated drainage construction expenditure",
    },
  },
  {
    reference: "GW-DEMO-WATER-001",
    name: "Community Drinking Water Facility",
    category: "Drinking Water",
    description: "Simulated development of a community drinking water facility.",
    location:
      "Demo Village East and Demo Village West, Demo District (simulated location)",
    budget: "1800000.00",
    contractor: "Demo Contractor C",
    startDate: "2026-11-01",
    expectedCompletionDate: "2027-06-30",
    status: "planned",
    villages: ["GW-DEMO-V001", "GW-DEMO-V002"],
    milestone: {
      title: "Water facility installation",
      description: "Install the simulated community water facility.",
      plannedCompletionDate: "2027-04-30",
      status: "planned",
    },
    progress: {
      percentage: "0.00",
      date: "2026-11-20",
      completed: "No physical work recorded in this simulated example.",
      remaining: "Entire facility construction is pending.",
    },
    expenditure: {
      amount: "0.01",
      date: "2026-11-20",
      purpose: "Simulated initial project expenditure",
    },
  },
] as const;

async function ensureSeedRow<T extends SeedRecord>(
  client: PoolClient,
  label: string,
  selectSql: string,
  selectValues: unknown[],
  insertSql: string,
  insertValues: unknown[],
  expected: SeedRecord,
): Promise<T> {
  let result = await client.query<T>(selectSql, selectValues);

  if (result.rows.length > 1) {
    throw new DemoDataSeedError(
      `Multiple existing records conflict with demo ${label}.`,
    );
  }

  if (result.rows.length === 0) {
    await client.query(insertSql, insertValues);
    result = await client.query<T>(selectSql, selectValues);
  }

  const record = result.rows[0];
  if (!record) {
    throw new DemoDataSeedError(`Demo ${label} could not be initialized.`);
  }

  for (const [field, expectedValue] of Object.entries(expected)) {
    if (record[field] !== expectedValue) {
      throw new DemoDataSeedError(
        `An existing demo ${label} has conflicting ${field}; it was not changed.`,
      );
    }
  }

  return record;
}

async function getOrCreateDemoOfficer(client: PoolClient): Promise<IdRow> {
  const existing = await client.query<IdRow>(
    "SELECT id FROM officers WHERE employee_id = $1",
    [officerEmployeeId],
  );
  if (existing.rows[0]) {
    return existing.rows[0];
  }

  const password = process.env[officerPasswordEnvironmentVariable];
  if (
    !password ||
    password.trim().length === 0 ||
    Array.from(password).length < 12 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw new DemoDataSeedError(
      `${officerPasswordEnvironmentVariable} must be set to create EMP001 on a fresh database (12+ characters, no more than 72 UTF-8 bytes).`,
    );
  }

  const passwordHash = await bcrypt.hash(password, bcryptRounds);
  const inserted = await client.query<IdRow>(
    `INSERT INTO officers (employee_id, password_hash)
     VALUES ($1, $2)
     ON CONFLICT (employee_id) DO NOTHING
     RETURNING id`,
    [officerEmployeeId, passwordHash],
  );
  if (inserted.rows[0]) {
    return inserted.rows[0];
  }

  const raced = await client.query<IdRow>(
    "SELECT id FROM officers WHERE employee_id = $1",
    [officerEmployeeId],
  );
  if (!raced.rows[0]) {
    throw new DemoDataSeedError("EMP001 could not be initialized.");
  }

  return raced.rows[0];
}

async function seedDemoData(): Promise<void> {
  let client: PoolClient | undefined;
  let transactionStarted = false;
  let discardClient = false;

  try {
    client = await getPool().connect();
    await client.query("BEGIN");
    transactionStarted = true;
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      "gramwatch:demo-data-seed",
    ]);

    const officer = await getOrCreateDemoOfficer(client);
    const panchayatRow = await ensureSeedRow<IdRow & SeedRecord>(
      client,
      `Gram Panchayat ${panchayat.code}`,
      `SELECT id, code, name, district, state, is_demo
       FROM gram_panchayats WHERE code = $1`,
      [panchayat.code],
      `INSERT INTO gram_panchayats (code, name, district, state, is_demo)
       VALUES ($1, $2, $3, $4, TRUE)
       ON CONFLICT (code) DO NOTHING`,
      [panchayat.code, panchayat.name, panchayat.district, panchayat.state],
      { ...panchayat, is_demo: true },
    );

    const villageIds = new Map<string, string>();
    for (const village of villages) {
      const row = await ensureSeedRow<IdRow & SeedRecord>(
        client,
        `village ${village.code}`,
        `SELECT id, name, is_demo, gram_panchayat_id
         FROM villages WHERE code = $1`,
        [village.code],
        `INSERT INTO villages (gram_panchayat_id, code, name, is_demo)
         VALUES ($1, $2, $3, TRUE)
         ON CONFLICT (gram_panchayat_id, code) DO NOTHING`,
        [panchayatRow.id, village.code, village.name],
        {
          name: village.name,
          is_demo: true,
          gram_panchayat_id: panchayatRow.id,
        },
      );
      villageIds.set(village.code, row.id);
    }

    await client.query(
      `INSERT INTO officer_gram_panchayat_assignments (
         officer_id, gram_panchayat_id
       )
       VALUES ($1, $2)
       ON CONFLICT (officer_id, gram_panchayat_id) DO NOTHING`,
      [officer.id, panchayatRow.id],
    );

    for (const project of projects) {
      const projectRow = await ensureSeedRow<IdRow & SeedRecord>(
        client,
        `project ${project.reference}`,
        `SELECT id, project_name, category, description, location_details,
                sanctioned_budget_inr::text AS sanctioned_budget_inr,
                contractor_name, start_date::text AS start_date,
                expected_completion_date::text AS expected_completion_date,
                status, is_demo
         FROM public_works_projects WHERE public_reference = $1`,
        [project.reference],
        `INSERT INTO public_works_projects (
           public_reference, project_name, category, description,
           location_details, sanctioned_budget_inr, contractor_name,
           start_date, expected_completion_date, status, is_demo,
           created_by_officer_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, TRUE, $11)
         ON CONFLICT (public_reference) DO NOTHING`,
        [
          project.reference,
          project.name,
          project.category,
          project.description,
          project.location,
          project.budget,
          project.contractor,
          project.startDate,
          project.expectedCompletionDate,
          project.status,
          officer.id,
        ],
        {
          project_name: project.name,
          category: project.category,
          description: project.description,
          location_details: project.location,
          sanctioned_budget_inr: project.budget,
          contractor_name: project.contractor,
          start_date: project.startDate,
          expected_completion_date: project.expectedCompletionDate,
          status: project.status,
          is_demo: true,
        },
      );

      for (const villageCode of project.villages) {
        const villageId = villageIds.get(villageCode);
        if (!villageId) {
          throw new DemoDataSeedError(
            `Demo project ${project.reference} refers to an unknown village.`,
          );
        }
        await client.query(
          `INSERT INTO project_villages (project_id, village_id)
           VALUES ($1, $2)
           ON CONFLICT (project_id, village_id) DO NOTHING`,
          [projectRow.id, villageId],
        );
      }

      const milestone = project.milestone;
      await ensureSeedRow<SeedRecord>(
        client,
        `milestone ${project.reference}/${milestone.title}`,
        `SELECT description, planned_completion_date::text
                  AS planned_completion_date,
                actual_completion_date::text AS actual_completion_date,
                status
         FROM project_milestones
         WHERE project_id = $1 AND title = $2`,
        [projectRow.id, milestone.title],
        `INSERT INTO project_milestones (
           project_id, title, description, planned_completion_date, status
         )
         VALUES ($1, $2, $3, $4, $5)`,
        [
          projectRow.id,
          milestone.title,
          milestone.description,
          milestone.plannedCompletionDate,
          milestone.status,
        ],
        {
          description: milestone.description,
          planned_completion_date: milestone.plannedCompletionDate,
          actual_completion_date: null,
          status: milestone.status,
        },
      );

      const progress = project.progress;
      await ensureSeedRow<SeedRecord>(
        client,
        `progress update ${project.reference}/${progress.date}`,
        `SELECT completion_percentage::text AS completion_percentage,
                work_completed_description, remaining_work_description
         FROM project_progress_updates
         WHERE project_id = $1 AND update_date = $2`,
        [projectRow.id, progress.date],
        `INSERT INTO project_progress_updates (
           project_id, completion_percentage, update_date,
           work_completed_description, remaining_work_description,
           reported_by_officer_id
         )
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          projectRow.id,
          progress.percentage,
          progress.date,
          progress.completed,
          progress.remaining,
          officer.id,
        ],
        {
          completion_percentage: progress.percentage,
          work_completed_description: progress.completed,
          remaining_work_description: progress.remaining,
        },
      );

      const expenditure = project.expenditure;
      await ensureSeedRow<SeedRecord>(
        client,
        `expenditure ${project.reference}/${expenditure.date}`,
        `SELECT amount_spent_inr::text AS amount_spent_inr, purpose,
                voucher_reference
         FROM project_expenditures
         WHERE project_id = $1 AND entry_type = 'original'
           AND expenditure_date = $2 AND amount_spent_inr = $3::numeric`,
        [projectRow.id, expenditure.date, expenditure.amount],
        `INSERT INTO project_expenditures (
           project_id, entry_type, amount_spent_inr, expenditure_date,
           purpose, recorded_by_officer_id
         )
         VALUES ($1, 'original', $2, $3, $4, $5)`,
        [
          projectRow.id,
          expenditure.amount,
          expenditure.date,
          expenditure.purpose,
          officer.id,
        ],
        {
          amount_spent_inr: expenditure.amount,
          purpose: expenditure.purpose,
          voucher_reference: null,
        },
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;
    console.log("Demo data initialization complete.");
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch {
        discardClient = true;
        console.error(
          "Demo data rollback failed; inspect the database before retrying.",
        );
      }
    }

    if (error instanceof DemoDataSeedError) {
      console.error(error.message);
    } else {
      console.error(
        "Demo data initialization failed and was rolled back. Check PostgreSQL availability, schema migrations, and seed record consistency; details are omitted.",
      );
    }
    process.exitCode = 1;
  } finally {
    client?.release(discardClient);
    await closePool();
  }
}

void seedDemoData().catch(() => {
  console.error("Demo data initialization cleanup failed.");
  process.exitCode = 1;
});
