import express from "express";
import Answer from "../models/Answer.js";
import User from "../models/User.js";
import Question from "../models/Question.js";
import Notification from "../models/Notification.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Get answers for a question
router.get("/:questionId", async (req, res) => {
  try {
    const answers = await Answer.find({ question: req.params.questionId })
      .populate('user', 'name email')
      .sort({ createdAt: -1 });
    res.json(answers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/:questionId/answer", authMiddleware, async (req, res) => {
  const answer = await Answer.create({
    user: req.user.id,
    question: req.params.questionId,
    text: req.body.text,
  });

  await User.findByIdAndUpdate(req.user.id, {
    $inc: { points: 5 },
  });

  res.json(answer);
});

router.put("/:id/upvote", authMiddleware, async (req, res) => {
  const answer = await Answer.findById(req.params.id);

  if (answer.upvotes.includes(req.user.id)) {
    // Remove Upvote
    answer.upvotes.pull(req.user.id);

    // Reverse Bonus if applicable
    if (answer.bonusAwarded && answer.upvotes.length < 5) {
      await User.findByIdAndUpdate(answer.user, { $inc: { points: -5 } });
      answer.bonusAwarded = false;
    }
  } else {
    // Add Upvote
    answer.upvotes.push(req.user.id);

    // Remove Downvote if exists (optional, usually standard behavior)
    if (answer.downvotes.includes(req.user.id)) {
      answer.downvotes.pull(req.user.id);
      await User.findByIdAndUpdate(answer.user, { $inc: { points: 1 } }); // Refund downvote penalty
    }

    // Award Bonus
    if (answer.upvotes.length >= 5 && !answer.bonusAwarded) {
      await User.findByIdAndUpdate(answer.user, { $inc: { points: 5 } });
      answer.bonusAwarded = true;
    }
  }

  await answer.save();
  res.json(answer);
});

router.put("/:id/downvote", authMiddleware, async (req, res) => {
  const answer = await Answer.findById(req.params.id);

  if (answer.downvotes.includes(req.user.id)) {
    // Remove Downvote
    answer.downvotes.pull(req.user.id);
    await User.findByIdAndUpdate(answer.user, { $inc: { points: 1 } }); // Refund penalty
  } else {
    // Add Downvote
    answer.downvotes.push(req.user.id);
    await User.findByIdAndUpdate(answer.user, { $inc: { points: -1 } }); // Apply penalty

    // Remove Upvote if exists
    if (answer.upvotes.includes(req.user.id)) {
      answer.upvotes.pull(req.user.id);
      // Check if we need to reverse bonus because valid upvotes dropped
      if (answer.bonusAwarded && answer.upvotes.length < 5) {
        await User.findByIdAndUpdate(answer.user, { $inc: { points: -5 } });
        answer.bonusAwarded = false;
      }
    }
  }

  await answer.save();
  res.json(answer);
});

router.delete("/:id", authMiddleware, async (req, res) => {
  const answer = await Answer.findById(req.params.id);

  await User.findByIdAndUpdate(answer.user, {
    $inc: { points: -5 },
  });

  await answer.deleteOne();

  res.json({ message: "Answer removed, points deducted" });
});

export default router;