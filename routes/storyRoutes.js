import express from "express";
import Story from "../models/Story.js";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Create Story
router.post("/", authMiddleware, async (req, res) => {
    try {
        const { media, type } = req.body;
        const story = await Story.create({
            user: req.user.id,
            media,
            type: type || 'image'
        });
        res.status(201).json(story);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get Stories Feed (Friends + Self)
router.get("/feed", authMiddleware, async (req, res) => {
    try {
        const currentUser = await User.findById(req.user.id);
        const friendIds = currentUser.friends || [];

        // Find stories from friends and self, created in last 24h
        // Actually MongoDB TTL handles deletion, so just find all
        const stories = await Story.find({
            user: { $in: [...friendIds, req.user.id] }
        })
            .populate('user', 'name avatar')
            .sort({ createdAt: 1 });

        // Group by user
        const groupedStories = {};
        stories.forEach(story => {
            const userId = story.user._id.toString();
            if (!groupedStories[userId]) {
                groupedStories[userId] = {
                    user: story.user,
                    stories: []
                };
            }
            groupedStories[userId].stories.push(story);
        });

        // Convert to array
        const feed = Object.values(groupedStories);

        // Move current user to front if exists
        const myStoriesIndex = feed.findIndex(s => s.user._id.toString() === req.user.id);
        if (myStoriesIndex > -1) {
            const myStories = feed.splice(myStoriesIndex, 1)[0];
            feed.unshift(myStories);
        }

        res.json(feed);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// View Story (Mark as viewed - optional expansion)
// For now, just simplistic fetch.

export default router;
