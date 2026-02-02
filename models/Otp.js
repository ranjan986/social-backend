import mongoose from "mongoose";

const otpSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  otp: String,
  type: { type: String, enum: ["EMAIL", "PHONE"] },
  expiresAt: Date,
}, { timestamps: true });

export default mongoose.model("Otp", otpSchema);
