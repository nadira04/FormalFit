
const axios = require("axios");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/Order");
const User = require("../models/user");
const Subscriber = require("../models/Subscriber");
const Coupon = require("../models/Coupon");
const Discount = require("../models/Discount");
const { sendStockOutEmail } = require("./subscriptionController");

const FRONTEND_URL = (
    process.env.FRONTEND_URL || "https://formal-fit.vercel.app"
).replace(/\/$/, "");

const BACKEND_URL = (
    process.env.BACKEND_URL || "https://formalfit.onrender.com"
).replace(/\/$/, "");

const DELIVERY_CHARGE = 2;

const getSSLCommerzConfig = () => {
    const isLive = process.env.SSLCOMMERZ_IS_LIVE === "true";

    return {
        storeId: process.env.SSLCOMMERZ_STORE_ID,
        storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD,
        gatewayUrl: isLive
            ? "https://securepay.sslcommerz.com/gwprocess/v4/api.php"
            : "https://sandbox.sslcommerz.com/gwprocess/v4/api.php",
        validationUrl: isLive
            ? "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php"
            : "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php"
    };
};

// Atomically reserve product stock
const reserveStock = async (item) => {
    const quantity = item.quantity;

    if (item.size) {
        return Product.findOneAndUpdate(
            {
                _id: item.product,
                sizes: {
                    $elemMatch: {
                        size: item.size,
                        stockQuantity: { $gte: quantity }
                    }
                }
            },
            {
                $inc: {
                    "sizes.$.stockQuantity": -quantity,
                    "sizes.$.soldQuantity": quantity,
                    stockQuantity: -quantity,
                    soldQuantity: quantity
                }
            },
            { new: true }
        );
    }

    return Product.findOneAndUpdate(
        {
            _id: item.product,
            stockQuantity: { $gte: quantity },
            sizes: { $size: 0 }
        },
        {
            $inc: {
                stockQuantity: -quantity,
                soldQuantity: quantity
            }
        },
        { new: true }
    );
};

// Roll back stock if an order cannot be completed
const rollbackReservedItems = async (items) => {
    for (const item of [...items].reverse()) {
        if (item.size) {
            await Product.updateOne(
                {
                    _id: item.product,
                    "sizes.size": item.size
                },
                {
                    $inc: {
                        "sizes.$.stockQuantity": item.quantity,
                        "sizes.$.soldQuantity": -item.quantity,
                        stockQuantity: item.quantity,
                        soldQuantity: -item.quantity
                    }
                }
            );
        } else {
            await Product.updateOne(
                { _id: item.product },
                {
                    $inc: {
                        stockQuantity: item.quantity,
                        soldQuantity: -item.quantity
                    }
                }
            );
        }
    }
};

// Restore stock for cancelled or failed orders
const restoreOrderStock = async (order) => {
    if (!order || !order.stockReserved || order.stockRestored) {
        return;
    }

    const claimedOrder = await Order.findOneAndUpdate(
        {
            _id: order._id,
            stockReserved: true,
            stockRestored: false
        },
        {
            $set: {
                stockRestored: true,
                stockReserved: false
            }
        },
        { new: true }
    );

    if (!claimedOrder) {
        order.stockReserved = false;
        order.stockRestored = true;
        return;
    }

    try {
        for (const item of claimedOrder.items) {
            if (item.size) {
                await Product.updateOne(
                    {
                        _id: item.product,
                        "sizes.size": item.size
                    },
                    {
                        $inc: {
                            "sizes.$.stockQuantity": item.quantity,
                            "sizes.$.soldQuantity": -item.quantity,
                            stockQuantity: item.quantity,
                            soldQuantity: -item.quantity
                        }
                    }
                );
            } else {
                await Product.updateOne(
                    { _id: item.product },
                    {
                        $inc: {
                            stockQuantity: item.quantity,
                            soldQuantity: -item.quantity
                        }
                    }
                );
            }
        }

        order.stockReserved = false;
        order.stockRestored = true;

    } catch (error) {
        await Order.updateOne(
            { _id: order._id },
            {
                $set: {
                    stockReserved: true,
                    stockRestored: false
                }
            }
        );

        throw error;
    }
};

const validateSSLCommerzTransaction = async (valId) => {
    const config = getSSLCommerzConfig();

    if (!valId || !config.storeId || !config.storePassword) {
        return null;
    }

    const response = await axios.get(config.validationUrl, {
        params: {
            val_id: valId,
            store_id: config.storeId,
            store_passwd: config.storePassword,
            format: "json"
        },
        timeout: 20000
    });

    return response.data;
};

