import crypto from "crypto";
import pool from "../config/db.js";

const MAX_TOPUP_AMOUNT = 100000;

export async function getWalletByUser(req, res) {
  try {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ message: "Valid userId is required" });
    }

    const [rows] = await pool.query(
      `SELECT wallet_id, user_id, balance, currency, last_updated
       FROM wallets
       WHERE user_id = ?`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Wallet not found for this user" });
    }

    return res.json(rows[0]);
  } catch (err) {
    console.error("Error fetching wallet:", err);
    return res.status(500).json({ message: "Failed to load wallet" });
  }
}

export async function getWalletTransactions(req, res) {
  try {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ message: "Valid userId is required" });
    }

    const [rows] = await pool.query(
      `SELECT wt.transaction_id, wt.wallet_id, wt.invoice_id, wt.txn_type,
              wt.amount, wt.reference_code, wt.description, wt.created_at
       FROM wallet_transactions wt
       INNER JOIN wallets w ON wt.wallet_id = w.wallet_id
       WHERE w.user_id = ?
       ORDER BY wt.transaction_id DESC
       LIMIT 30`,
      [userId]
    );

    return res.json(rows);
  } catch (err) {
    console.error("Error fetching wallet transactions:", err);
    return res.status(500).json({ message: "Failed to load wallet transactions" });
  }
}

export async function getInvoicesByUser(req, res) {
  try {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ message: "Valid userId is required" });
    }

    const [rows] = await pool.query(
      `SELECT invoice_id, session_id, user_id, wallet_id,
              energy_kwh, rate_per_kwh, total_amount, currency, status, issued_at
       FROM invoices
       WHERE user_id = ?
       ORDER BY invoice_id DESC
       LIMIT 30`,
      [userId]
    );

    return res.json(rows);
  } catch (err) {
    console.error("Error fetching invoices:", err);
    return res.status(500).json({ message: "Failed to load invoices" });
  }
}

export async function topUpWallet(req, res) {
  const conn = await pool.getConnection();
  try {
    const userId = Number(req.body.user_id);
    const amount = Number(req.body.amount);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ message: "Valid user_id is required" });
    }
    if (Number.isNaN(amount) || amount <= 0 || amount > MAX_TOPUP_AMOUNT) {
      return res.status(400).json({
        message: `Top-up amount must be between 1 and ${MAX_TOPUP_AMOUNT}`,
      });
    }

    await conn.beginTransaction();

    const [wallets] = await conn.query(
      `SELECT wallet_id, user_id, balance, currency, last_updated
       FROM wallets
       WHERE user_id = ?
       FOR UPDATE`,
      [userId]
    );

    if (wallets.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Wallet not found for this user" });
    }

    const wallet = wallets[0];

    await conn.query(
      `UPDATE wallets
       SET balance = balance + ?, last_updated = NOW()
       WHERE wallet_id = ?`,
      [amount, wallet.wallet_id]
    );

    const refCode = `TOPUP-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

    await conn.query(
      `INSERT INTO wallet_transactions
         (wallet_id, txn_type, amount, reference_code, description)
       VALUES (?, 'TopUp', ?, ?, ?)`,
      [wallet.wallet_id, amount, refCode, `Wallet top-up of ${amount} ${wallet.currency || "PKR"}`]
    );

    const [updated] = await conn.query(
      `SELECT wallet_id, user_id, balance, currency, last_updated
       FROM wallets
       WHERE wallet_id = ?`,
      [wallet.wallet_id]
    );

    await conn.commit();

    return res.status(201).json({
      message: "Wallet topped up successfully",
      wallet: updated[0],
      reference_code: refCode,
    });
  } catch (err) {
    await conn.rollback();
    console.error("Top-up error:", err);
    return res.status(500).json({ message: "Wallet top-up failed" });
  } finally {
    conn.release();
  }
}
export async function payInvoice(req, res) {
  const conn = await pool.getConnection();
  try {
    const userId = Number(req.body.user_id);
    const invoiceId = Number(req.body.invoice_id);

    if (!Number.isInteger(userId) || userId <= 0 || !Number.isInteger(invoiceId) || invoiceId <= 0) {
      return res.status(400).json({ message: "Valid user_id and invoice_id are required" });
    }

    await conn.beginTransaction();

    const [invoices] = await conn.query(
      `SELECT invoice_id, session_id, user_id, wallet_id, total_amount, currency, status
       FROM invoices
       WHERE invoice_id = ? AND user_id = ?
       FOR UPDATE`,
      [invoiceId, userId]
    );

    if (invoices.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Invoice not found for this user" });
    }

    const invoice = invoices[0];
    if (invoice.status === "Paid") {
      await conn.rollback();
      return res.status(400).json({ message: "Invoice is already Paid" });
    }

    const [wallets] = await conn.query(
      `SELECT wallet_id, balance, currency
       FROM wallets
       WHERE user_id = ?
       FOR UPDATE`,
      [userId]
    );

    if (wallets.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Wallet not found" });
    }

    const wallet = wallets[0];
    const amountDue = Number(invoice.total_amount);

    if (Number(wallet.balance) < amountDue) {
      await conn.rollback();
      return res.status(400).json({
        message: `Insufficient balance (${wallet.balance} ${wallet.currency || "PKR"}) for ${amountDue} ${invoice.currency || "PKR"} invoice`,
      });
    }

    await conn.query(
      `UPDATE wallets
       SET balance = balance - ?, last_updated = NOW()
       WHERE wallet_id = ?`,
      [amountDue, wallet.wallet_id]
    );

    await conn.query(
      `UPDATE invoices
       SET status = 'Paid', wallet_id = ?
       WHERE invoice_id = ?`,
      [wallet.wallet_id, invoiceId]
    );

    const refCode = `INV-${invoiceId}-${Date.now()}`;
    await conn.query(
      `INSERT INTO wallet_transactions
         (wallet_id, invoice_id, txn_type, amount, reference_code, description)
       VALUES (?, ?, 'SessionDebit', ?, ?, ?)`,
      [
        wallet.wallet_id,
        invoiceId,
        amountDue,
        refCode,
        `Payment for Invoice #${invoiceId} (Session #${invoice.session_id})`,
      ]
    );

    await conn.commit();

    return res.json({
      message: `Invoice #${invoiceId} paid (${amountDue} ${invoice.currency || "PKR"})`,
      invoice_id: invoiceId,
      status: "Paid",
    });
  } catch (err) {
    await conn.rollback();
    console.error("Pay invoice error:", err);
    return res.status(500).json({ message: "Failed to pay invoice" });
  } finally {
    conn.release();
  }
}