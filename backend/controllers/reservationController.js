import pool from "../config/db.js";

export async function createReservation(req, res) {
  try {
    const { user_id, vehicle_id, charger_id, slot_start, slot_end } = req.body;

    if (!user_id || !vehicle_id || !charger_id || !slot_start || !slot_end) {
      return res.status(400).json({ message: "Missing data in reservation" });
    }

    if (
      Number(user_id) <= 0 ||
      Number(vehicle_id) <= 0 ||
      Number(charger_id) <= 0
    ) {
      return res.status(400).json({ message: "IDs must be greater than 0" });
    }

    const startDate = new Date(slot_start);
    const endDate = new Date(slot_end);

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return res.status(400).json({ message: "Invalid slot_start or slot_end date" });
    }

    if (endDate <= startDate) {
      return res.status(400).json({ message: "slot_end must be after slot_start" });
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
      return res.status(409).json({
        message: "Charger is already booked or within 10-minute buffer",
      });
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
    return res.status(500).json({ message: "Failed to create reservation" });
  }
}

export async function getReservations(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT reservation_id, user_id, vehicle_id, charger_id, slot_start, slot_end, status
       FROM reservations
       ORDER BY reservation_id DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error("Error fetching reservations:", err);
    res.status(500).json({ message: "Failed to load reservations" });
  }
}
export async function cancelReservation(req,res) {
  try {
    const reservationId =Number(req.params.id);
    if(!Number.isInteger(reservationId)||reservationId<=0){
      return res.status(400).json({ message: "Invalid reservation ID" });
    }
    const [result]=await pool.query(
      `Update reservations
        set status="cancelled"
        where reservation_id=?
        and status in ("confirmed","active")
      `,[reservationId])
      if(result.affectedRows===0){
        return res.status(404).JSON
        message: "Reservation not found or already completed/cancelled"
      }
      return res.json({
      message: "Reservation cancelled",
      reservation_id: reservationId})
  } catch (error) {
    console.error("Error cancelling reservation:", error);
    return res.status(500).json({ message: "Failed to cancel reservation" });
  }
}