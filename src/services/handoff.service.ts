import { AppError } from "../errors/AppError";
import {
  createHandoffNote,
  createHandoffTask,
  createRepairJob,
  fetchNextShift,
  fetchRepairJob,
  fetchRepairJobs,
  updateHandoffTask,
} from "../repositories/handoff.repository";

function text(value: unknown, label: string, max: number) {
  if (typeof value !== "string" || !value.trim()) throw new AppError(400, `${label} is required`);
  if (value.trim().length > max) throw new AppError(400, `${label} is too long`);
  return value.trim();
}

export function validateUuid(value: unknown) {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new AppError(400, "Invalid ID");
  }
  return value;
}

export async function createJob(userId: string, body: unknown) {
  if (typeof body !== "object" || body === null) throw new AppError(400, "Job details are required");
  const data = body as Record<string, unknown>;
  const jobNumber = text(data.jobNumber, "Job number", 50);
  const deviceLabel = text(data.deviceLabel, "Device description", 150);
  try {
    return await createRepairJob(userId, jobNumber, deviceLabel);
  } catch (error: any) {
    if (error?.code === "23505") throw new AppError(409, "A job with this number already exists");
    throw error;
  }
}

export const listJobs = fetchRepairJobs;
export const getJob = fetchRepairJob;

export async function addNote(userId: string, jobId: string, body: unknown) {
  if (typeof body !== "object" || body === null) throw new AppError(400, "Note details are required");
  const data = body as Record<string, unknown>;
  const clientNoteId = validateUuid(data.clientNoteId);
  const noteBody = text(data.body, "Note", 5000);
  const authoredAt = typeof data.authoredAt === "string" ? data.authoredAt : undefined;
  const result = await createHandoffNote(userId, jobId, clientNoteId, noteBody, authoredAt);
  if (!result) throw new AppError(404, "Job not found");
  if (result.duplicate && result.note.job_id !== jobId) throw new AppError(409, "This draft belongs to another job");
  if (result.duplicate && result.note.body !== noteBody) throw new AppError(409, "This draft ID was used for different note content");
  return result.note;
}

export async function addTask(userId: string, jobId: string, body: unknown) {
  if (typeof body !== "object" || body === null) throw new AppError(400, "Task details are required");
  const data = body as Record<string, unknown>;
  const title = text(data.title, "Task", 200);
  const timing = typeof data.timing === "string" && data.timing.trim() ? text(data.timing, "Timing", 150) : null;
  const allowed = ["UNSPECIFIED", "NOT_BEFORE", "NOT_AFTER", "CONDITION"] as const;
  const timingKind = typeof data.timingKind === "string" && allowed.includes(data.timingKind as any)
    ? data.timingKind as typeof allowed[number] : "UNSPECIFIED";
  const assigneeId = typeof data.assigneeId === "string" && data.assigneeId ? validateUuid(data.assigneeId) : null;
  const task = await createHandoffTask(userId, jobId, title, timing, timingKind, assigneeId);
  if (!task) throw new AppError(404, "Job not found");
  return task;
}

export async function editTask(userId: string, taskId: string, body: unknown) {
  if (typeof body !== "object" || body === null) throw new AppError(400, "Task update is required");
  const data = body as Record<string, unknown>;
  const version = typeof data.version === "number" ? data.version : NaN;
  if (!Number.isInteger(version) || version < 1) throw new AppError(400, "A valid task version is required");
  const allowedStatus = ["OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
  const status = typeof data.status === "string" && allowedStatus.includes(data.status) ? data.status : undefined;
  const assigneeId = typeof data.assigneeId === "string" && data.assigneeId ? validateUuid(data.assigneeId) : undefined;
  if (status === undefined && assigneeId === undefined) throw new AppError(400, "No task change was provided");
  const result = await updateHandoffTask(userId, taskId, status, assigneeId, version);
  if (result.kind === "NOT_FOUND") throw new AppError(404, "Task not found");
  if (result.kind === "CONFLICT") throw new AppError(409, "This task changed in another shift");
  return result.task;
}

export const nextShift = fetchNextShift;
