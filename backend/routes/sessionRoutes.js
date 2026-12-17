import express from "express";
import {
  getSessions,
  startSession,
  endSession,
} from "../controllers/sessionControllers.js";

const router = express.Router();

router.get("/", getSessions);
router.post("/start", startSession);
router.patch("/:id/end", endSession);

export default router;