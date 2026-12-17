import express from "express";
import { getVehiclesByUser, createVehicle } from "../controllers/vehicleControllers.js";

const router = express.Router();

router.get("/:userId", getVehiclesByUser);
router.post("/", createVehicle);

export default router;