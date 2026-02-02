import Post from "../models/Post.js";
import User from "../models/User.js";

export const checkPostLimit = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const user = await User.findById(userId);
    const friendCount = user.friends.length;

    if (friendCount === 0) {
      return res.status(403).json({
        message: "Add friends to start posting on public page.",
      });
    }

    // Today's posts count
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const postsToday = await Post.countDocuments({
      user: userId,
      createdAt: { $gte: todayStart },
    });

    let allowedPosts;

    if (friendCount > 10) {
      allowedPosts = Infinity;
    } else {
      allowedPosts = friendCount; // 1 friend = 1 post, 2 = 2 posts
    }

    if (postsToday >= allowedPosts) {
      return res.status(429).json({
        message: `Daily post limit reached. Add more friends to post more.`,
      });
    }

    next();
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
