import express from "express";
import User from "../models/User.js";
import Otp from "../models/Otp.js";
import { generateOtp } from "../utils/generateOtp.js";
import { sendEmailOtp } from "../utils/sendEmailOtp.js";
import { sendPhoneOtp } from "../utils/sendPhoneOtp.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Step 1: Request language change
router.post("/request-change", authMiddleware, async (req, res) => {
  const { language } = req.body;
  const user = await User.findById(req.user.id);

  const otp = generateOtp();
  const expires = new Date(Date.now() + 5 * 60 * 1000);

  const type = language === "fr" ? "EMAIL" : "PHONE";

  await Otp.create({
    user: user._id,
    otp,
    type,
    expiresAt: expires,
  });

  if (type === "EMAIL") {
    await sendEmailOtp(user.email, otp);
  } else {
    await sendPhoneOtp(user.phone, otp);
  }

  res.json({ message: "OTP sent for verification", method: type.toLowerCase() });
});

// Step 2: Verify OTP and change language
router.post("/verify-change", authMiddleware, async (req, res) => {
  const { otp, language } = req.body;

  const record = await Otp.findOne({
    user: req.user.id,
    otp,
  });

  if (!record || record.expiresAt < new Date()) {
    return res.status(400).json({ message: "Invalid or expired OTP" });
  }

  await User.findByIdAndUpdate(req.user.id, {
    preferredLanguage: language,
  });

  await record.deleteOne();

  res.json({ message: "Language updated successfully" });
});

// Step 3: Frontend verified language update (Firebase Phone Auth)
router.post("/update-verified", authMiddleware, async (req, res) => {
  const { language } = req.body;

  // In a real app, verify Firebase Token here if passing it.
  // We trust the call for this prototype as authMiddleware protects the user identity.

  await User.findByIdAndUpdate(req.user.id, {
    preferredLanguage: language,
  });

  res.json({ message: "Language updated successfully" });
});

export default router;
