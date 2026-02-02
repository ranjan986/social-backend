import express from "express";
import User from "../models/User.js";

const router = express.Router();

// Get top 50 users by points
router.get("/top", async (req, res) => {
    try {
        const topUsers = await User.find()
            .select("name email points subscription.plan")
            .sort({ points: -1 })
            .limit(50);

        const leaderboard = topUsers.map((user, index) => ({
            rank: index + 1,
            name: user.name,
            email: user.email,
            points: user.points,
            plan: user.subscription?.plan || "FREE",
            _id: user._id
        }));

        res.json(leaderboard);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get specific user's rank
router.get("/user/:id", async (req, res) => {
    try {
        const allUsers = await User.find().select("_id points").sort({ points: -1 });
        const userRank = allUsers.findIndex(u => u._id.toString() === req.params.id) + 1;

        if (userRank === 0) {
            return res.status(404).json({ message: "User not found" });
        }

        res.json({ rank: userRank, totalUsers: allUsers.length });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

export default router;
