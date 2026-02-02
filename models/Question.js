import mongoose from "mongoose";

const questionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  text: String,
}, { timestamps: true });

export default mongoose.model("Question", questionSchema);
