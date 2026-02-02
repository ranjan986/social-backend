import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: String,
  email: String,
  phone: String,
  password: String,
  avatar: String,
  googleUid: String,
  isPublic: {
    type: Boolean,
    default: true,
  },

  friends: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  ],
  friendRequests: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  ],
  sentFriendRequests: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  ],
  forgotPasswordUsedAt: {
    type: Date,
    default: null,
  },
  subscription: {
    plan: {
      type: String,
      enum: ["FREE", "BRONZE", "SILVER", "GOLD"],
      default: "FREE",
    },
    expiresAt: Date, // If null = lifetime or not applicable (Free)
    questionsToday: { type: Number, default: 0 },
    lastQuestionDate: { type: Date, default: Date.now },
  },
  points: {
    type: Number,
    default: 0,
  },
  preferredLanguage: {
    type: String,
    default: "en",
  },
  loginHistory: [{
    ip: String,
    browser: String,
    os: String,
    device: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  bio: {
    type: String,
    default: "",
  }

}, { timestamps: true });

export default mongoose.model("User", userSchema);
