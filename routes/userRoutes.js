import express from "express";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Get Login History
router.get("/history", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('loginHistory');
        // Sort by most recent
        const history = (user.loginHistory || []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        res.json(history);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get Current User (Fresh Data)
router.get("/me", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select("-password");
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get Users (Find new friends)
router.get("/", authMiddleware, async (req, res) => {
    try {
        // Return users who are NOT the current user and NOT already friends
        // We can also support a search query
        const keyword = req.query.search
            ? {
                $or: [
                    { name: { $regex: req.query.search, $options: "i" } },
                    { email: { $regex: req.query.search, $options: "i" } },
                ],
            }
            : {};

        // Get current user to check friends list
        const currentUser = await User.findById(req.user.id);

        const users = await User.find({
            ...keyword,
            _id: { $ne: req.user.id, $nin: currentUser.friends }
        }).select("-password");

        const sanitizedUsers = users.map(u => {
            if (!u.isPublic) {
                const userObj = u.toObject();
                delete userObj.avatar;
                return userObj;
            }
            return u;
        });

        res.json(sanitizedUsers);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Add Friend
router.post("/:id/add", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        const friendId = req.params.id;

        if (user.friends.map(f => f.toString()).includes(friendId)) {
            return res.status(400).json({ message: "Already friends" });
        }

        user.friends.push(friendId);
        await user.save();

        // Also add to the other person's friends list (Mutual friendship)
        const friend = await User.findById(friendId);
        if (!friend.friends.includes(user._id)) {
            friend.friends.push(user._id);
            await friend.save();
        }

        res.json({ message: "Friend added successfully", friends: user.friends });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Remove Friend (Optional but good)
router.delete("/:id/remove", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        const friendId = req.params.id;

        user.friends = user.friends.filter(id => id.toString() !== friendId);
        await user.save();

        // Remove mutual
        const friend = await User.findById(friendId);
        friend.friends = friend.friends.filter(id => id.toString() !== req.user.id);
        await friend.save();

        res.json({ message: "Friend removed", friends: user.friends });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Update Profile (Name & Avatar)
router.put("/update", authMiddleware, async (req, res) => {
    try {
        const { name, avatar } = req.body;
        const updateData = {};

        if (name) updateData.name = name;
        if (avatar) updateData.avatar = avatar;

        const user = await User.findByIdAndUpdate(
            req.user.id,
            updateData,
            { new: true }
        ).select("-password");

        res.json({ message: "Profile updated successfully", user });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Update Privacy (Public/Private)
router.put("/privacy", authMiddleware, async (req, res) => {
    try {
        const { isPublic } = req.body;
        const user = await User.findByIdAndUpdate(
            req.user.id,
            { isPublic },
            { new: true }
        ).select("-password");
        res.json({ message: `Profile set to ${isPublic ? 'Public' : 'Private'}`, user });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get Private Profile by ID
router.get("/profile/:id", authMiddleware, async (req, res) => {
    try {
        const profileUser = await User.findById(req.params.id).select("-password");
        if (!profileUser) return res.status(404).json({ message: "User not found" });

        const isOwner = req.user.id === req.params.id;
        const isFriend = profileUser.friends.map(f => f.toString()).includes(req.user.id);

        if (!profileUser.isPublic && !isOwner && !isFriend) {
            // Limited data for private profiles
            return res.json({
                _id: profileUser._id,
                name: profileUser.name,
                isPublic: false,
                isPrivate: true, // Flag for frontend
                friendsCount: profileUser.friends.length,
                points: profileUser.points
            });
        }

        res.json(profileUser);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Delete Avatar
router.delete("/avatar", authMiddleware, async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(
            req.user.id,
            { $unset: { avatar: 1 } },
            { new: true }
        ).select("-password");

        res.json({ message: "Avatar deleted successfully", user });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

export default router;
