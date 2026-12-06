import { PoolClient } from "pg";
import { pool } from "../lib/db";
import { HandoffNote, HandoffTask, RepairJob } from "../types/handoff";

async function ensureShop(client: PoolClient, userId: string) {
  const existing = await client.query<{ id: string }>(
    "SELECT shop_id AS id FROM shop_memberships WHERE user_id = $1 AND active = TRUE LIMIT 1",
    [userId],
  );
  if (existing.rows[0]) return existing.rows[0].id;

  const shop = await client.query<{ id: string }>(
    "INSERT INTO shops (name, owner_id) VALUES ($1, $2) RETURNING id",
    ["My Repair Shop", userId],
  );
  const shopId = shop.rows[0].id;
  await client.query(
    "INSERT INTO shop_memberships (user_id, shop_id, role) VALUES ($1, $2, 'ADMIN')",
    [userId, shopId],
  );
  return shopId;
}

export async function createRepairJob(userId: string, jobNumber: string, deviceLabel: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const shopId = await ensureShop(client, userId);
    const result = await client.query<RepairJob>(
      `INSERT INTO repair_jobs (shop_id, job_number, device_label)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [shopId, jobNumber, deviceLabel],
    );
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function fetchRepairJobs(userId: string): Promise<RepairJob[]> {
  const result = await pool.query<RepairJob>(
    `SELECT j.*
     FROM repair_jobs j
     JOIN shop_memberships m ON m.shop_id = j.shop_id
     WHERE m.user_id = $1 AND m.active = TRUE
     ORDER BY j.updated_at DESC`,
    [userId],
  );
  return result.rows;
}

export async function fetchRepairJob(userId: string, jobId: string) {
  const job = await pool.query<RepairJob>(
    `SELECT j.* FROM repair_jobs j
     JOIN shop_memberships m ON m.shop_id = j.shop_id
     WHERE j.id = $1 AND m.user_id = $2 AND m.active = TRUE`,
    [jobId, userId],
  );
  if (!job.rows[0]) return null;

  const [notes, tasks] = await Promise.all([
    pool.query<HandoffNote & { author_email: string }>(
      `SELECT n.*, u.email AS author_email
       FROM handoff_notes n JOIN users u ON u.id = n.author_id
       WHERE n.job_id = $1 ORDER BY n.authored_at ASC, n.created_at ASC`,
      [jobId],
    ),
    pool.query<HandoffTask & { assignee_email: string | null }>(
      `SELECT t.*, u.email AS assignee_email
       FROM handoff_tasks t LEFT JOIN users u ON u.id = t.assignee_id
       WHERE t.job_id = $1 ORDER BY t.created_at DESC`,
      [jobId],
    ),
  ]);
  return { job: job.rows[0], notes: notes.rows, tasks: tasks.rows };
}

export async function createHandoffNote(
  userId: string,
  jobId: string,
  clientNoteId: string,
  body: string,
  authoredAt: string | undefined,
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const authorized = await client.query(
      `SELECT 1 FROM repair_jobs j JOIN shop_memberships m ON m.shop_id = j.shop_id
       WHERE j.id = $1 AND m.user_id = $2 AND m.active = TRUE`,
      [jobId, userId],
    );
    if (!authorized.rows[0]) return null;

    const existing = await client.query<HandoffNote>(
      "SELECT * FROM handoff_notes WHERE author_id = $1 AND client_note_id = $2",
      [userId, clientNoteId],
    );
    if (existing.rows[0]) {
      await client.query("COMMIT");
      return { note: existing.rows[0], duplicate: true };
    }

    const result = await client.query<HandoffNote>(
      `INSERT INTO handoff_notes (job_id, author_id, client_note_id, body, authored_at)
       VALUES ($1, $2, $3, $4, COALESCE($5::TIMESTAMP, NOW()))
       RETURNING *`,
      [jobId, userId, clientNoteId, body, authoredAt ?? null],
    );
    await client.query("COMMIT");
    return { note: result.rows[0], duplicate: false };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function createHandoffTask(
  userId: string,
  jobId: string,
  title: string,
  timing: string | null,
  timingKind: "UNSPECIFIED" | "NOT_BEFORE" | "NOT_AFTER" | "CONDITION",
  assigneeId: string | null,
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const authorized = await client.query(
      `SELECT 1 FROM repair_jobs j JOIN shop_memberships m ON m.shop_id = j.shop_id
       WHERE j.id = $1 AND m.user_id = $2 AND m.active = TRUE`,
      [jobId, userId],
    );
    if (!authorized.rows[0]) return null;
    const result = await client.query<HandoffTask>(
      `INSERT INTO handoff_tasks (job_id, assignee_id, title, timing, timing_kind, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [jobId, assigneeId, title, timing, timingKind, userId],
    );
    await client.query(
      "INSERT INTO handoff_task_events (task_id, actor_id, event_type, details) VALUES ($1, $2, 'CREATED', $3)",
      [result.rows[0].id, userId, "Task created manually"],
    );
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateHandoffTask(
  userId: string,
  taskId: string,
  status: string | undefined,
  assigneeId: string | undefined,
  version: number,
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query<HandoffTask>(
      `SELECT t.* FROM handoff_tasks t
       JOIN repair_jobs j ON j.id = t.job_id
       JOIN shop_memberships m ON m.shop_id = j.shop_id
       WHERE t.id = $1 AND m.user_id = $2 AND m.active = TRUE`,
      [taskId, userId],
    );
    if (!existing.rows[0]) return { kind: "NOT_FOUND" as const };
    if (existing.rows[0].version !== version) return { kind: "CONFLICT" as const, task: existing.rows[0] };

    const nextStatus = status ?? existing.rows[0].status;
    const nextAssignee = assigneeId === undefined ? existing.rows[0].assignee_id : assigneeId;
    const updated = await client.query<HandoffTask>(
      `UPDATE handoff_tasks SET status = $1, assignee_id = $2, version = version + 1, updated_at = NOW()
       WHERE id = $3 AND version = $4 RETURNING *`,
      [nextStatus, nextAssignee, taskId, version],
    );
    await client.query(
      "INSERT INTO handoff_task_events (task_id, actor_id, event_type, details) VALUES ($1, $2, $3, $4)",
      [taskId, userId, status ? "STATUS_CHANGED" : "ASSIGNED", status ?? nextAssignee ?? "Unassigned"],
    );
    await client.query("COMMIT");
    return { kind: "UPDATED" as const, task: updated.rows[0] };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function fetchNextShift(userId: string) {
  const jobs = await fetchRepairJobs(userId);
  const tasks = await pool.query<HandoffTask & { job_number: string; device_label: string }>(
    `SELECT t.*, j.job_number, j.device_label, u.email AS assignee_email
     FROM handoff_tasks t
     JOIN repair_jobs j ON j.id = t.job_id
     JOIN shop_memberships m ON m.shop_id = j.shop_id
     LEFT JOIN users u ON u.id = t.assignee_id
     WHERE m.user_id = $1 AND m.active = TRUE
       AND t.status IN ('OPEN', 'IN_PROGRESS')
     ORDER BY j.job_number, t.created_at DESC`,
    [userId],
  );
  return { jobs, openTasks: tasks.rows };
}
