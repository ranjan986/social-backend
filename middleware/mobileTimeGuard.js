export const mobileTimeGuard = (req, res, next) => {
  const { device } = req.clientInfo;

  if (device === "mobile") {
    const now = new Date();
    const ist = new Date(
      now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
    );

    const hour = ist.getHours();

    if (hour < 10 || hour >= 13) {
      return res.status(403).json({
        message: "Mobile login allowed only between 10:00 AM and 1:00 PM IST.",
      });
    }
  }

  next();
};
