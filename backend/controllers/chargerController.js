import pool from "../config/db.js";

export async function getChargers(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT charger_id, station_id, serial_number, power_rating_kw, connector_type, status
       FROM chargers
       ORDER BY charger_id`
    );
    res.json(rows);
  } catch (err) {
    console.error("Error fetching chargers:", err);
    res.status(500).json({ message: "Failed to load chargers" });
  }
}