const verifyOrderPayment = (validation, order, valId) => {
    if (
        !validation ||
        !["VALID", "VALIDATED"].includes(validation.status)
    ) {
        return {
            valid: false,
            reason: "VALIDATION_FAILED"
        };
    }

    if (validation.val_id && validation.val_id !== valId) {
        return {
            valid: false,
            reason: "VALIDATION_ID_MISMATCH"
        };
    }

    if (validation.tran_id !== order.tranId) {
        return {
            valid: false,
            reason: "TRANSACTION_ID_MISMATCH"
        };
    }

    const paidAmount = Number(validation.currency_amount);

    const paidCurrency = String(
        validation.currency_type || ""
    ).toUpperCase();

    if (
        !Number.isFinite(paidAmount) ||
        Math.abs(paidAmount - order.totalAmount) > 0.01
    ) {
        return {
            valid: false,
            reason: "AMOUNT_MISMATCH"
        };
    }

    if (paidCurrency !== order.currency) {
        return {
            valid: false,
            reason: "CURRENCY_MISMATCH"
        };
    }

    if (String(validation.risk_level) === "1") {
        return {
            valid: false,
            reason: "RISK_REVIEW_REQUIRED",
            risky: true
        };
    }

    return {
        valid: true
    };
};

const isNewsletterSubscriber = async (email) => {
    if (!email) return false;

    const normalizedEmail = String(email).trim().toLowerCase();

    const subscriber = await Subscriber.findOne({
        email: normalizedEmail
    });

    return Boolean(subscriber);
};

// Individual > Category > Global
const getEffectiveDiscount = (product, discounts) => {
    if (
        product.discountEnabled === true &&
        Number(product.discountPercentage) > 0
    ) {
        return {
            percentage: Number(product.discountPercentage),
            source: "individual"
        };
    }

    const normalizedCategory = product.category
        ?.trim()
        .toLowerCase();

    const categoryDiscount = discounts.find(
        (discount) =>
            discount.scope === "category" &&
            discount.category?.trim().toLowerCase() === normalizedCategory
    );

    if (categoryDiscount) {
        return {
            percentage: Number(categoryDiscount.discountPercentage),
            source: "category"
        };
    }

    const globalDiscount = discounts.find(
        (discount) => discount.scope === "all"
    );

    if (globalDiscount) {
        return {
            percentage: Number(globalDiscount.discountPercentage),
            source: "global"
        };
    }

    return {
        percentage: 0,
        source: "none"
    };
};

const calculateCouponDiscount = (coupon, amount) => {
    let discount = coupon.discountType === "percentage"
        ? amount * (coupon.discountValue / 100)
        : coupon.discountValue;

    return Number(Math.min(discount, amount).toFixed(2));
};

const reserveCouponUsage = async (couponId) => {
    const now = new Date();

    return Coupon.findOneAndUpdate(
        {
            _id: couponId,
            isActive: true,
            startDate: { $lte: now },
            endDate: { $gte: now },
            $or: [
                { usageLimit: null },
                { usageLimit: { $exists: false } },
                {
                    $expr: {
                        $lt: ["$usedCount", "$usageLimit"]
                    }
                }
            ]
        },
        {
            $inc: { usedCount: 1 }
        },
        { new: true }
    );
};

const releaseCouponReservation = async (couponId) => {
    if (!couponId) return;

    await Coupon.updateOne(
        {
            _id: couponId,
            usedCount: { $gt: 0 }
        },
        {
            $inc: { usedCount: -1 }
        }
    );
};

const restoreCouponUsage = async (order) => {
    if (
        !order ||
        !order.coupon?.code ||
        order.couponUsageRestored
    ) {
        return;
    }

    const claimedOrder = await Order.findOneAndUpdate(
        {
            _id: order._id,
            "coupon.code": { $exists: true, $ne: "" },
            couponUsageRestored: false
        },
        {
            $set: { couponUsageRestored: true }
        },
        { new: true }
    );

    if (!claimedOrder) return;

    try {
        await Coupon.updateOne(
            {
                code: claimedOrder.coupon.code,
                usedCount: { $gt: 0 }
            },
            {
                $inc: { usedCount: -1 }
            }
        );

        order.couponUsageRestored = true;

    } catch (error) {
        await Order.updateOne(
            { _id: claimedOrder._id },
            {
                $set: { couponUsageRestored: false }
            }
        );

        throw error;
    }
};

const restoreRewardPoints = async (order) => {
    if (!order || order.rewardPointsRestored) return;

    const claimedOrder = await Order.findOneAndUpdate(
        {
            _id: order._id,
            rewardPointsRedeemed: { $gt: 0 },
            rewardPointsRestored: false
        },
        {
            $set: {
                rewardPointsRestored: true
            }
        },
        { new: true }
    );

    if (!claimedOrder) return;

    try {
        await User.updateOne(
            { _id: claimedOrder.user },
            {
                $inc: {
                    rewardPoints: claimedOrder.rewardPointsRedeemed
                }
            }
        );

        order.rewardPointsRestored = true;

    } catch (error) {
        await Order.updateOne(
            { _id: claimedOrder._id },
            {
                $set: {
                    rewardPointsRestored: false
                }
            }
        );

        throw error;
    }
};

