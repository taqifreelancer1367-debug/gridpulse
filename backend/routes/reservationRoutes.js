import { Router } from "express";
import { cancelReservation,getReservations,createReservation } from "../controllers/reservationController.js";

const router = Router();
router.post("/", createReservation);
router.get("/", getReservations);
router.patch("/:id/cancel",cancelReservation)
export default router;