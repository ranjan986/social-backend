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
            .populate('viewers', 'name avatar')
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

// Like/Unlike Story
router.put("/:id/like", authMiddleware, async (req, res) => {
    try {
        const story = await Story.findById(req.params.id);
        if (!story) return res.status(404).json({ message: "Story not found" });

        if (story.likes.includes(req.user.id)) {
            story.likes = story.likes.filter(id => id.toString() !== req.user.id);
        } else {
            story.likes.push(req.user.id);
        }

        await story.save();
        res.json(story);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Delete Story
router.delete("/:id", authMiddleware, async (req, res) => {
    try {
        const story = await Story.findById(req.params.id);
        if (!story) return res.status(404).json({ message: "Story not found" });

        if (story.user.toString() !== req.user.id) {
            return res.status(403).json({ message: "You can only delete your own stories" });
        }

        await story.deleteOne();
        res.json({ message: "Story deleted" });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// View Story
router.post("/:id/view", authMiddleware, async (req, res) => {
    try {
        const story = await Story.findById(req.params.id);
        if (!story) return res.status(404).json({ message: "Story not found" });

        // Don't count own views or duplicate views
        if (story.user.toString() !== req.user.id && !story.viewers.includes(req.user.id)) {
            story.viewers.push(req.user.id);
            await story.save();
        }

        res.json(story);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

export default router;
