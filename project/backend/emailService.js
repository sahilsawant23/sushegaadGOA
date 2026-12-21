const nodemailer = require('nodemailer');

// Create reusable transporter object using the default SMTP transport
const transporter = nodemailer.createTransport({
  service: 'gmail', // or use 'host' and 'port' if not using Gmail
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS, // Application-specific password recommended
  },
});

// Generic send email function
const sendEmail = async (to, subject, html) => {
  try {
    const info = await transporter.sendMail({
      from: `"Goa Tours" <${process.env.EMAIL_USER}>`, // sender address
      to: to, // list of receivers
      subject: subject, // Subject line
      html: html, // html body
    });
    console.log('Message sent: %s', info.messageId);
    return info;
  } catch (error) {
    console.error('Error sending email:', error);
    // Don't throw logic error, just log it so the app doesn't crash during a booking
    return null;
  }
};

const sendBookingConfirmation = async (booking, tour, user) => {
  const subject = `Booking Confirmation: ${tour.title}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2c3e50;">Booking Confirmed!</h2>
      <p>Dear ${user.full_name},</p>
      <p>Thank you for booking with us. Here are your tour details:</p>
      
      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
        <h3 style="margin-top: 0;">${tour.title}</h3>
        <p><strong>Date:</strong> ${new Date(booking.booking_date).toLocaleDateString()}</p>
        <p><strong>Guests:</strong> ${booking.guests}</p>
        <p><strong>Total Price:</strong> ₹${booking.total_price}</p>
      </div>

      <p>We look forward to seeing you!</p>
      <p>Best regards,<br/>Goa Tours Team</p>
    </div>
  `;
  return sendEmail(user.email, subject, html);
};

const sendBookingReminder = async (booking, tour, guide, user, adminEmail) => {
  // 1. Send to User
  const userSubject = `Reminder: Your tour is tomorrow! - ${tour.title}`;
  const userHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2c3e50;">Tour Reminder</h2>
      <p>Dear ${user.full_name},</p>
      <p>This is a reminder for your upcoming tour tomorrow:</p>
      
      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
        <h3 style="margin-top: 0;">${tour.title}</h3>
        <p><strong>Date:</strong> ${new Date(booking.booking_date).toLocaleDateString()}</p>
        <p><strong>Location:</strong> ${tour.destination_name || 'Meeting Point'}</p>
        ${guide ? `<p><strong>Your Guide:</strong> ${guide.name} (${guide.contact})</p>` : ''}
      </div>

      <p>See you soon!</p>
    </div>
  `;
  await sendEmail(user.email, userSubject, userHtml);

  // 2. Send to Admin
  if (adminEmail) {
    const adminSubject = `Tour Tomorrow: ${tour.title} (Booking #${booking.id})`;
    const adminHtml = `
      <div style="font-family: Arial, sans-serif;">
        <h3>Upcoming Tour Reminder</h3>
        <p><strong>Tour:</strong> ${tour.title}</p>
        <p><strong>Customer:</strong> ${user.full_name} (${user.email})</p>
        <p><strong>Date:</strong> ${new Date(booking.booking_date).toLocaleDateString()}</p>
        <p><strong>Guests:</strong> ${booking.guests}</p>
        <p><strong>Guide:</strong> ${guide ? guide.name : 'Not Assigned'}</p>
      </div>
    `;
    await sendEmail(adminEmail, adminSubject, adminHtml);
  }
};

