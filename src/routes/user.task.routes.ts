import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware"
import { createUserTask, deleteUserTaskById, getUserTaskById, getUserTasks, updateUserTaskById } from "../services/user.task.service"



export const userTaskRouter = Router()
userTaskRouter.use(authenticate) //used this middleware to protect all routes

userTaskRouter.post("/", async (req,res, next)=>{
    try {
        const task = await createUserTask(req.user!.userId, req.body.title)
        res.status(201).json({
            success: true,
            data: {
                task,
            }
        })
    } catch (error) {
        next(error)
    }
})

userTaskRouter.get("/", async(req, res, next)=>{
    try {
        const tasks = await getUserTasks(req.user!.userId)
        
        res.status(200).json({
            success: true,
            data: {
                tasks
            }
        })

    } catch (error) {
        next(error)
    }
    
})
userTaskRouter.get("/:taskId", async(req, res, next)=>{
    try {
        const task = await getUserTaskById(req.user!.userId,req.params.taskId)
        
        res.status(200).json({
            success: true,
            data: {
                task
            }
        })

    } catch (error) {
        next(error)
    }
    
})
userTaskRouter.patch("/:taskId", async(req, res, next)=>{
    try {
        const task = await updateUserTaskById(req.user!.userId,req.params.taskId, req.body.title)
        
        res.status(202).json({
            success: true,
            data: {
                task
            }
        })

    } catch (error) {
        next(error)
    }
    
})
userTaskRouter.delete("/:taskId", async(req, res, next)=>{
    try {
        await deleteUserTaskById(req.user!.userId,req.params.taskId)
        
        res.status(204).json({
            success: true,
            message: "task deleted successfully"
        })

    } catch (error) {
        next(error)
    }
    
})