import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware";
import { requireAdmin } from "../middlewares/admin.middleware";


export const adminTasksRouter = Router();

adminTasksRouter.use(authenticate,requireAdmin)

adminTasksRouter.get("/" ,async(req, res, next)=>{
    try {
        const tasks = await getAdminTasks()
    } catch (error) {
       next(error) 
    }

})