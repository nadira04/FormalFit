
const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema(
    {
        code: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            uppercase: true
        },

        discountType: {
            type: String,
            enum: ["percentage", "fixed"],
            required: true
        },

        discountValue: {
            type: Number,
            required: true,
            min: 0
        },
        scope: {
            type: String,
            enum: ["all", "category"],
            default: "all",
            required: true
        },
        category: {
            type: String,
            trim: true,
            default: null
        },
        minimumOrderAmount: {
            type: Number,
            default: 0,
            min: 0
        },

        maximumDiscount: {
            type: Number,
            default: null,
            min: 0
        },

        startDate: {
            type: Date,
            required: true
        },

        endDate: {
            type: Date,
            required: true
        },

        usageLimit: {
            type: Number,
            default: null,
            min: 1
        },

        usedCount: {
            type: Number,
            default: 0,
            min: 0
        },

        isActive: {
            type: Boolean,
            default: true
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

// Validate coupon settings
couponSchema.pre("validate", function (next) {
    if (this.scope === "category" && !this.category) {
        this.invalidate("category", "Category is required for category coupon");
    }

    if (this.scope === "all") {
        this.category = null;
    }
    if (this.discountType === "percentage" && this.discountValue > 100) {
        this.invalidate(
            "discountValue",
            "Percentage discount cannot exceed 100%"
        );
    }

    if (this.discountValue <= 0) {
        this.invalidate(
            "discountValue",
            "Discount value must be greater than 0"
        );
    }

    if (
        this.startDate &&
        this.endDate &&
        this.endDate <= this.startDate
    ) {
        this.invalidate(
            "endDate",
            "End date must be after start date"
        );
    }

    if (
        this.discountType === "fixed" &&
        this.maximumDiscount !== null &&
        this.maximumDiscount !== undefined
    ) {
        this.invalidate(
            "maximumDiscount",
            "Maximum discount is only applicable to percentage coupons"
        );
    }

    next();
});

module.exports = mongoose.model("Coupon", couponSchema);
