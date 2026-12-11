const Subscriber = require("../models/Subscriber");
const nodemailer = require("nodemailer");

// Gmail transporter
const createTransporter = () => {
    return nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_APP_PASSWORD
        }
    });
};

// Send Welcome Email
const sendWelcomeEmail = async (email) => {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
        throw new Error("Gmail credentials are missing.");
    }

    const transporter = createTransporter();

    const mailOptions = {
        from: `"FormalFit" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "Welcome to FormalFit Newsletter! 🎉",

        text: `Welcome to FormalFit!

Thank you for subscribing to our newsletter.

You will receive updates about our latest collections, fashion trends, special offers, and exclusive discounts.

Stay stylish with FormalFit!

Best Regards,
FormalFit Team`,

        html: `
            <div style="
                max-width: 600px;
                margin: auto;
                padding: 30px;
                font-family: Arial, sans-serif;
                background-color: #f8f9fa;
                color: #333;
                border-radius: 10px;
            ">
                <h1 style="color: #2f7d3c; text-align: center;">
                    Welcome to FormalFit!
                </h1>

                <h2 style="text-align: center;">
                    Thank You for Subscribing! 🎉
                </h2>

                <p style="font-size: 16px; line-height: 1.7;">
                    We're excited to have you as part of our community.
                </p>

                <p style="font-size: 16px; line-height: 1.7;">
                    You'll receive updates about our latest collections,
                    fashion trends, special offers, and exclusive discounts.
                </p>

                <div style="text-align: center; margin: 30px 0;">
                    <a
                        href="https://formal-fit.vercel.app/"
                        style="
                            background-color: #2f7d3c;
                            color: white;
                            padding: 12px 25px;
                            text-decoration: none;
                            border-radius: 5px;
                            font-weight: bold;
                        "
                    >
                        Visit FormalFit
                    </a>
                </div>

                <p style="text-align: center; color: #777;">
                    Stay Stylish with FormalFit!
                </p>

                <hr style="border: 1px solid #ddd;">

                <p style="
                    text-align: center;
                    font-size: 12px;
                    color: #999;
                ">
                    © ${new Date().getFullYear()} FormalFit. All rights reserved.
                </p>
            </div>
        `
    };

    await transporter.sendMail(mailOptions);
};

const sendStockOutEmail = async (email, productName, size = null) => {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
        throw new Error("Gmail credentials are missing.");
    }

    const transporter = createTransporter();

    const sizeText = size ? ` (Size: ${size})` : "";

    await transporter.sendMail({
        from: `"FormalFit" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "Sorry! Product Out of Stock - FormalFit",

        text: `Hello,

We're sorry! The product "${productName}"${sizeText} is no longer available.

Another customer successfully reserved the last available stock before your order could be confirmed.

Please visit FormalFit and explore our other collections.

Best Regards,
FormalFit Team`,

        html: `
            <div style="max-width:600px;margin:auto;padding:30px;
                font-family:Arial,sans-serif;background:#f8f9fa;
                color:#333;border-radius:10px;">
                <h1 style="color:#2f7d3c;text-align:center;">
                    FormalFit
                </h1>
                <h2>Sorry! Product Out of Stock</h2>
                <p>We're sorry! <strong>${productName}</strong>
                ${size ? `(Size: ${size})` : ""} is no longer available.</p>
                <p>Another customer successfully reserved the last
                available stock before your order could be confirmed.</p>
                <p>Please explore our other collections.</p>
                <a href="https://formal-fit.vercel.app/"
                   style="display:inline-block;background:#2f7d3c;
                   color:white;padding:12px 25px;text-decoration:none;
                   border-radius:5px;">
                    Visit FormalFit
                </a>
            </div>
        `
    });
};


// Create Subscription
const createSubscription = async (req, res) => {
    try {
        const email = String(req.body.email || "")
            .trim()
            .toLowerCase();

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        // Validate email
        if (!email || !emailRegex.test(email)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        // Check duplicate email
        const existingSubscriber = await Subscriber.findOne({ email });

        if (existingSubscriber) {
            return res.status(409).json({
                success: false,
                message: "This email is already subscribed."
            });
        }

        // Save subscriber to MongoDB
        const newSubscriber = await Subscriber.create({ email });

        // Send welcome email
        try {
            await sendWelcomeEmail(email);

            return res.status(201).json({
                success: true,
                emailSent: true,
                message: "Successfully subscribed! Please check your email."
            });

        } catch (emailError) {
            console.error("Welcome Email Error:", emailError);

            return res.status(201).json({
                success: true,
                emailSent: false,
                message: "Subscription successful, but the welcome email could not be sent."
            });
        }

    } catch (error) {
        console.error("Subscription Error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This email is already subscribed."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Something went wrong. Please try again later."
        });
    }
};

const sendBulkEmail = async (req, res) => {
    try {
        const subject = String(req.body.subject || "").trim();
        const message = String(req.body.message || "").trim();

        if (!subject || !message) {
            return res.status(400).json({
                success: false,
                message: "Subject and message are required."
            });
        }

        if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
            return res.status(500).json({
                success: false,
                message: "Email credentials are missing."
            });
        }

        const subscribers = await Subscriber.find().select("email");

        if (subscribers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No subscribers found."
            });
        }

        const transporter = createTransporter();

        const results = await Promise.allSettled(
            subscribers.map((subscriber) =>
                transporter.sendMail({
                    from: `"FormalFit" <${process.env.EMAIL_USER}>`,
                    to: subscriber.email,
                    subject,
                    text: message,
                    html: `
                        <div style="
                            max-width: 600px;
                            margin: auto;
                            padding: 30px;
                            font-family: Arial, sans-serif;
                            background: #f8f9fa;
                            color: #333;
                            border-radius: 10px;
                        ">
                            <h2 style="color: #2f7d3c;">
                                FormalFit
                            </h2>
                            <div style="line-height: 1.7; white-space: pre-wrap;">
                                ${message.replace(/&/g, "&amp;")
                            .replace(/</g, "&lt;")
                            .replace(/>/g, "&gt;")}
                            </div>
                            <hr style="border: 1px solid #ddd;">
                            <p style="color: #999; font-size: 12px;">
                                © ${new Date().getFullYear()} FormalFit.
                                All rights reserved.
                            </p>
                        </div>
                    `
                })
            )
        );

        const sent = results.filter(
            (result) => result.status === "fulfilled"
        ).length;
        results.forEach((result, index) => {
            if (result.status === "rejected") {
                console.error("Email failed:", {
                    email: subscribers[index].email,
                    error: result.reason?.message,
                    code: result.reason?.code,
                    response: result.reason?.response
                });
            }
        });
        const failed = results.length - sent;

        return res.status(200).json({
            success: true,
            total: subscribers.length,
            sent,
            failed,
            message: `Email sent to ${sent} subscribers. ${failed} failed.`
        });

    } catch (error) {
        console.error("Bulk Email Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to send bulk emails."
        });
    }
};


// Get All Subscribers (For Admin Dashboard)
const getSubscribers = async (req, res) => {
    try {
        const subscribers = await Subscriber.find()
            .select("email createdAt")
            .sort({ createdAt: -1 });

        const totalSubscribers = await Subscriber.countDocuments();

        return res.status(200).json({
            success: true,
            totalSubscribers,
            subscribers
        });

    } catch (error) {
        console.error("Get Subscribers Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch subscribers."
        });
    }
};

module.exports = {
    createSubscription,
    getSubscribers,
    sendBulkEmail,
    sendStockOutEmail
};