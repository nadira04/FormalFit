
const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true
    },
    name: {
        type: String,
        required: true
    },
    image: {
        type: String,
        default: ""
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    currency: {
        type: String,
        enum: ["USD"],
        default: "USD",
        required: true
    },
    quantity: {
        type: Number,
        required: true,
        min: 1
    },
    size: {
        type: String,
        default: null
    }
}, { _id: false });

const orderSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    items: {
        type: [orderItemSchema],
        required: true,
        validate: {
            validator: function (items) {
                return items.length > 0;
            },
            message: "An order must contain at least one product."
        }
    },

    delivery: {
        fullName: { type: String, required: true, trim: true },
        email: { type: String, required: true, trim: true, lowercase: true },
        phone: { type: String, required: true, trim: true },
        address: { type: String, required: true, trim: true },
        city: { type: String, required: true, trim: true },
        postalCode: { type: String, default: "", trim: true },
        country: { type: String, required: true, trim: true }
    },

    subtotal: {
        type: Number,
        required: true,
        min: 0
    },

    discountAmount: {
        type: Number,
        default: 0,
        min: 0
    },

    rewardDiscountApplied: {
        type: Boolean,
        default: false
    },

    rewardPointsRedeemed: {
        type: Number,
        default: 0,
        min: 0
    },

    rewardPointsEarned: {
        type: Number,
        default: 0,
        min: 0
    },

    rewardPointsAwarded: {
        type: Boolean,
        default: false
    },
rewardPointsRestored: {
    type: Boolean,
    default: false
},
    deliveryCharge: {
        type: Number,
        required: true,
        default: 2,
        min: 0
    },

    totalAmount: {
        type: Number,
        required: true,
        min: 0
    },

    currency: {
        type: String,
        enum: ["USD"],
        default: "USD",
        required: true
    },

    paymentMethod: {
        type: String,
        enum: ["SSLCommerz", "COD"],
        required: true
    },

    paymentStatus: {
        type: String,
        enum: ["Pending", "Paid", "Failed", "Refunded"],
        default: "Pending"
    },

    orderStatus: {
        type: String,
        enum: ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"],
        default: "Pending"
    },

    tranId: {
        type: String,
        unique: true,
        sparse: true
    },

    valId: String,
    bankTranId: String,
    gatewayStatus: String,

    stockReserved: {
        type: Boolean,
        default: false
    },

    stockRestored: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

module.exports = mongoose.model("Order", orderSchema);
