import { Router } from 'express'
import { healthRouter } from './health.routes'
import { authRouter } from './auth.routes'
import { userTaskRouter } from './user.task.routes'
import { adminTasksRouter } from './admin.task.routes'


export const apiRouter = Router()

apiRouter.use(healthRouter)
apiRouter.use("/auth", authRouter)
apiRouter.use("/tasks", userTaskRouter)
apiRouter.use("/admin/tasks", adminTasksRouter)
 