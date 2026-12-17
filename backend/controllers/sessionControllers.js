import pool from "../config/db.js";

export async function getSessions(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT session_id, reservation_id, charger_id, vehicle_id,
              start_time, end_time, start_soc, end_soc, energy_consumed_kwh
       FROM charging_sessions
       ORDER BY session_id DESC`
    );
    return res.json(rows);
  } catch (err) {
    console.error("Error fetching sessions:", err);
    return res.status(500).json({ message: "Failed to load sessions" });
  }
}

export async function startSession(req, res) {
  const conn = await pool.getConnection();
  try {
    const reservationId = Number(req.body.reservation_id);
    const startSoc = Number(req.body.start_soc ?? 20);

    if (!Number.isInteger(reservationId) || reservationId <= 0) {
      return res.status(400).json({ message: "Valid reservation_id is required" });
    }
    if (Number.isNaN(startSoc) || startSoc < 0 || startSoc > 100) {
      return res.status(400).json({ message: "start_soc must be between 0 and 100" });
    }

    await conn.beginTransaction();

    const [reservations] = await conn.query(
      `SELECT reservation_id, user_id, charger_id, vehicle_id, status
       FROM reservations
       WHERE reservation_id = ?
       FOR UPDATE`,
      [reservationId]
    );

    if (reservations.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Reservation not found" });
    }

    const rsv = reservations[0];
    if (rsv.status && rsv.status !== "Confirmed") {
      await conn.rollback();
      return res
        .status(400)
        .json({ message: `Cannot start session for reservation with status '${rsv.status}'` });
    }

    const [sessionResult] = await conn.query(
      `INSERT INTO charging_sessions
         (reservation_id, charger_id, vehicle_id, start_time, start_soc, energy_consumed_kwh)
       VALUES (?, ?, ?, NOW(), ?, 0.000)`,
      [rsv.reservation_id, rsv.charger_id, rsv.vehicle_id, startSoc]
    );

    await conn.query(
      `UPDATE reservations
       SET status = 'Active'
       WHERE reservation_id = ?`,
      [rsv.reservation_id]
    );

    await conn.query(
      `UPDATE chargers
       SET status = 'Occupied'
       WHERE charger_id = ?`,
      [rsv.charger_id]
    );

    await conn.commit();

    return res.status(201).json({
      message: "Charging session started",
      session_id: sessionResult.insertId,
    });
  } catch (err) {
    await conn.rollback();
    console.error("Error starting session:", err);
    return res.status(500).json({ message: "Failed to start session" });
  } finally {
    conn.release();
  }
}

export async function endSession(req, res) {
  const conn = await pool.getConnection();
  try {
    const sessionId = Number(req.params.id);
    const endSoc = Number(req.body.end_soc ?? 80);
    const energyConsumedKwh = Number(req.body.energy_consumed_kwh ?? 15);

    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      return res.status(400).json({ message: "Valid session id is required" });
    }
    if (Number.isNaN(endSoc) || endSoc < 0 || endSoc > 100) {
      return res.status(400).json({ message: "end_soc must be between 0 and 100" });
    }
    if (Number.isNaN(energyConsumedKwh) || energyConsumedKwh < 0) {
      return res.status(400).json({ message: "energy_consumed_kwh must be 0 or greater" });
    }

    await conn.beginTransaction();

    const [sessions] = await conn.query(
      `SELECT session_id, reservation_id, charger_id, vehicle_id, start_soc, end_time
       FROM charging_sessions
       WHERE session_id = ?
       FOR UPDATE`,
      [sessionId]
    );

    if (sessions.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Session not found" });
    }

    const sessionRow = sessions[0];
    if (sessionRow.end_time) {
      await conn.rollback();
      return res.status(400).json({ message: "Session has already ended" });
    }

    await conn.query(
      `UPDATE charging_sessions
       SET end_time = NOW(), end_soc = ?, energy_consumed_kwh = ?
       WHERE session_id = ?`,
      [endSoc, energyConsumedKwh, sessionId]
    );

    if (sessionRow.reservation_id) {
      await conn.query(
        `UPDATE reservations
         SET status = 'Completed'
         WHERE reservation_id = ?`,
        [sessionRow.reservation_id]
      );
    }

    await conn.query(
      `UPDATE chargers
       SET status = 'Available'
       WHERE charger_id = ?`,
      [sessionRow.charger_id]
    );

    // 1. Find the user_id (from reservation) and tariff rate (fallback to 65.00 PKR/kWh)
    const [[sessionMeta]] = await conn.query(
      `SELECT cs.session_id, cs.charger_id, r.user_id,
              COALESCE(tp.rate_per_kwh, 65.00) AS rate_per_kwh
       FROM charging_sessions cs
       LEFT JOIN reservations r ON cs.reservation_id = r.reservation_id
       LEFT JOIN chargers c ON cs.charger_id = c.charger_id
       LEFT JOIN charging_stations s ON c.station_id = s.station_id
       LEFT JOIN tariff_plans tp ON s.station_id = tp.station_id
       WHERE cs.session_id = ?
       LIMIT 1`,
      [sessionId]
    );

    const energyKwh = Number(energyConsumedKwh);
    const ratePerKwh = Number(sessionMeta?.rate_per_kwh ?? 65);
    const totalAmount = Number((energyKwh * ratePerKwh).toFixed(2));
    const billingUserId = Number(sessionMeta?.user_id || req.body.user_id || 0);

    // 2. Lock and update the user's wallet + insert invoice & SessionDebit transaction
    let invoiceId = null;
    let updatedBalance = null;
    let invoiceStatus = "Unpaid";

    if (billingUserId > 0 && totalAmount >= 0) {
      const [wallets] = await conn.query(
        `SELECT wallet_id, balance, currency
         FROM wallets
         WHERE user_id = ?
         FOR UPDATE`,
        [billingUserId]
      );

      const wallet = wallets[0] || null;
      const currentBal = wallet ? Number(wallet.balance) : 0;
      const canPay = wallet && currentBal >= totalAmount;
      invoiceStatus = canPay ? "Paid" : "Unpaid";

      const [invResult] = await conn.query(
        `INSERT INTO invoices
           (session_id, user_id, wallet_id, energy_kwh, rate_per_kwh, total_amount, currency, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sessionId,
          billingUserId,
          wallet ? wallet.wallet_id : null,
          energyKwh,
          ratePerKwh,
          totalAmount,
          wallet?.currency || "PKR",
          invoiceStatus,
        ]
      );
      invoiceId = invResult.insertId;

      if (canPay) {
        await conn.query(
          `UPDATE wallets
           SET balance = balance - ?, last_updated = NOW()
           WHERE wallet_id = ?`,
          [totalAmount, wallet.wallet_id]
        );

        const refCode = `SESS-${sessionId}-INV-${invoiceId}`;
        await conn.query(
          `INSERT INTO wallet_transactions
             (wallet_id, invoice_id, txn_type, amount, reference_code, description)
           VALUES (?, ?, 'SessionDebit', ?, ?, ?)`,
          [
            wallet.wallet_id,
            invoiceId,
            totalAmount,
            refCode,
            `Charging session #${sessionId} (${energyKwh} kWh @ ${ratePerKwh} PKR/kWh)`,
          ]
        );

        const [[freshWallet]] = await conn.query(
          `SELECT balance FROM wallets WHERE wallet_id = ?`,
          [wallet.wallet_id]
        );
        updatedBalance = freshWallet.balance;
      }
    }

    await conn.commit();

    return res.json({
      message: "Charging session completed",
      invoice_id: invoiceId,
      total_amount: totalAmount,
      invoice_status: invoiceStatus,
      wallet_balance: updatedBalance,
    });
  } catch (err) {
    await conn.rollback();
    console.error("Error ending session:", err);
    return res.status(500).json({ message: "Failed to end session" });
  } finally {
    conn.release();
  }
}