import express from "express";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";
import Notification from "../models/Notification.js";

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
        const user = await User.findById(req.user.id)
            .select("-password")
            .populate('friendRequests', 'name avatar')
            .populate('sentFriendRequests', 'name avatar');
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

// Send Friend Request
router.post("/:id/request", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        const targetUser = await User.findById(req.params.id);

        if (!targetUser) return res.status(404).json({ message: "User not found" });

        // Check if already friends
        if (user.friends.includes(targetUser._id)) {
            return res.status(400).json({ message: "Already friends" });
        }

        // Check if already requested
        if (user.sentFriendRequests.includes(targetUser._id)) {
            return res.status(400).json({ message: "Request already sent" });
        }

        if (user.friendRequests.includes(targetUser._id)) {
            return res.status(400).json({ message: "They already sent you a request. Please accept it." });
        }

        // Update arrays
        user.sentFriendRequests.push(targetUser._id);
        targetUser.friendRequests.push(user._id);

        await user.save();
        await targetUser.save();

        // Send Notification
        await Notification.create({
            recipient: targetUser._id,
            sender: user._id,
            type: 'friend_request',
            text: 'sent you a friend request.',
        });

        res.json({ message: "Friend request sent", sentFriendRequests: user.sentFriendRequests });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Accept Friend Request
router.post("/:id/accept", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        const requesterId = req.params.id;
        const requester = await User.findById(requesterId);

        if (!requester) return res.status(404).json({ message: "User not found" });

        if (!user.friendRequests.includes(requesterId)) {
            return res.status(400).json({ message: "No request found from this user" });
        }

        // Add to friends list
        user.friends.push(requesterId);
        requester.friends.push(user._id);

        // Remove from request arrays
        user.friendRequests = user.friendRequests.filter(id => id.toString() !== requesterId);
        requester.sentFriendRequests = requester.sentFriendRequests.filter(id => id.toString() !== user._id.toString());

        await user.save();
        await requester.save();

        // Send Notification
        await Notification.create({
            recipient: requester._id,
            sender: user._id,
            type: 'friend_accept',
            text: 'accepted your friend request.',
        });

        // Delete the original request notification
        await Notification.deleteMany({
            recipient: user._id,
            sender: requester._id,
            type: 'friend_request'
        });

        res.json({ message: "Friend request accepted", friends: user.friends });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Reject Friend Request
router.delete("/:id/reject", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        const requesterId = req.params.id;
        const requester = await User.findById(requesterId);

        // Remove from request arrays
        user.friendRequests = user.friendRequests.filter(id => id.toString() !== requesterId);
        if (requester) {
            requester.sentFriendRequests = requester.sentFriendRequests.filter(id => id.toString() !== user._id.toString());
            await requester.save();
        }

        await user.save();

        // Delete notification
        await Notification.deleteMany({
            recipient: user._id,
            sender: requesterId,
            type: 'friend_request'
        });

        res.json({ message: "Friend request rejected" });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Cancel Sent Request
router.delete("/:id/cancel", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        const targetId = req.params.id;
        const targetUser = await User.findById(targetId);

        user.sentFriendRequests = user.sentFriendRequests.filter(id => id.toString() !== targetId);
        if (targetUser) {
            targetUser.friendRequests = targetUser.friendRequests.filter(id => id.toString() !== user._id.toString());
            await targetUser.save();
        }

        await user.save();

        // Delete notification
        await Notification.deleteMany({
            recipient: targetId,
            sender: user._id,
            type: 'friend_request'
        });

        res.json({ message: "Friend request cancelled" });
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
        const { name, avatar, bio } = req.body;
        const updateData = {};

        if (name) updateData.name = name;
        if (avatar) updateData.avatar = avatar;
        if (bio !== undefined) updateData.bio = bio;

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
                points: profileUser.points,
                bio: profileUser.bio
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