const awardRewardPoints = async (order) => {
    if (!order || order.rewardPointsAwarded) return false;

    const eligible =
        (
            order.paymentMethod === "SSLCommerz" &&
            order.paymentStatus === "Paid"
        ) ||
        (
            order.paymentMethod === "COD" &&
            order.orderStatus === "Delivered"
        );

    if (!eligible) return false;

    const user = await User.findById(order.user).select("email");

    if (!user || !(await isNewsletterSubscriber(user.email))) {
        return false;
    }

    const claimedOrder = await Order.findOneAndUpdate(
        {
            _id: order._id,
            rewardPointsAwarded: false
        },
        {
            $set: {
                rewardPointsAwarded: true,
                rewardPointsEarned: 10
            }
        },
        { new: true }
    );

    if (!claimedOrder) return false;

    try {
        await User.updateOne(
            { _id: claimedOrder.user },
            {
                $inc: {
                    rewardPoints: 10
                }
            }
        );

        return true;

    } catch (error) {
        await Order.updateOne(
            { _id: claimedOrder._id },
            {
                $set: {
                    rewardPointsAwarded: false,
                    rewardPointsEarned: 0
                }
            }
        );

        throw error;
    }
};

const markOrderAsPaid = async (order, validation, valId) => {
    if (
        order.paymentStatus !== "Pending" ||
        order.orderStatus === "Cancelled"
    ) {
        return false;
    }

    const updatedOrder = await Order.findOneAndUpdate(
        {
            _id: order._id,
            paymentStatus: "Pending",
            orderStatus: { $ne: "Cancelled" }
        },
        {
            $set: {
                paymentStatus: "Paid",
                gatewayStatus: validation.status,
                valId,
                bankTranId: validation.bank_tran_id || ""
            }
        },
        { new: true }
    );

    if (!updatedOrder) return false;

    await awardRewardPoints(updatedOrder);

    return true;
};

