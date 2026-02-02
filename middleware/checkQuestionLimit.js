import Question from "../models/Question.js";

export const checkQuestionLimit = async (req, res, next) => {
  const user = req.user;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const questionsToday = await Question.countDocuments({
    user: user.id,
    createdAt: { $gte: todayStart },
  });

  let limit = 1;

  switch (user.subscription.plan) {
    case "BRONZE":
      limit = 5;
      break;
    case "SILVER":
      limit = 10;
      break;
    case "GOLD":
      limit = Infinity;
      break;
    default:
      limit = 1;
  }

  if (questionsToday >= limit) {
    return res.status(429).json({
      message: "Daily question limit reached for your plan.",
    });
  }

  next();
};
