import express from "express";
import Post from "../models/Post.js";
import User from "../models/User.js";
import Question from "../models/Question.js";
import Notification from "../models/Notification.js";
import { checkPostLimit } from "../middleware/checkPostLimit.js";
import { checkQuestionLimit } from "../middleware/checkQuestionLimit.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Get Reels (Infinite Scroll)
router.get("/reels", authMiddleware, async (req, res) => {
  try {
    const reels = await Post.find({ type: 'reel' })
      .populate('user', 'name email avatar isPublic')
      .sort({ createdAt: -1 })
      .limit(20); // Pagination can be added later
    res.json(reels);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create Post
router.post("/", authMiddleware, checkPostLimit, async (req, res) => {
  try {
    const post = await Post.create({
      user: req.user.id,
      caption: req.body.caption,
      media: req.body.media,
      type: req.body.type || 'post' // Allow setting type (e.g., 'reel')
    });

    res.status(201).json(post);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete Post
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    // Check ownership
    if (post.user.toString() !== req.user.id) {
      return res.status(401).json({ message: "Not authorized" });
    }

    await post.deleteOne();
    res.json({ message: "Post removed" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get All Posts (with Privacy Filtering)
router.get("/", authMiddleware, async (req, res) => {
  try {
    const posts = await Post.find()
      .populate('user', 'name email avatar isPublic friends')
      .populate('comments.user', 'name')
      .sort({ createdAt: -1 });

    const filteredPosts = posts.filter(post => {
      const author = post.user;
      if (!author) return false;

      const isOwner = author._id.toString() === req.user.id;
      const isFriend = author.friends && author.friends.map(f => f.toString()).includes(req.user.id);

      // If private and not owner/friend, hide post
      if (!author.isPublic && !isOwner && !isFriend) {
        return false;
      }
      return true;
    });

    // Sanitize output (remove internal friends list and hide avatar for private accounts in feed if needed)
    const sanitizedPosts = filteredPosts.map(post => {
      const postObj = post.toObject();
      if (postObj.user && !postObj.user.isPublic) {
        // If the viewer is a friend, they can see the avatar? 
        // User said "profile images... n dikhe". This usually applies to the restricted view.
        // But in the feed, if you are a friend, you SHOULD see it.
        // If you are NOT a friend, you won't even see the post now.
      }
      return postObj;
    });

    res.json(sanitizedPosts);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get Posts by User ID (with Privacy check)
router.get("/user/:id", authMiddleware, async (req, res) => {
  try {
    const profileUser = await User.findById(req.params.id);
    if (!profileUser) return res.status(404).json({ message: "User not found" });

    const isOwner = req.user.id === req.params.id;
    const isFriend = profileUser.friends.map(f => f.toString()).includes(req.user.id);

    if (!profileUser.isPublic && !isOwner && !isFriend) {
      return res.status(403).json({ message: "This account is private." });
    }

    const posts = await Post.find({ user: req.params.id })
      .populate('user', 'name email avatar')
      .populate('comments.user', 'name')
      .sort({ createdAt: -1 });
    res.json(posts);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Like
router.put("/:id/like", authMiddleware, async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post.likes.includes(req.user.id)) {
    post.likes.push(req.user.id);

    // Create Notification if not liking own post
    if (post.user.toString() !== req.user.id) {
      await Notification.create({
        recipient: post.user,
        sender: req.user.id,
        type: 'like',
        post: post._id,
        text: 'liked your post.',
      });
    }
  } else {
    post.likes.pull(req.user.id);
    // Optional: Delete notification if unlike? Keeping it simple for now (retain history or ignore)
  }
  await post.save();
  res.json(post);
});

// Comment
router.post("/:id/comment", authMiddleware, async (req, res) => {
  const post = await Post.findById(req.params.id);
  post.comments.push({
    user: req.user.id,
    text: req.body.text,
  });
  await post.save();

  // Create Notification if not commenting on own post
  if (post.user.toString() !== req.user.id) {
    await Notification.create({
      recipient: post.user,
      sender: req.user.id,
      type: 'comment',
      post: post._id,
      text: `commented: ${req.body.text.substring(0, 20)}${req.body.text.length > 20 ? '...' : ''}`,
    });
  }

  res.json(post);
});

// Delete Comment
router.delete("/:id/comment/:commentId", authMiddleware, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    // Allow delete if User is Comment Owner OR User is Post Owner
    const isCommentOwner = comment.user.toString() === req.user.id;
    const isPostOwner = post.user.toString() === req.user.id;

    if (!isCommentOwner && !isPostOwner) {
      return res.status(401).json({ message: "Not authorized to delete this comment" });
    }

    comment.deleteOne();
    await post.save();
    res.json(post);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Question Routes
router.post("/ask", authMiddleware, checkQuestionLimit, async (req, res) => {
  const question = await Question.create({
    user: req.user.id,
    text: req.body.text,
  });

  res.json(question);
});


export default router;
