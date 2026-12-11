
const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        description: {
            type: String,
            required: true,
            trim: true
        },
        price: {
            type: Number,
            required: true,
            min: 0
        },
        currency: {
            type: String,
            enum: ["USD", "EUR", "GBP", "BDT"],
            default: "USD",
            required: true
        },
        category: {
            type: String,
            required: true,
            trim: true
        },
        image: {
            type: String,
            required: true,
            trim: true
        },

        // Product Discount
        discountEnabled: {
            type: Boolean,
            default: false
        },
        discountPercentage: {
            type: Number,
            default: 0,
            min: 0,
            max: 90
        },

        hasSizes: {
            type: Boolean,
            default: false
        },

        sizes: [
            {
                size: {
                    type: String,
                    enum: ["S", "M", "L", "XL", "XXL", "39", "40", "41", "42", "43"],
                    required: true
                },
                stockQuantity: {
                    type: Number,
                    default: 0,
                    min: 0,
                    validate: {
                        validator: Number.isInteger,
                        message: "Stock quantity must be a whole number"
                    }
                },
                soldQuantity: {
                    type: Number,
                    default: 0,
                    min: 0,
                    validate: {
                        validator: Number.isInteger,
                        message: "Sold quantity must be a whole number"
                    }
                }
            }
        ],

        stockQuantity: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isInteger,
                message: "Stock quantity must be a whole number"
            }
        },

        soldQuantity: {
            type: Number,
            default: 0,
            min: 0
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

module.exports = mongoose.model("Product", productSchema);
