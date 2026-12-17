import express from "express";
import cors from "cors";
import "dotenv/config";
import pool from "./config/db.js";
import stationRoutes from "./routes/stationRoutes.js";
import reservationRoutes from "./routes/reservationRoutes.js"
import chargerRoutes from "./routes/chargeRoutes.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import walletRoutes from "./routes/walletRoutes.js";
import vehicleRoutes from "./routes/vehicleRoutes.js";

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

app.use("/api/vehicles", vehicleRoutes);
app.use("/api/wallets", walletRoutes);

// Add this line next to app.use("/api/reservations", ...)
app.use("/api/auth", authRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/stations", stationRoutes);
app.use("/api/reservations",reservationRoutes);
app.use("/api/chargers", chargerRoutes);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});