const sendGuideAssignedEmail = async (booking, tour, guide, user) => {
  const subject = `Guide Assigned: ${tour.title}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2c3e50;">Guide Assigned!</h2>
      <p>Dear ${user.full_name},</p>
      <p>A guide has been assigned for your upcoming tour. Here are the details:</p>
      
      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
        <h3 style="margin-top: 0;">${tour.title}</h3>
        <p><strong>Date:</strong> ${new Date(booking.booking_date).toLocaleDateString()}</p>
        
        <div style="border-top: 1px solid #ddd; margin-top: 10px; padding-top: 10px;">
            <div style="text-align: center; margin-bottom: 15px;">
              <img src="${guide.image_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(guide.name)}&background=random`}" 
                   alt="${guide.name}" 
                   style="width: 80px; height: 80px; border-radius: 50%; object-fit: cover; border: 2px solid #ddd;" />
            </div>
            <p><strong>Guide Name:</strong> ${guide.name}</p>
            <p><strong>Contact:</strong> ${guide.contact}</p>
            <p><strong>Specialty:</strong> ${guide.specialty || 'General'}</p>
            ${guide.languages ? `<p><strong>Languages:</strong> ${guide.languages}</p>` : ''}
            ${guide.experience_years ? `<p><strong>Experience:</strong> ${guide.experience_years} Years</p>` : ''}
        </div>
      </div>

      <p>Your guide will meet you at the designated meeting point.</p>
      <p>Best regards,<br/>Goa Tours Team</p>
    </div>
  `;
  return sendEmail(user.email, subject, html);
};

const sendPasswordResetEmail = async (email, resetLink) => {
  const subject = 'Reset Your Password - Goa Tours';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2c3e50;">Password Reset Request</h2>
      <p>Hello,</p>
      <p>We received a request to reset your password. If this was you, please click the button below to set a new password:</p>
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${resetLink}" style="background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">Reset Password</a>
      </div>

      <p>This link will expire in 1 hour.</p>
      <p>If you didn't request this, you can safely ignore this email.</p>
      
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
      <p style="color: #666; font-size: 12px;">सुशेगादGoa</p>
    </div>
  `;
  return sendEmail(email, subject, html);
};

const sendItineraryRequestEmail = async (reqData) => {
  const { requestId, name, email, phone, startDate, travelers, days, budget, interests, notes, itinerary } = reqData;

  const daysHtml = (itinerary || []).map(day => `
    <div style="margin-bottom: 14px; padding: 12px; background: #f8fafc; border-left: 4px solid #2563eb; border-radius: 4px;">
      <h4 style="margin: 0 0 8px 0; color: #1e3a8a;">${day.title || `Day ${day.day}`}</h4>
      <ul style="margin: 0; padding-left: 18px;">
        ${(day.activities || []).map(a => `
          <li style="margin-bottom: 6px;">
            <strong>${a.time || ''}: ${a.place || ''}</strong>
            ${a.budget ? ` (${a.budget})` : ''}
            <br/><span style="color: #475569; font-size: 13px;">${a.description || ''}</span>
          </li>
        `).join('')}
      </ul>
    </div>
  `).join('');

  const customerHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto;">
      <h2 style="color: #1e3a8a;">Custom Goa Trip Request Received!</h2>
      <p>Dear ${name},</p>
      <p>Thank you for sharing your AI-planned Goa itinerary with <strong>Sushegaad GOA</strong>. Our travel team will review your schedule and arrange everything as requested.</p>
      <div style="background: #eff6ff; padding: 14px; border-radius: 6px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Request Reference:</strong> ${requestId}</p>
        <p style="margin: 4px 0;"><strong>Duration:</strong> ${days} Days | <strong>Travelers:</strong> ${travelers || 1} | <strong>Budget:</strong> ${budget || 'Flexible'}</p>
        ${startDate ? `<p style="margin: 4px 0;"><strong>Preferred Start Date:</strong> ${startDate}</p>` : ''}
        ${notes ? `<p style="margin: 4px 0;"><strong>Your Notes:</strong> ${notes}</p>` : ''}
      </div>
      <h3>Your Requested Itinerary</h3>
      ${daysHtml}
      <p>We will reach out to you at <strong>${phone}</strong> or <strong>${email}</strong> shortly!</p>
      <p>Best regards,<br/>Sushegaad GOA Team</p>
    </div>
  `;

  await sendEmail(email, `Trip Arrangement Request Received (${requestId}) - Sushegaad GOA`, customerHtml);

  if (process.env.EMAIL_USER) {
    const adminHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto;">
        <h2 style="color: #0f172a;">New Custom Itinerary Arrangement Request (${requestId})</h2>
        <p><strong>Customer:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email} | <strong>Phone/WhatsApp:</strong> ${phone}</p>
        <p><strong>Days:</strong> ${days} | <strong>Travelers:</strong> ${travelers || 1} | <strong>Budget:</strong> ${budget || 'Flexible'}</p>
        <p><strong>Start Date:</strong> ${startDate || 'Not specified'}</p>
        <p><strong>Interests:</strong> ${interests || 'General'}</p>
        <p><strong>Customer Customizations / Needs:</strong> ${notes || 'None'}</p>
        <hr/>
        ${daysHtml}
      </div>
    `;
    await sendEmail(process.env.EMAIL_USER, `New Custom Trip Request ${requestId} from ${name}`, adminHtml);
  }
};

