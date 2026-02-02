import nodemailer from "nodemailer";

export const sendInvoiceEmail = async (userEmail, planName, amount, paymentId) => {
  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL,
        pass: process.env.EMAIL_PASS,
      },
    });

    const date = new Date().toLocaleDateString();

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd;">
        <h2 style="color: #8b5cf6;">SocialPlane Invoice</h2>
        <p>Thank you for your subscription!</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
          <tr style="background-color: #f8f8f8;">
            <th style="padding: 10px; text-align: left; border-bottom: 1px solid #ddd;">Description</th>
            <th style="padding: 10px; text-align: right; border-bottom: 1px solid #ddd;">Details</th>
          </tr>
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #ddd;">Plan</td>
            <td style="padding: 10px; text-align: right; border-bottom: 1px solid #ddd;">${planName}</td>
          </tr>
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #ddd;">Payment ID</td>
            <td style="padding: 10px; text-align: right; border-bottom: 1px solid #ddd;">${paymentId}</td>
          </tr>
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #ddd;">Date</td>
            <td style="padding: 10px; text-align: right; border-bottom: 1px solid #ddd;">${date}</td>
          </tr>
          <tr style="font-weight: bold;">
            <td style="padding: 10px;">Total</td>
            <td style="padding: 10px; text-align: right;">₹${amount}</td>
          </tr>
        </table>

        <p style="margin-top: 30px; font-size: 0.9em; color: #666;">
          Questions Allowed: ${planName === 'GOLD' ? 'Unlimited' : (planName === 'SILVER' ? '10/day' : '5/day')}
        </p>
      </div>
    `;

    await transporter.sendMail({
      from: process.env.EMAIL,
      to: userEmail,
      subject: `Invoice: ${planName} Subscription Activated`,
      html: htmlContent,
    });
    console.log(`Invoice sent to ${userEmail}`);
  } catch (error) {
    console.error("Email send failed:", error);
  }
};
