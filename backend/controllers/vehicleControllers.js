import pool from "../config/db.js";

const VALID_CONNECTORS = ["Type 2", "CCS2", "CHAdeMO", "GB/T"];

export async function getVehiclesByUser(req, res) {
  try {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ message: "Valid userId is required" });
    }

    const [rows] = await pool.query(
      `SELECT vehicle_id, user_id, plate_number, make_model, battery_capacity_kwh, connector_type
       FROM vehicles
       WHERE user_id = ?
       ORDER BY vehicle_id DESC`,
      [userId]
    );

    return res.json(rows);
  } catch (err) {
    console.error("Error fetching vehicles:", err);
    return res.status(500).json({ message: "Failed to load vehicles" });
  }
}

export async function createVehicle(req, res) {
  try {
    const userId = Number(req.body.user_id);
    const rawMakeModel =
      req.body.make_model ||
      [req.body.make, req.body.model].filter(Boolean).join(" ");
    const plateNumber = req.body.plate_number;
    const batteryCapacityKwh = Number(req.body.battery_capacity_kwh ?? 60);
    const connectorType = req.body.connector_type || "CCS2";

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ message: "Valid user_id is required" });
    }
    if (!String(rawMakeModel || "").trim() || !String(plateNumber || "").trim()) {
      return res.status(400).json({ message: "make_model and plate_number are required" });
    }
    if (!VALID_CONNECTORS.includes(connectorType)) {
      return res.status(400).json({ message: "Invalid connector_type" });
    }
    if (Number.isNaN(batteryCapacityKwh) || batteryCapacityKwh <= 0 || batteryCapacityKwh > 500) {
      return res.status(400).json({ message: "Invalid battery_capacity_kwh" });
    }

    const [result] = await pool.query(
      `INSERT INTO vehicles (user_id, plate_number, make_model, battery_capacity_kwh, connector_type)
       VALUES (?, ?, ?, ?, ?)`,
      [
        userId,
        String(plateNumber).trim().toUpperCase(),
        String(rawMakeModel).trim(),
        batteryCapacityKwh,
        connectorType,
      ]
    );

    const [[created]] = await pool.query(
      `SELECT vehicle_id, user_id, plate_number, make_model, battery_capacity_kwh, connector_type
       FROM vehicles
       WHERE vehicle_id = ?`,
      [result.insertId]
    );

    return res.status(201).json({ message: "Vehicle added", vehicle: created });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "That plate number is already registered" });
    }
    console.error("Error creating vehicle:", err);
    return res.status(500).json({ message: "Failed to add vehicle" });
  }
}