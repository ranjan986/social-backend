import express from "express";
import Question from "../models/Question.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Get all questions
router.get("/", async (req, res) => {
    try {
        const questions = await Question.find()
            .populate('user', 'name email')
            .sort({ createdAt: -1 });
        res.json(questions);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get user's question count for today
router.get("/my-count", authMiddleware, async (req, res) => {
    try {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        const count = await Question.countDocuments({
            user: req.user.id,
            createdAt: { $gte: todayStart }
        });

        res.json({ count });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

export default router;
