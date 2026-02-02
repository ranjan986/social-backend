import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });

export const register = async (req, res) => {
  const { name, email, password } = req.body;

  const exists = await User.findOne({ email });
  if (exists)
    return res.status(400).json({ message: "User already exists" });

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const user = await User.create({
    name,
    email,
    password: hashedPassword
  });

  res.status(201).json({
    _id: user._id,
    name: user.name,
    email: user.email,
    token: generateToken(user._id)
  });
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });
  if (!user)
    return res.status(401).json({ message: "Invalid credentials" });

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch)
    return res.status(401).json({ message: "Invalid credentials" });

  // Capture Login History
  const ip = req.ip || req.connection.remoteAddress;
  const userAgent = req.headers['user-agent'] || '';

  // Simple User-Agent Parser
  let browser = 'Unknown';
  let os = 'Unknown';

  if (userAgent.indexOf("Firefox") > -1) browser = "Mozilla Firefox";
  else if (userAgent.indexOf("SamsungBrowser") > -1) browser = "Samsung Internet";
  else if (userAgent.indexOf("Opera") > -1 || userAgent.indexOf("OPR") > -1) browser = "Opera";
  else if (userAgent.indexOf("Trident") > -1) browser = "Microsoft Internet Explorer";
  else if (userAgent.indexOf("Edge") > -1) browser = "Microsoft Edge";
  else if (userAgent.indexOf("Chrome") > -1) browser = "Google Chrome";
  else if (userAgent.indexOf("Safari") > -1) browser = "Apple Safari";

  if (userAgent.indexOf("Win") > -1) os = "Windows";
  else if (userAgent.indexOf("Mac") > -1) os = "MacOS";
  else if (userAgent.indexOf("Linux") > -1) os = "Linux";
  else if (userAgent.indexOf("Android") > -1) os = "Android";
  else if (userAgent.indexOf("like Mac") > -1) os = "iOS";

  user.loginHistory.push({
    ip,
    browser,
    os,
    device: userAgent // Storing full UA as device info for reference if needed
  });

  // Keep history size manageable (last 50 logins)
  if (user.loginHistory.length > 50) {
    user.loginHistory = user.loginHistory.slice(user.loginHistory.length - 50);
  }

  await user.save();

  res.json({
    _id: user._id,
    name: user.name,
    email: user.email,
    token: generateToken(user._id)
  });
};