// CREATE ORDER
exports.createOrder = async (req, res) => {
    let order;
    let reservedItems = [];
    let stockMarkedReserved = false;
    let rewardPointsDeducted = false;
    let couponReservation = null;
    let couponReservationTransferred = false;

    try {
        const {
            items,
            productId,
            size,
            quantity,
            delivery,
            paymentMethod,
            redeemRewardPoints,
            couponCode
        } = req.body;

        const requestedItems = Array.isArray(items)
            ? items
            : [{ productId, size, quantity }];

        if (requestedItems.length === 0) {
            return res.status(400).json({
                message: "Your cart is empty."
            });
        }

        if (requestedItems.length > 50) {
            return res.status(400).json({
                message: "Too many products in one order."
            });
        }

        if (!["SSLCommerz", "COD"].includes(paymentMethod)) {
            return res.status(400).json({
                message: "Invalid payment method."
            });
        }

        const requiredFields = [
            "fullName",
            "email",
            "phone",
            "address",
            "city",
            "country"
        ];

        if (
            !delivery ||
            requiredFields.some(
                (field) => !String(delivery[field] || "").trim()
            )
        ) {
            return res.status(400).json({
                message: "Please provide all required delivery information."
            });
        }

        if (paymentMethod === "SSLCommerz") {
            const config = getSSLCommerzConfig();

            if (!config.storeId || !config.storePassword) {
                return res.status(500).json({
                    message: "SSLCommerz credentials are not configured."
                });
            }
        }

        // Normalize cart items
        const normalizedItems = [];

        for (const item of requestedItems) {
            if (
                !item ||
                !mongoose.Types.ObjectId.isValid(item.productId)
            ) {
                return res.status(400).json({
                    message: "Invalid product ID."
                });
            }

            const qty = Number(item.quantity);

            if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
                return res.status(400).json({
                    message: "Invalid product quantity."
                });
            }

            const selectedSize = item.size
                ? String(item.size).trim()
                : null;

            const existingItem = normalizedItems.find(
                (existing) =>
                    existing.productId === String(item.productId) &&
                    existing.size === selectedSize
            );

            if (existingItem) {
                existingItem.quantity += qty;

                if (existingItem.quantity > 100) {
                    return res.status(400).json({
                        message: "Maximum quantity per product is 100."
                    });
                }
            } else {
                normalizedItems.push({
                    productId: String(item.productId),
                    size: selectedSize,
                    quantity: qty
                });
            }
        }

        const productIds = [
            ...new Set(
                normalizedItems.map((item) => String(item.productId))
            )
        ];

        const products = await Product.find({
            _id: { $in: productIds }
        });

        const productMap = new Map();

        for (const product of products) {
            productMap.set(String(product._id), product);
        }

        if (productMap.size !== productIds.length) {
            return res.status(404).json({
                message: "One or more products could not be found."
            });
        }

        const now = new Date();

        const activeDiscounts = await Discount.find({
            isActive: true,
            startDate: { $lte: now },
            endDate: { $gte: now }
        }).sort({ createdAt: -1 });

        const orderItems = [];
        let subtotal = 0;
        let discountedSubtotal = 0;

        // Validate products and calculate discounts
        for (const item of normalizedItems) {
            const product = productMap.get(item.productId);

            if (!product) {
                return res.status(404).json({
                    message: "Product not found."
                });
            }

            const currency = String(
                product.currency || "USD"
            ).toUpperCase();

            if (currency !== "USD") {
                return res.status(400).json({
                    message: `${product.name} must have USD currency before checkout.`
                });
            }

            if (
                !Number.isFinite(product.price) ||
                product.price <= 0
            ) {
                return res.status(400).json({
                    message: `Invalid price for ${product.name}.`
                });
            }

            // Check size selection, but do not check stock here.
            // Final stock availability is checked atomically by reserveStock().
            if (product.hasSizes) {
                if (!item.size) {
                    return res.status(400).json({
                        message: `Please select a size for ${product.name}.`
                    });
                }

                const selectedSize = product.sizes.find(
                    (entry) => entry.size === item.size
                );

                if (!selectedSize) {
                    return res.status(400).json({
                        message: `Invalid size for ${product.name}.`
                    });
                }
            } else {
                if (item.size) {
                    return res.status(400).json({
                        message: `${product.name} does not have sizes.`
                    });
                }
            }

            const effectiveDiscount = getEffectiveDiscount(
                product,
                activeDiscounts
            );

            const discountPercentage = effectiveDiscount.percentage;

            if (
                !Number.isFinite(discountPercentage) ||
                discountPercentage < 0 ||
                discountPercentage > 90
            ) {
                return res.status(400).json({
                    message: `Invalid discount setting for ${product.name}.`
                });
            }

            const unitPrice = Number(
                (
                    product.price *
                    (1 - discountPercentage / 100)
                ).toFixed(2)
            );

            const originalItemTotal = product.price * item.quantity;
            const discountedItemTotal = unitPrice * item.quantity;

            subtotal += originalItemTotal;
            discountedSubtotal += discountedItemTotal;

            orderItems.push({
                product: product._id,
                name: product.name,
                image: product.image,
                originalPrice: product.price,
                discountPercentage,
                discountSource: effectiveDiscount.source,
                price: unitPrice,
                currency: "USD",
                quantity: item.quantity,
                size: item.size
            });
        }

        subtotal = Number(subtotal.toFixed(2));
        discountedSubtotal = Number(discountedSubtotal.toFixed(2));

        const productDiscountAmount = Number(
            (subtotal - discountedSubtotal).toFixed(2)
        );

        const deliveryCharge = DELIVERY_CHARGE;
        const shouldRedeem = redeemRewardPoints === true;

        let couponDiscountAmount = 0;
        let couponSnapshot = null;
        let couponToApply = null;
        let discountAmount = 0;
        let rewardDiscountAmount = 0;
        let rewardPointsRedeemed = 0;

        // Coupon validation and category-wise eligible subtotal
        if (couponCode && String(couponCode).trim()) {
            const normalizedCode = String(couponCode).trim().toUpperCase();
            const couponNow = new Date();

            const coupon = await Coupon.findOne({
                code: normalizedCode
            });

            if (!coupon || !coupon.isActive) {
                return res.status(400).json({
                    message: "Invalid or inactive coupon code."
                });
            }

            if (
                couponNow < coupon.startDate ||
                couponNow > coupon.endDate
            ) {
                return res.status(400).json({
                    message: "This coupon is not currently valid."
                });
            }

            if (
                coupon.usageLimit != null &&
                coupon.usedCount >= coupon.usageLimit
            ) {
                return res.status(400).json({
                    message: "This coupon usage limit has been reached."
                });
            }

            const couponEligibleSubtotal =
                coupon.scope === "category"
                    ? orderItems.reduce((total, item) => {
                        const product = productMap.get(
                            String(item.product)
                        );

                        if (
                            product?.category?.trim().toLowerCase() !==
                            coupon.category?.trim().toLowerCase()
                        ) {
                            return total;
                        }

                        return total + item.price * item.quantity;
                    }, 0)
                    : discountedSubtotal;

            const roundedEligibleSubtotal = Number(
                couponEligibleSubtotal.toFixed(2)
            );

            if (roundedEligibleSubtotal <= 0) {
                return res.status(400).json({
                    message: "No eligible products found for this coupon."
                });
            }

            if (
                roundedEligibleSubtotal <
                Number(coupon.minimumOrderAmount || 0)
            ) {
                return res.status(400).json({
                    message: `Minimum order amount for this coupon is $${Number(
                        coupon.minimumOrderAmount || 0
                    ).toFixed(2)}.`
                });
            }

            couponToApply = coupon;

            couponDiscountAmount = calculateCouponDiscount(
                coupon,
                roundedEligibleSubtotal
            );

            couponSnapshot = {
                code: coupon.code,
                discountType: coupon.discountType,
                discountValue: coupon.discountValue,
                scope: coupon.scope,
                category: coupon.category || null,
                eligibleSubtotal: roundedEligibleSubtotal
            };
        }

        // Reward points
        if (shouldRedeem) {
            const user = await User.findById(req.user._id)
                .select("email");

            if (!user) {
                return res.status(404).json({
                    message: "User not found."
                });
            }

            const subscriber = await isNewsletterSubscriber(user.email);

            if (!subscriber) {
                return res.status(403).json({
                    message: "Reward points are available only for newsletter subscribers."
                });
            }

            const updatedUser = await User.findOneAndUpdate(
                {
                    _id: req.user._id,
                    rewardPoints: { $gte: 1000 }
                },
                {
                    $inc: {
                        rewardPoints: -1000
                    }
                },
                { new: true }
            );

            if (!updatedUser) {
                return res.status(400).json({
                    message: "You need at least 1000 reward points to redeem this discount."
                });
            }

            rewardPointsDeducted = true;
            rewardPointsRedeemed = 1000;

            const amountAfterCoupon = Number(
                (discountedSubtotal - couponDiscountAmount).toFixed(2)
            );

            rewardDiscountAmount = Number(
                (amountAfterCoupon * 0.10).toFixed(2)
            );

            discountAmount = rewardDiscountAmount;
        }

        // Reserve coupon usage
        if (couponToApply) {
            const reservedCoupon = await reserveCouponUsage(
                couponToApply._id
            );

            if (!reservedCoupon) {
                if (rewardPointsDeducted) {
                    await User.updateOne(
                        { _id: req.user._id },
                        { $inc: { rewardPoints: 1000 } }
                    );

                    rewardPointsDeducted = false;
                }

                return res.status(400).json({
                    message: "This coupon is no longer available. Please try another coupon."
                });
            }

            couponReservation = {
                _id: reservedCoupon._id,
                code: reservedCoupon.code
            };

            const reservedEligibleSubtotal =
                reservedCoupon.scope === "category"
                    ? orderItems.reduce((total, item) => {
                        const product = productMap.get(
                            String(item.product)
                        );

                        if (
                            product?.category?.trim().toLowerCase() !==
                            reservedCoupon.category?.trim().toLowerCase()
                        ) {
                            return total;
                        }

                        return total + item.price * item.quantity;
                    }, 0)
                    : discountedSubtotal;

            const roundedReservedSubtotal = Number(
                reservedEligibleSubtotal.toFixed(2)
            );

            if (
                roundedReservedSubtotal <= 0 ||
                roundedReservedSubtotal <
                Number(reservedCoupon.minimumOrderAmount || 0)
            ) {
                await releaseCouponReservation(reservedCoupon._id);
                couponReservation = null;

                if (rewardPointsDeducted) {
                    await User.updateOne(
                        { _id: req.user._id },
                        { $inc: { rewardPoints: 1000 } }
                    );

                    rewardPointsDeducted = false;
                }

                return res.status(400).json({
                    message: "The minimum order amount for this coupon has changed or no eligible products were found."
                });
            }

            couponDiscountAmount = calculateCouponDiscount(
                reservedCoupon,
                roundedReservedSubtotal
            );

            couponSnapshot = {
                code: reservedCoupon.code,
                discountType: reservedCoupon.discountType,
                discountValue: reservedCoupon.discountValue,
                scope: reservedCoupon.scope,
                category: reservedCoupon.category || null,
                eligibleSubtotal: roundedReservedSubtotal
            };

            if (rewardPointsRedeemed === 1000) {
                const amountAfterCoupon = Number(
                    (discountedSubtotal - couponDiscountAmount).toFixed(2)
                );

                rewardDiscountAmount = Number(
                    (amountAfterCoupon * 0.10).toFixed(2)
                );

                discountAmount = rewardDiscountAmount;
            }
        }

        const totalAmount = Number(
            (
                discountedSubtotal -
                couponDiscountAmount -
                rewardDiscountAmount +
                deliveryCharge
            ).toFixed(2)
        );

        if (
            !Number.isFinite(totalAmount) ||
            totalAmount <= 0
        ) {
            if (rewardPointsDeducted) {
                await User.updateOne(
                    { _id: req.user._id },
                    {
                        $inc: {
                            rewardPoints: 1000
                        }
                    }
                );

                rewardPointsDeducted = false;
            }

            if (couponReservation) {
                await releaseCouponReservation(couponReservation._id);
                couponReservation = null;
            }

            return res.status(400).json({
                message: "Invalid order amount."
            });
        }

        const tranId = `FF${Date.now()}${Math.floor(
            Math.random() * 10000
        )}`;

        order = await Order.create({
            user: req.user._id,
            items: orderItems,

            delivery: {
                fullName: delivery.fullName,
                email: delivery.email,
                phone: delivery.phone,
                address: delivery.address,
                city: delivery.city,
                postalCode: delivery.postalCode || "",
                country: delivery.country
            },

            subtotal,
            productDiscountAmount,
            coupon: couponSnapshot,
            couponDiscountAmount,
            couponUsageRestored: false,
            rewardDiscountAmount,
            discountAmount,
            rewardDiscountApplied: rewardPointsRedeemed === 1000,
            rewardPointsRedeemed,
            rewardPointsEarned: 0,
            rewardPointsAwarded: false,
            rewardPointsRestored: false,

            deliveryCharge,
            totalAmount,
            currency: "USD",
            paymentMethod,
            tranId
        });

        if (couponReservation) {
            couponReservationTransferred = true;
        }

        // Atomically reserve stock for every order item
        for (const item of order.items) {
            const reservedProduct = await reserveStock({
                product: item.product,
                size: item.size,
                quantity: item.quantity
            });

            if (!reservedProduct) {
                // Restore any earlier items reserved in this same order
                await rollbackReservedItems(reservedItems);
                reservedItems = [];

                // Restore reward points and coupon usage
                await restoreRewardPoints(order);
                await restoreCouponUsage(order);

                // Delete unsuccessful order
                await Order.findByIdAndDelete(order._id);
                order = null;

                // Send stock-out email to the customer
                try {
                    await sendStockOutEmail(
                        delivery.email,
                        item.name,
                        item.size
                    );
                } catch (emailError) {
                    console.error(
                        "Stock-out email error:",
                        emailError.message
                    );
                }

                return res.status(400).json({
                    message: `Sorry, ${item.name} is no longer available in the requested quantity.`
                });
            }

            reservedItems.push({
                product: item.product,
                size: item.size,
                quantity: item.quantity
            });
        }

        // Mark stock as reserved after all items are reserved
        order.stockReserved = true;
        await order.save();

        stockMarkedReserved = true;
        reservedItems = [];

        // COD order
        if (paymentMethod === "COD") {
            return res.status(201).json({
                message: "Order placed successfully.",
                order
            });
        }

        // SSLCommerz payment initiation
        const config = getSSLCommerzConfig();
        const paymentData = new URLSearchParams();

        paymentData.append("store_id", config.storeId);
        paymentData.append("store_passwd", config.storePassword);
        paymentData.append("total_amount", totalAmount.toFixed(2));
        paymentData.append("currency", "USD");
        paymentData.append("tran_id", tranId);

        paymentData.append(
            "success_url",
            `${BACKEND_URL}/api/orders/sslcommerz/success`
        );

        paymentData.append(
            "fail_url",
            `${BACKEND_URL}/api/orders/sslcommerz/fail`
        );

        paymentData.append(
            "cancel_url",
            `${BACKEND_URL}/api/orders/sslcommerz/cancel`
        );

        paymentData.append(
            "ipn_url",
            `${BACKEND_URL}/api/orders/sslcommerz/ipn`
        );

        paymentData.append("cus_name", delivery.fullName);
        paymentData.append("cus_email", delivery.email);
        paymentData.append("cus_add1", delivery.address);
        paymentData.append("cus_city", delivery.city);

        paymentData.append(
            "cus_postcode",
            delivery.postalCode || "0000"
        );

        paymentData.append("cus_country", delivery.country);
        paymentData.append("cus_phone", delivery.phone);

        paymentData.append("shipping_method", "YES");
        paymentData.append("ship_name", delivery.fullName);
        paymentData.append("ship_add1", delivery.address);
        paymentData.append("ship_city", delivery.city);

        paymentData.append(
            "ship_postcode",
            delivery.postalCode || "0000"
        );

        paymentData.append("ship_country", delivery.country);

        paymentData.append(
            "product_name",
            `FormalFit Order - ${order.items.length} item(s)`
        );

        paymentData.append("product_category", "Fashion");
        paymentData.append("product_profile", "general");

        const gatewayResponse = await axios.post(
            config.gatewayUrl,
            paymentData.toString(),
            {
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                timeout: 20000
            }
        );

        let gatewayData = gatewayResponse.data;

        if (typeof gatewayData === "string") {
            try {
                gatewayData = JSON.parse(gatewayData);
            } catch (error) {
                gatewayData = null;
            }
        }

        if (
            !gatewayData ||
            gatewayData.status !== "SUCCESS" ||
            !gatewayData.GatewayPageURL
        ) {
            await restoreOrderStock(order);
            await restoreRewardPoints(order);
            await restoreCouponUsage(order);

            order.paymentStatus = "Failed";
            order.gatewayStatus =
                gatewayData?.status || "INITIATION_FAILED";

            await order.save();

            return res.status(400).json({
                message: "Unable to start SSLCommerz payment.",
                orderId: order._id
            });
        }

        return res.status(201).json({
            message: "Payment session created.",
            orderId: order._id,
            paymentUrl: gatewayData.GatewayPageURL
        });

    } catch (error) {
        console.error(
            "Create order error:",
            error.response?.data || error.message
        );

        if (order && stockMarkedReserved) {
            try {
                await restoreOrderStock(order);

                order.paymentStatus = "Failed";
                order.gatewayStatus = "ORDER_CREATION_ERROR";

                await order.save();

            } catch (restoreError) {
                console.error(
                    "Order stock restore error:",
                    restoreError.message
                );
            }

            try {
                await restoreRewardPoints(order);
                await restoreCouponUsage(order);

                rewardPointsDeducted = false;

            } catch (rewardError) {
                console.error(
                    "Reward points restore error:",
                    rewardError.message
                );
            }

        } else {
            if (reservedItems.length > 0) {
                try {
                    await rollbackReservedItems(reservedItems);
                    reservedItems = [];

                } catch (restoreError) {
                    console.error(
                        "Stock rollback error:",
                        restoreError.message
                    );
                }
            }

            if (order) {
                try {
                    await restoreCouponUsage(order);
                    await Order.findByIdAndDelete(order._id);

                } catch (deleteError) {
                    console.error(
                        "Order cleanup error:",
                        deleteError.message
                    );
                }
            }

            if (rewardPointsDeducted) {
                try {
                    await User.updateOne(
                        { _id: req.user._id },
                        {
                            $inc: {
                                rewardPoints: 1000
                            }
                        }
                    );

                    rewardPointsDeducted = false;

                } catch (rewardError) {
                    console.error(
                        "Reward points refund error:",
                        rewardError.message
                    );
                }
            }
        }

        if (couponReservation && !couponReservationTransferred) {
            try {
                await releaseCouponReservation(couponReservation._id);

            } catch (couponError) {
                console.error(
                    "Coupon usage rollback error:",
                    couponError.message
                );
            }
        }

        return res.status(500).json({
            message: "Failed to create order."
        });
    }
};

