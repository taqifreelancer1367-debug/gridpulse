import pool from "../config/db.js";

export async function createReservation(req, res) {
  try {
    const { user_id, vehicle_id, charger_id, slot_start, slot_end } = req.body;

    if (!user_id || !vehicle_id || !charger_id || !slot_start || !slot_end) {
      return res.status(400).json({ error: "Missing data in reservation" });
    }

    if (new Date(slot_end) <= new Date(slot_start)) {
      return res.status(400).json({ error: "slot_end must be after slot_start" });
    }

    const [conflicts] = await pool.query(
      `SELECT reservation_id
       FROM Reservations
       WHERE charger_id = ?
         AND status IN ('Confirmed', 'Active')
         AND DATE_SUB(slot_start, INTERVAL 10 MINUTE) < ?
         AND DATE_ADD(slot_end, INTERVAL 10 MINUTE) > ?`,
      [charger_id, slot_end, slot_start]
    );

    if (conflicts.length > 0) {
      return res.status(409).json({ error: "Charger is already booked or within 10-minute buffer" });
    }

    const [result] = await pool.query(
      `INSERT INTO Reservations (user_id, vehicle_id, charger_id, slot_start, slot_end, status)
       VALUES (?, ?, ?, ?, ?, 'Confirmed')`,
      [user_id, vehicle_id, charger_id, slot_start, slot_end]
    );

    return res.status(201).json({
      message: "Reservation confirmed",
      reservation_id: result.insertId,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to create reservation" });
  }
}