const sendMarketplaceOrderEmail = async ({ orderRef, customerName, customerEmail, totalAmount, items, paymentId }) => {
  const itemsHtml = (items || []).map(i => `
    <li><strong>${i.title || i.name}</strong> &times; ${i.quantity || 1} — ₹${Number(i.price || 0) * Number(i.quantity || 1)}</li>
  `).join('');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #b45309;">Authentic Goan Marketplace — Order Confirmed!</h2>
      <p>Dear ${customerName},</p>
      <p>Thank you for supporting Goan artisans! Your payment has been verified.</p>
      <div style="background: #fffbeb; padding: 14px; border-radius: 6px; margin: 16px 0; border-left: 4px solid #d97706;">
        <p style="margin: 4px 0;"><strong>Order Reference:</strong> ${orderRef}</p>
        <p style="margin: 4px 0;"><strong>Payment ID:</strong> ${paymentId}</p>
        <p style="margin: 4px 0;"><strong>Total Paid:</strong> ₹${totalAmount}</p>
      </div>
      <ul>${itemsHtml}</ul>
      <p>Our local artisan partners are preparing your items for dispatch.</p>
      <p>Best regards,<br/>Sushegaad GOA Marketplace</p>
    </div>
  `;
  return sendEmail(customerEmail, `Order Confirmed (${orderRef}) - Sushegaad GOA Marketplace`, html);
};

const sendPaymentReceiptEmail = async ({ paymentRef, category, title, customerName, customerEmail, amount, paymentId, detailsText }) => {
  const categoryLabels = {
    marketplace: 'Authentic Goan Marketplace',
    bundle: 'Dynamic Vacation Bundle Builder',
    culinary: 'Goan Culinary & Home Dining',
    tour: 'Tours & Experiences',
    rental: 'Scooter & Car Rentals'
  };
  const label = categoryLabels[category] || 'Sushegaad GOA Booking';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto;">
      <h2 style="color: #1e3a8a;">Payment Receipt — ${label}</h2>
      <p>Dear ${customerName},</p>
      <p>Your Razorpay payment has been verified and confirmed. Here is your official receipt:</p>
      <div style="background: #f8fafc; padding: 16px; border-radius: 8px; margin: 16px 0; border-left: 4px solid #2563eb;">
        <p style="margin: 4px 0;"><strong>Receipt Reference:</strong> ${paymentRef}</p>
        <p style="margin: 4px 0;"><strong>Razorpay Payment ID:</strong> ${paymentId}</p>
        <p style="margin: 4px 0;"><strong>Category:</strong> ${label}</p>
        <p style="margin: 4px 0;"><strong>Item / Package:</strong> ${title}</p>
        <p style="margin: 4px 0;"><strong>Total Paid:</strong> ₹${Number(amount).toLocaleString('en-IN')}</p>
        ${detailsText ? `<p style="margin: 8px 0 0 0; color: #475569; font-size: 13px;">${detailsText}</p>` : ''}
      </div>
      <p>You can view and download your payment receipt anytime from your Profile → Payments page.</p>
      <p>Best regards,<br/>Sushegaad GOA Team</p>
    </div>
  `;
  return sendEmail(customerEmail, `Payment Receipt (${paymentRef}) - ${label}`, html);
};

module.exports = {
  sendBookingConfirmation,
  sendBookingReminder,
  sendGuideAssignedEmail,
  sendPasswordResetEmail,
  sendItineraryRequestEmail,
  sendMarketplaceOrderEmail,
  sendPaymentReceiptEmail
};