// SSLCommerz SUCCESS
exports.sslSuccess = async (req, res) => {
    try {
        const { tran_id, val_id } = req.body;

        if (!tran_id || !val_id) {
            return res.redirect(
                `${FRONTEND_URL}/?payment=invalid`
            );
        }

        const order = await Order.findOne({
            tranId: tran_id
        });

        if (!order) {
            return res.redirect(
                `${FRONTEND_URL}/?payment=not-found`
            );
        }

        if (order.paymentStatus === "Paid") {
            return res.redirect(
                `${FRONTEND_URL}/?payment=success&order=${order._id}`
            );
        }

        if (
            order.paymentStatus !== "Pending" ||
            order.orderStatus === "Cancelled"
        ) {
            return res.redirect(
                `${FRONTEND_URL}/?payment=failed`
            );
        }

        const validation = await validateSSLCommerzTransaction(val_id);

        const verification = verifyOrderPayment(
            validation,
            order,
            val_id
        );

        if (!verification.valid) {
            order.gatewayStatus = verification.reason;

            if (!verification.risky) {
                order.paymentStatus = "Failed";

                await restoreOrderStock(order);
                await restoreRewardPoints(order);
                await restoreCouponUsage(order);
            }

            order.valId = val_id;
            await order.save();

            return res.redirect(
                `${FRONTEND_URL}/?payment=${verification.risky ? "review" : "failed"}`
            );
        }

        const paid = await markOrderAsPaid(
            order,
            validation,
            val_id
        );

        if (!paid) {
            return res.redirect(
                `${FRONTEND_URL}/?payment=failed`
            );
        }

        return res.redirect(
            `${FRONTEND_URL}/?payment=success&order=${order._id}`
        );

    } catch (error) {
        console.error(
            "SSL success error:",
            error.response?.data || error.message
        );

        return res.redirect(
            `${FRONTEND_URL}/?payment=verification-error`
        );
    }
};

