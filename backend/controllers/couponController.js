
const mongoose = require("mongoose");
const Coupon = require("../models/Coupon");

const normalizeCode = (code) => String(code || "").trim().toUpperCase();

const validateCouponData = (body) => {
    const {
        code,
        discountType,
        discountValue,
        minimumOrderAmount,
        maximumDiscount,
        startDate,
        endDate,
        usageLimit,
        scope = "all",
        category
    } = body;

    if (!code || !/^[A-Z0-9_-]{3,30}$/i.test(String(code).trim())) {
        throw new Error(
            "Coupon code must be 3-30 characters (letters, numbers, _ or -)."
        );
    }

    if (!["percentage", "fixed"].includes(discountType)) {
        throw new Error("Discount type must be percentage or fixed.");
    }

    if (!["all", "category"].includes(scope)) {
        throw new Error("Invalid coupon scope.");
    }

    if (scope === "category" && (!category || !category.trim())) {
        throw new Error("Category is required for category coupons.");
    }

    const value = Number(discountValue);
    const minimum = Number(minimumOrderAmount ?? 0);

    const maximum =
        maximumDiscount === "" ||
            maximumDiscount === null ||
            maximumDiscount === undefined
            ? null
            : Number(maximumDiscount);

    const limit =
        usageLimit === "" ||
            usageLimit === null ||
            usageLimit === undefined
            ? null
            : Number(usageLimit);

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (!Number.isFinite(value) || value <= 0) {
        throw new Error("Discount value must be greater than 0.");
    }

    if (discountType === "percentage" && value > 100) {
        throw new Error("Percentage discount cannot exceed 100%.");
    }

    if (!Number.isFinite(minimum) || minimum < 0) {
        throw new Error("Minimum order amount must be 0 or greater.");
    }

    if (
        maximum !== null &&
        (
            !Number.isFinite(maximum) ||
            maximum < 0 ||
            discountType !== "percentage"
        )
    ) {
        throw new Error(
            "Maximum discount is only allowed for percentage coupons."
        );
    }

    if (
        limit !== null &&
        (!Number.isInteger(limit) || limit < 1)
    ) {
        throw new Error("Usage limit must be a positive whole number.");
    }

    if (
        !startDate ||
        !endDate ||
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime()) ||
        end <= start
    ) {
        throw new Error("Please provide valid coupon start and end dates.");
    }

    return {
        code: normalizeCode(code),
        discountType,
        discountValue: value,
        minimumOrderAmount: minimum,
        maximumDiscount: maximum,
        startDate: start,
        endDate: end,
        usageLimit: limit,
        scope,
        category: scope === "category" ? category.trim() : null
    };
};

// Create coupon
exports.createCoupon = async (req, res) => {
    try {
        const couponData = validateCouponData(req.body);

        const existingCoupon = await Coupon.findOne({
            code: couponData.code
        });

        if (existingCoupon) {
            return res.status(409).json({
                message: "This coupon code already exists."
            });
        }

        const coupon = await Coupon.create({
            ...couponData,
            isActive: req.body.isActive !== false,
            usedCount: 0,
            createdBy: req.user._id
        });

        return res.status(201).json({
            message: "Coupon created successfully.",
            coupon
        });
    } catch (error) {
        console.error("Create coupon error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "This coupon code already exists."
            });
        }

        return res.status(400).json({
            message: error.message || "Failed to create coupon."
        });
    }
};

// Get all coupons
exports.getCoupons = async (req, res) => {
    try {
        const coupons = await Coupon.find()
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        return res.json(coupons);
    } catch (error) {
        console.error("Get coupons error:", error);

        return res.status(500).json({
            message: "Failed to load coupons."
        });
    }
};

