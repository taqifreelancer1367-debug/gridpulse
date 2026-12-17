import crypto from "crypto";
import pool from "../config/db.js";

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return password === stored;
  const [salt, key] = stored.split(":");
  const hashBuffer = crypto.scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(key, "hex");
  if (hashBuffer.length !== keyBuffer.length) return false;
  return crypto.timingSafeEqual(hashBuffer, keyBuffer);
}

export async function registerUser(req, res) {
  try {
    const { full_name, email, phone, password, role_id } = req.body;
    const chosenRole = Number(role_id || 3); // Default to EV Driver (role_id = 3)

    if (!full_name || !email || !password) {
      return res.status(400).json({ message: "full_name, email, and password are required" });
    }
    if (![1, 2, 3].includes(chosenRole)) {
      return res.status(400).json({ message: "Invalid role_id" });
    }

    const [existing] = await pool.query(
      "SELECT user_id FROM users WHERE email = ?",
      [email.trim()]
    );
    if (existing.length > 0) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const [result] = await pool.query(
      `INSERT INTO users (role_id, full_name, email, phone, password_hash)
       VALUES (?, ?, ?, ?, ?)`,
      [chosenRole, full_name.trim(), email.trim(), phone || null, hashPassword(password)]
    );

    // Ensure a wallet exists even if the DB trigger isn't installed yet
    await pool.query(
      `INSERT IGNORE INTO wallets (user_id, balance, currency)
       VALUES (?, 0.00, 'PKR')`,
      [result.insertId]
    );

    const [users] = await pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.role_id, r.role_name, w.wallet_id, w.balance, w.currency
       FROM users u
       LEFT JOIN roles r ON u.role_id = r.role_id
       LEFT JOIN wallets w ON u.user_id = w.user_id
       WHERE u.user_id = ?`,
      [result.insertId]
    );

    return res.status(201).json({
      message: "Registered successfully",
      user: users[0],
    });
  } catch (err) {
    console.error("Register error:", err);
    return res.status(500).json({ message: "Registration failed" });
  }
}

export async function loginUser(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "email and password are required" });
    }

    const [rows] = await pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.password_hash, u.role_id,
              r.role_name, w.wallet_id, w.balance, w.currency
       FROM users u
       LEFT JOIN roles r ON u.role_id = r.role_id
       LEFT JOIN wallets w ON u.user_id = w.user_id
       WHERE u.email = ?`,
      [email.trim()]
    );

    if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const { password_hash, ...safeUser } = rows[0];
    return res.json({
      message: "Logged in",
      user: safeUser,
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "Login failed" });
  }
}