// SSLCommerz FAILED
exports.sslFail = async (req, res) => {
    try {
        const { tran_id } = req.body;

        const order = await Order.findOne({
            tranId: tran_id
        });

        if (order && order.paymentStatus === "Pending") {
            order.paymentStatus = "Failed";
            order.gatewayStatus = "FAILED";

            await restoreOrderStock(order);
            await restoreRewardPoints(order);
            await restoreCouponUsage(order);

            await order.save();
        }

        return res.redirect(
            `${FRONTEND_URL}/?payment=failed`
        );

    } catch (error) {
        console.error("SSL fail error:", error.message);

        return res.redirect(
            `${FRONTEND_URL}/?payment=failed`
        );
    }
};

// SSLCommerz CANCEL
exports.sslCancel = async (req, res) => {
    try {
        const { tran_id } = req.body;

        const order = await Order.findOne({
            tranId: tran_id
        });

        if (order && order.paymentStatus === "Pending") {
            order.paymentStatus = "Failed";
            order.gatewayStatus = "CANCELLED";

            await restoreOrderStock(order);
            await restoreRewardPoints(order);
            await restoreCouponUsage(order);

            await order.save();
        }

        return res.redirect(
            `${FRONTEND_URL}/?payment=cancelled`
        );

    } catch (error) {
        console.error("SSL cancel error:", error.message);

        return res.redirect(
            `${FRONTEND_URL}/?payment=cancelled`
        );
    }
};

