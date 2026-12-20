
const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true
        },

        order: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            required: true
        },

        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            validate: {
                validator: Number.isInteger,
                message: "Rating must be a whole number between 1 and 5"
            }
        },

        comment: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 1000
        },

        // Cloudinary image
        images: {
            type: [String],
            default: [],
            validate: {
                validator: function (images) {
                    return images.length <= 5;
                },
                message: "Maximum 5 review images allowed"
            }
        },

        imagePublicIds: {
            type: [String],
            default: []
        },

        verifiedPurchase: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);


reviewSchema.index(
    { user: 1, product: 1 },
    { unique: true }
);

module.exports = mongoose.model("Review", reviewSchema);
