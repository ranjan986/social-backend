import express from "express";
import Razorpay from "razorpay";
import crypto from "crypto";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { checkPaymentTime } from "../middleware/checkPaymentTime.js";
import { sendInvoiceEmail } from "../utils/sendInvoiceEmail.js";
import dotenv from "dotenv";

dotenv.config();

const router = express.Router();

// Validate Razorpay credentials
if (!process.env.RAZORPAY_KEY || !process.env.RAZORPAY_SECRET ||
  process.env.RAZORPAY_KEY === 'rzp_test_xxxxx' ||
  process.env.RAZORPAY_SECRET === 'xxxxxxxx') {
  console.error('⚠️  RAZORPAY CREDENTIALS NOT CONFIGURED!');
  console.error('Please update RAZORPAY_KEY and RAZORPAY_SECRET in .env file');
  console.error('Get your keys from: https://dashboard.razorpay.com/app/keys');
}

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY,
  key_secret: process.env.RAZORPAY_SECRET,
});

const PLAN_PRICES = {
  BRONZE: { amount: 100, name: "BRONZE" },
  SILVER: { amount: 300, name: "SILVER" },
  GOLD: { amount: 1000, name: "GOLD" },
};

// Create Order (Restricted to 3-10 AM IST)
router.post("/create-order", authMiddleware, checkPaymentTime, async (req, res) => {
  try {
    const { plan } = req.body;
    if (!PLAN_PRICES[plan]) return res.status(400).json({ message: "Invalid Plan" });

    const options = {
      amount: PLAN_PRICES[plan].amount * 100, // paise
      currency: "INR",
      receipt: `rcpt_${Date.now()}_${req.user.id}`,
    };

    console.log("Creating Razorpay order with options:", options);
    const order = await razorpay.orders.create(options);
    console.log("Order created successfully:", order.id);
    res.json({ ...order, key: process.env.RAZORPAY_KEY });
  } catch (error) {
    console.error("❌ Order Create Error:", error.message);
    console.error("Error details:", error);
    res.status(500).json({
      message: "Order creation failed",
      error: error.message,
      hint: "Check if Razorpay credentials are correctly configured in .env file"
    });
  }
});

// Verify Payment
router.post("/verify", authMiddleware, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan } = req.body;

    const generated_signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_SECRET)
      .update(razorpay_order_id + "|" + razorpay_payment_id)
      .digest("hex");

    if (generated_signature !== razorpay_signature) {
      return res.status(400).json({ message: "Invalid Payment Signature" });
    }

    const user = await User.findById(req.user.id);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 Days

    user.subscription = {
      plan: plan,
      expiresAt: expiresAt,
      questionsToday: 0,
      lastQuestionDate: new Date()
    };

    await user.save();

    // Send Invoice
    const planDetails = PLAN_PRICES[plan];
    if (planDetails) {
      await sendInvoiceEmail(user.email, planDetails.name, planDetails.amount, razorpay_payment_id);
    }

    res.json({ message: "Subscription activated successfully", user });
  } catch (error) {
    console.error("Payment Verify Error:", error);
    res.status(500).json({ message: "Verification failed" });
  }
});

export default router;
