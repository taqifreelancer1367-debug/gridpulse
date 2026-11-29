import pool from "../config/db.js";

export async function getStations(req, res) {
  try {
    const { city } = req.query;
    let sql = `
      SELECT s.station_id, s.station_name, s.city, s.address, s.max_grid_capacity_kw,
             c.charger_id, c.serial_number, c.power_rating_kw, c.connector_type, c.status,
             t.rate_per_kwh, t.peak_multiplier
      FROM Charging_Stations s
      LEFT JOIN Chargers c ON s.station_id = c.station_id
      LEFT JOIN Tariff_Plans t ON s.station_id = t.station_id
    `;
    const params = [];

    if (city) {
      sql += " WHERE s.city = ?";
      params.push(city);
    }

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load charging stations" });
  }
}