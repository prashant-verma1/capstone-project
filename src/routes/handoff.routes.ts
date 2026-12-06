import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware";
import { addNote, addTask, createJob, editTask, getJob, listJobs, nextShift, validateUuid } from "../services/handoff.service";

export const handoffRouter = Router();
handoffRouter.use(authenticate);

handoffRouter.get("/jobs", async (req, res, next) => {
  try {
    res.json({ success: true, data: { jobs: await listJobs(req.user!.userId) } });
  } catch (error) { next(error); }
});

handoffRouter.post("/jobs", async (req, res, next) => {
  try {
    const job = await createJob(req.user!.userId, req.body);
    res.status(201).json({ success: true, data: { job } });
  } catch (error) { next(error); }
});

handoffRouter.get("/jobs/:jobId", async (req, res, next) => {
  try {
    const jobId = validateUuid(req.params.jobId);
    const detail = await getJob(req.user!.userId, jobId);
    if (!detail) throw new (await import("../errors/AppError")).AppError(404, "Job not found");
    res.json({ success: true, data: detail });
  } catch (error) { next(error); }
});

handoffRouter.post("/jobs/:jobId/notes", async (req, res, next) => {
  try {
    const jobId = validateUuid(req.params.jobId);
    const note = await addNote(req.user!.userId, jobId, req.body);
    res.status(201).json({ success: true, data: { note } });
  } catch (error) { next(error); }
});

handoffRouter.post("/jobs/:jobId/tasks", async (req, res, next) => {
  try {
    const jobId = validateUuid(req.params.jobId);
    const task = await addTask(req.user!.userId, jobId, req.body);
    res.status(201).json({ success: true, data: { task } });
  } catch (error) { next(error); }
});

handoffRouter.patch("/tasks/:taskId", async (req, res, next) => {
  try {
    const taskId = validateUuid(req.params.taskId);
    const task = await editTask(req.user!.userId, taskId, req.body);
    res.json({ success: true, data: { task } });
  } catch (error) { next(error); }
});

handoffRouter.get("/next-shift", async (req, res, next) => {
  try {
    res.json({ success: true, data: await nextShift(req.user!.userId) });
  } catch (error) { next(error); }
});