// SSLCommerz IPN
exports.sslIPN = async (req, res) => {
    try {
        const { tran_id, val_id } = req.body;

        if (!tran_id || !val_id) {
            return res.status(400).send("Invalid IPN data");
        }

        const order = await Order.findOne({
            tranId: tran_id
        });

        if (!order || order.paymentStatus === "Paid") {
            return res.send("OK");
        }

        if (
            order.paymentStatus !== "Pending" ||
            order.orderStatus === "Cancelled"
        ) {
            return res.send("OK");
        }

        const validation = await validateSSLCommerzTransaction(val_id);

        const verification = verifyOrderPayment(
            validation,
            order,
            val_id
        );

        if (!verification.valid) {
            order.gatewayStatus = verification.reason;

            if (!verification.risky) {
                order.paymentStatus = "Failed";

                await restoreOrderStock(order);
                await restoreRewardPoints(order);
                await restoreCouponUsage(order);
            }

            order.valId = val_id;
            await order.save();

            return res.send("OK");
        }

        await markOrderAsPaid(
            order,
            validation,
            val_id
        );

        return res.send("OK");

    } catch (error) {
        console.error(
            "SSL IPN error:",
            error.response?.data || error.message
        );

        return res.status(500).send("IPN processing failed");
    }
};

// REWARD STATUS
exports.getRewardStatus = async (req, res) => {
    try {
        const user = await User.findById(req.user._id)
            .select("email rewardPoints");

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        const isSubscriber = await isNewsletterSubscriber(user.email);

        const rewardPoints = isSubscriber
            ? user.rewardPoints || 0
            : 0;

        return res.json({
            isSubscriber,
            rewardPoints,
            canRedeem: isSubscriber && rewardPoints >= 1000,
            pointsRequired: 1000,
            discountPercentage: 10,
            pointsPerPurchase: 10
        });

    } catch (error) {
        console.error("Reward Status Error:", error);

        return res.status(500).json({
            message: "Failed to load reward status."
        });
    }
};

