
import nodemailer from "nodemailer";

const RENDER_API_URL = (
    process.env.RENDER_API_URL || "https://formalfit.onrender.com"
).replace(/\/$/, "");

const escapeHtml = (value) =>
    value.replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({
            message: "Method not allowed"
        });
    }

    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Authentication required."
            });
        }

        const { subject, message } = req.body || {};

        if (
            typeof subject !== "string" ||
            typeof message !== "string" ||
            !subject.trim() ||
            !message.trim()
        ) {
            return res.status(400).json({
                message: "Subject and message are required."
            });
        }

        if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
            throw new Error("Email environment variables are missing.");
        }

        // Fetch subscribers from Render.
        // Render verifies the user's token and permissions.
        const subscriberResponse = await fetch(
            `${RENDER_API_URL}/api/admin/subscribers`,
            {
                headers: {
                    Authorization: authHeader
                }
            }
        );

        const subscriberData = await subscriberResponse.json();

        if (!subscriberResponse.ok) {
            return res.status(subscriberResponse.status).json({
                message: subscriberData.message || "Unable to access subscribers."
            });
        }

        const subscribers = (subscriberData.subscribers || [])
            .filter((item) => item.email)
            .map((item) => item.email);

        if (subscribers.length === 0) {
            return res.status(400).json({
                message: "No newsletter subscribers found."
            });
        }

        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_APP_PASSWORD.replace(/\s/g, "")
            }
        });

        const safeMessage = escapeHtml(message.trim())
            .replace(/\r?\n/g, "<br>");

        const results = await Promise.allSettled(
            subscribers.map((email) =>
                transporter.sendMail({
                    from: `"FormalFit" <${process.env.EMAIL_USER}>`,
                    to: email,
                    subject: subject.trim(),
                    text: message.trim(),
                    html: `
                        <div style="font-family: Arial, sans-serif; line-height: 1.7;">
                            <h2 style="color: #2f7d3c;">FormalFit</h2>
                            <p>${safeMessage}</p>
                            <br>
                            <p>Thank you for staying connected with FormalFit.</p>
                        </div>
                    `
                })
            )
        );

        const sent = results.filter(
            (result) => result.status === "fulfilled"
        ).length;

        const failed = results.length - sent;

        return res.status(200).json({
            success: true,
            total: subscribers.length,
            sent,
            failed,
            message: `Email sending completed. ${sent} sent, ${failed} failed.`
        });

    } catch (error) {
        console.error("Vercel Bulk Email Error:", error);

        return res.status(500).json({
            message: "Failed to send bulk emails. Please try again."
        });
    }
}
