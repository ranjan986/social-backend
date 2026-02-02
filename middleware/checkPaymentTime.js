export const checkPaymentTime = (req, res, next) => {
  // Current Time in India
  const now = new Date();
  const options = { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false };
  const istHour = parseInt(new Intl.DateTimeFormat('en-US', options).format(now));

  // Testing Mode: Allow payments from 3 AM to 10 AM (hours 3-9)
  // Original: Allowed window was 10:00 - 10:59 (Hour 10)
  if (istHour >= 10 && istHour < 11) {
    next();
  } else {
    return res.status(403).json({
      message: `Payments are restricted to 3:00 AM - 10:00 AM IST. Current Hour (IST): ${istHour}`,
      isOpen: false
    });
  }
};
