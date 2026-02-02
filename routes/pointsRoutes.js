import express from "express";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/transfer", authMiddleware, async (req, res) => {
  const { recipientEmail, amount } = req.body;

  const sender = await User.findById(req.user.id);
  const receiver = await User.findOne({ email: recipientEmail });

  if (!receiver) {
    return res.status(404).json({ message: "Recipient not found" });
  }

  if (sender.points <= 10) {
    return res.status(403).json({
      message: "You must have more than 10 points to transfer.",
    });
  }

  if (sender.points < amount) {
    return res.status(400).json({
      message: "Insufficient points.",
    });
  }

  await User.findByIdAndUpdate(sender._id, {
    $inc: { points: -amount },
  });

  await User.findByIdAndUpdate(receiver._id, {
    $inc: { points: amount },
  });

  res.json({ message: "Points transferred successfully" });
});

export default router;