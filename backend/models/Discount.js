
const mongoose = require("mongoose");

const discountSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        scope: {
            type: String,
            enum: ["all", "category"],
            required: true
        },
        category: {
            type: String,
            trim: true,
            default: null
        },
        discountPercentage: {
            type: Number,
            required: true,
            min: 1,
            max: 90
        },
        startDate: {
            type: Date,
            required: true
        },
        endDate: {
            type: Date,
            required: true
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
    { timestamps: true }
);

discountSchema.pre("validate", function () {
    if (this.scope === "category" && !this.category) {
        this.invalidate(
            "category",
            "Category is required for category discount"
        );
    }

    if (this.scope === "all") {
        this.category = null;
    }

    if (this.startDate && this.endDate && this.endDate <= this.startDate) {
        this.invalidate(
            "endDate",
            "End date must be after start date"
        );
    }
});

module.exports = mongoose.model("Discount", discountSchema);