// Update coupon
exports.updateCoupon = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid coupon ID."
            });
        }

        const coupon = await Coupon.findById(req.params.id);

        if (!coupon) {
            return res.status(404).json({
                message: "Coupon not found."
            });
        }

        const couponData = validateCouponData(req.body);

        const duplicate = await Coupon.findOne({
            code: couponData.code,
            _id: { $ne: coupon._id }
        });

        if (duplicate) {
            return res.status(409).json({
                message: "This coupon code already exists."
            });
        }

        if (
            couponData.usageLimit !== null &&
            couponData.usageLimit < coupon.usedCount
        ) {
            return res.status(400).json({
                message:
                    "Usage limit cannot be lower than the number of times this coupon has already been used."
            });
        }

        Object.assign(coupon, couponData);

        if (typeof req.body.isActive === "boolean") {
            coupon.isActive = req.body.isActive;
        }

        await coupon.save();

        return res.json({
            message: "Coupon updated successfully.",
            coupon
        });
    } catch (error) {
        console.error("Update coupon error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "This coupon code already exists."
            });
        }

        return res.status(400).json({
            message: error.message || "Failed to update coupon."
        });
    }
};

// Delete coupon
exports.deleteCoupon = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid coupon ID."
            });
        }

        const coupon = await Coupon.findById(req.params.id);

        if (!coupon) {
            return res.status(404).json({
                message: "Coupon not found."
            });
        }

        if (coupon.usedCount > 0) {
            return res.status(400).json({
                message:
                    "This coupon has already been used. Deactivate it instead of deleting it."
            });
        }

        await coupon.deleteOne();

        return res.json({
            message: "Coupon deleted successfully."
        });
    } catch (error) {
        console.error("Delete coupon error:", error);

        return res.status(500).json({
            message: "Failed to delete coupon."
        });
    }
};

// Activate or deactivate coupon
exports.toggleCouponStatus = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid coupon ID."
            });
        }

        const coupon = await Coupon.findById(req.params.id);

        if (!coupon) {
            return res.status(404).json({
                message: "Coupon not found."
            });
        }

        coupon.isActive = !coupon.isActive;
        await coupon.save();

        return res.json({
            message: `Coupon ${coupon.isActive ? "activated" : "deactivated"} successfully.`,
            coupon
        });
    } catch (error) {
        console.error("Toggle coupon status error:", error);

        return res.status(500).json({
            message: "Failed to update coupon status."
        });
    }
};

// Customer coupon validation (preview only)
exports.validateCoupon = async (req, res) => {
    try {
        const code = normalizeCode(req.body.code);
        const amount = Number(req.body.amount);

        if (!code) {
            return res.status(400).json({
                message: "Please enter a coupon code."
            });
        }

        if (!Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({
                message: "Invalid eligible order amount."
            });
        }

        const coupon = await Coupon.findOne({ code });

        if (!coupon || !coupon.isActive) {
            return res.status(404).json({
                message: "Invalid or inactive coupon code."
            });
        }

        const now = new Date();

        if (now < coupon.startDate || now > coupon.endDate) {
            return res.status(400).json({
                message: "This coupon is not currently available."
            });
        }

        if (
            coupon.usageLimit !== null &&
            coupon.usedCount >= coupon.usageLimit
        ) {
            return res.status(400).json({
                message: "This coupon has reached its usage limit."
            });
        }

        if (amount < coupon.minimumOrderAmount) {
            return res.status(400).json({
                message: `Minimum eligible order amount for this coupon is $${coupon.minimumOrderAmount.toFixed(2)}.`
            });
        }

        let discountAmount =
            coupon.discountType === "percentage"
                ? amount * coupon.discountValue / 100
                : coupon.discountValue;

        if (
            coupon.discountType === "percentage" &&
            coupon.maximumDiscount !== null
        ) {
            discountAmount = Math.min(
                discountAmount,
                coupon.maximumDiscount
            );
        }

        discountAmount = Number(
            Math.min(discountAmount, amount).toFixed(2)
        );

        return res.json({
            valid: true,
            code: coupon.code,
            scope: coupon.scope || "all",
            category: coupon.category || null,
            discountType: coupon.discountType,
            discountValue: coupon.discountValue,
            validatedSubtotal: Number(amount.toFixed(2)),
            discountAmount,
            message: "Coupon applied successfully."
        });
    } catch (error) {
        console.error("Validate coupon error:", error);

        return res.status(500).json({
            message: "Failed to validate coupon."
        });
    }
};
