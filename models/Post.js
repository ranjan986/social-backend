import mongoose from "mongoose";

const postSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
  caption: String,
  media: [String], // images/videos urls
  likes: [
    { type: mongoose.Schema.Types.ObjectId, ref: "User" }
  ],
  comments: [
    {
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      text: String,
      createdAt: { type: Date, default: Date.now }
    }
  ],
  type: {
    type: String,
    enum: ['post', 'reel'],
    default: 'post'
  }
}, { timestamps: true });

export default mongoose.model("Post", postSchema);
