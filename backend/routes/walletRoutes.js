import express from "express";
import {
  getWalletByUser,
  getWalletTransactions,
  getInvoicesByUser,
  topUpWallet,
  payInvoice
} from "../controllers/walletController.js";

const router = express.Router();

router.get("/:userId/transactions", getWalletTransactions);
router.get("/:userId/invoices", getInvoicesByUser);
router.get("/:userId", getWalletByUser);
router.post("/topup", topUpWallet);
router.post("/pay-invoice", payInvoice);

export default router;