// GET MY ORDERS
exports.getMyOrders = async (req, res) => {
    try {
        const orders = await Order.find({
            user: req.user._id
        })
            .populate("items.product", "name image")
            .sort({ createdAt: -1 });

        return res.json(orders);

    } catch (error) {
        console.error(
            "Get my orders error:",
            error.message
        );

        return res.status(500).json({
            message: "Failed to load your orders."
        });
    }
};

// GET ALL ORDERS
exports.getAllOrders = async (req, res) => {
    try {
        const orders = await Order.find()
            .populate("user", "name email")
            .populate("items.product", "name image")
            .sort({ createdAt: -1 });

        return res.json(orders);

    } catch (error) {
        console.error(
            "Get all orders error:",
            error.message
        );

        return res.status(500).json({
            message: "Failed to load orders."
        });
    }
};

// UPDATE ORDER STATUS
exports.updateOrderStatus = async (req, res) => {
    try {
        const { status } = req.body;

        const allowedStatuses = [
            "Pending",
            "Processing",
            "Shipped",
            "Delivered",
            "Cancelled"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid order status."
            });
        }

        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({
                message: "Order not found."
            });
        }

        if (
            order.orderStatus === "Cancelled" &&
            status !== "Cancelled"
        ) {
            return res.status(400).json({
                message: "A cancelled order cannot be reopened."
            });
        }

        if (
            status === "Cancelled" &&
            order.orderStatus !== "Cancelled"
        ) {
            if (order.paymentStatus === "Paid") {
                return res.status(400).json({
                    message: "This order is already paid. Handle the refund before cancelling it."
                });
            }

            await restoreOrderStock(order);
            await restoreRewardPoints(order);
            await restoreCouponUsage(order);
        }

        order.orderStatus = status;
        await order.save();

        if (status === "Delivered") {
            await awardRewardPoints(order);
        }

        return res.json({
            message: "Order status updated successfully.",
            order
        });

    } catch (error) {
        console.error(
            "Update order status error:",
            error.message
        );

        return res.status(500).json({
            message: "Failed to update order status."
        });
    }
};

// UPDATE PAYMENT STATUS
exports.updatePaymentStatus = async (req, res) => {
    try {
        const { paymentStatus } = req.body;

        if (!["Paid", "Failed"].includes(paymentStatus)) {
            return res.status(400).json({
                message: "Invalid payment status."
            });
        }

        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({
                message: "Order not found."
            });
        }

        if (order.paymentMethod !== "COD") {
            return res.status(400).json({
                message: "Only COD orders can be manually updated."
            });
        }

        if (
            order.paymentStatus === "Paid" &&
            paymentStatus !== "Paid"
        ) {
            return res.status(400).json({
                message: "A paid order cannot be changed to another payment status."
            });
        }

        order.paymentStatus = paymentStatus;
        await order.save();

        return res.json({
            message: "Payment status updated successfully.",
            order
        });

    } catch (error) {
        console.error(
            "Update payment status error:",
            error.message
        );

        return res.status(500).json({
            message: "Failed to update payment status."
        });
    }
};
