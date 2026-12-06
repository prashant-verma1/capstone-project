import { AppError } from "../errors/AppError";
import { findAllTasks } from "../repositories/admin.task.repository";
import { Task } from "../types/task";

type AdminTaskListQuery = {
    search?: string;
    status?: string;
}

type AdminTaskListResponse = {
    tasks: Task[]
}

const TASK_STATUS = ['OPEN', 'IN_PROGRESS', 'RESOLVED'] as const

type TaskStatus = (typeof TASK_STATUS)[number]

export async function getAdminTask(
    query: AdminTaskListQuery
): Promise<AdminTaskListQuery> {
    const search = query.search?.trim() || undefined
    const status = query.search?.trim() || undefined

    if(status && !TASK_STATUS.includes(status as TaskStatus)) {
        throw new AppError(400, "stutas must be between open, inprogress, resolved")
    }

    const tasks = await findAllTasks(
        search, status
    )

    return {
        tasks
    }
}