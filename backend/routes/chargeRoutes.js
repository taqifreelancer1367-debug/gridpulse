import express from "express";
import { getChargers } from "../controllers/chargerController.js";

const router = express.Router();

router.get("/", getChargers);

export default router;