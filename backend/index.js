import express from "express";
import cors from "cors";
import "dotenv/config";
import pool from "./config/db.js";
import stationRoutes from "./routes/stationRoutes.js";
import reservationRoutes from "./routes/reservationRoutes.js"
const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "gridpulse_db connected" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", database: "connection failed" });
  }
});

app.use("/api/stations", stationRoutes);
app.use("/api/reservations",reservationRoutes)

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});