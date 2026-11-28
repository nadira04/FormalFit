
const axios = require("axios");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/Order");

const FRONTEND_URL = (
    process.env.FRONTEND_URL || "https://formal-fit.vercel.app"
).replace(/\/$/, "");

const BACKEND_URL = (
    process.env.BACKEND_URL || "https://formalfit.onrender.com"
).replace(/\/$/, "");

const SUPPORTED_CURRENCIES = ["BDT", "USD", "EUR", "GBP"];

const getSSLCommerzConfig = () => {
    const isLive = process.env.SSLCOMMERZ_IS_LIVE === "true";

    return {
        storeId: process.env.SSLCOMMERZ_STORE_ID,
        storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD,

        gatewayUrl: isLive
            ? "https://securepay.sslcommerz.com/gwprocess/v3/api.php"
            : "https://sandbox.sslcommerz.com/gwprocess/v3/api.php",

        validationUrl: isLive
            ? "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php"
            : "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php"
    };
};

// ==========================================
// RESERVE STOCK
// ==========================================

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

// ==========================================
// RESTORE STOCK
// ==========================================

const restoreOrderStock = async (order) => {
    if (!order.stockReserved || order.stockRestored) {
        return;
    }

    // Atomically claim the restoration operation.
    // This prevents duplicate callbacks from restoring stock twice.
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
        // Release the claim if restoration fails.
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

// ==========================================
// SSL COMMERZ VALIDATION API
// ==========================================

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

// ==========================================
// VERIFY PAYMENT
// ==========================================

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

    if (
        validation.val_id &&
        validation.val_id !== valId
    ) {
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

    // High-risk transactions must be reviewed manually.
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

// ==========================================
// MARK PAYMENT AS PAID
// ==========================================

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

    return Boolean(updatedOrder);
};

// ==========================================
// CREATE ORDER
// ==========================================

exports.createOrder = async (req, res) => {
    let order;

    try {
        const {
            productId,
            size,
            quantity,
            delivery,
            paymentMethod
        } = req.body;

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                message: "Invalid product ID."
            });
        }

        const qty = Number(quantity);

        if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
            return res.status(400).json({
                message: "Invalid quantity."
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

        const product = await Product.findById(productId);

        if (!product) {
            return res.status(404).json({
                message: "Product not found."
            });
        }

        // Check product size and stock.
        if (product.hasSizes) {
            if (!size) {
                return res.status(400).json({
                    message: "Please select a product size."
                });
            }

            const selectedSize = product.sizes.find(
                (item) => item.size === size
            );

            if (!selectedSize) {
                return res.status(400).json({
                    message: "Invalid product size."
                });
            }

            if (selectedSize.stockQuantity < qty) {
                return res.status(400).json({
                    message: "Not enough stock for the selected size."
                });
            }
        } else {
            if (size) {
                return res.status(400).json({
                    message: "This product does not have sizes."
                });
            }

            if (product.stockQuantity < qty) {
                return res.status(400).json({
                    message: "Not enough stock available."
                });
            }
        }

        // Currency and amount.
        const currency = String(product.currency || "USD").toUpperCase();

        if (!SUPPORTED_CURRENCIES.includes(currency)) {
            return res.status(400).json({
                message: "Unsupported product currency."
            });
        }

        const totalAmount = Number(
            (product.price * qty).toFixed(2)
        );

        if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
            return res.status(400).json({
                message: "Invalid order amount."
            });
        }

        // SSLCommerz transaction limit.
        // For non-BDT currencies, SSLCommerz converts to BDT.
        if (
            paymentMethod === "SSLCommerz" &&
            currency === "BDT" &&
            (totalAmount < 10 || totalAmount > 500000)
        ) {
            return res.status(400).json({
                message: "SSLCommerz BDT transaction amount must be between 10 and 500000."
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

        const tranId = `FF${Date.now()}${Math.floor(
            Math.random() * 10000
        )}`;

        // Create order.
        order = await Order.create({
            user: req.user._id,

            items: [{
                product: product._id,
                name: product.name,
                image: product.image,
                price: product.price,
                currency,
                quantity: qty,
                size: size || null
            }],

            delivery: {
                fullName: delivery.fullName,
                email: delivery.email,
                phone: delivery.phone,
                address: delivery.address,
                city: delivery.city,
                postalCode: delivery.postalCode || "",
                country: delivery.country
            },

            totalAmount,
            currency,
            paymentMethod,
            tranId
        });

        // Reserve stock.
        const reservedProduct = await reserveStock({
            product: product._id,
            size: size || null,
            quantity: qty
        });

        if (!reservedProduct) {
            await Order.findByIdAndDelete(order._id);

            return res.status(400).json({
                message: "Sorry, this product is no longer available in the requested quantity."
            });
        }

        order.stockReserved = true;
        await order.save();

        // Cash on Delivery.
        if (paymentMethod === "COD") {
            return res.status(201).json({
                message: "Order placed successfully.",
                order
            });
        }

        // ======================================
        // SSL COMMERZ PAYMENT INITIATION
        // ======================================

        const config = getSSLCommerzConfig();

        const paymentData = new URLSearchParams();

        paymentData.append("store_id", config.storeId);
        paymentData.append("store_passwd", config.storePassword);

        paymentData.append(
            "total_amount",
            totalAmount.toFixed(2)
        );

        paymentData.append("currency", currency);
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

        paymentData.append("product_name", product.name);
        paymentData.append(
            "product_category",
            product.category || "Fashion"
        );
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

        console.log("SSL HTTP STATUS:", gatewayResponse.status);
        console.log("SSL CONTENT TYPE:", gatewayResponse.headers["content-type"]);
        console.log("SSL RAW RESPONSE:", gatewayData);

        if (typeof gatewayData === "string") {
            try {
                gatewayData = JSON.parse(gatewayData);
            } catch (error) {
                console.log("SSL RESPONSE IS NOT VALID JSON");
            }
        }

        console.log("SSL PARSED RESPONSE:", gatewayData);

        console.log("SSLCommerz FULL RESPONSE:", gatewayData);
        console.log("SSLCommerz RESPONSE TYPE:", typeof gatewayData);
        console.log("SSLCommerz RESPONSE KEYS:", Object.keys(gatewayData || {}));
        if (
            gatewayData.status !== "SUCCESS" ||
            !gatewayData.GatewayPageURL
        ) {
            await restoreOrderStock(order);

            order.paymentStatus = "Failed";
            order.gatewayStatus =
                gatewayData.status || "INITIATION_FAILED";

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
        console.error("SSLCommerz ERROR:", error.message);
        console.error("SSLCommerz ERROR RESPONSE:", error.response?.data);
        console.error("SSLCommerz ERROR STATUS:", error.response?.status);
        console.error(
            "Create order error:",
            error.response?.data || error.message
        );

        if (
            order &&
            order.stockReserved &&
            !order.stockRestored
        ) {
            try {
                await restoreOrderStock(order);

                if (order.paymentStatus === "Pending") {
                    order.paymentStatus = "Failed";
                }

                order.gatewayStatus = "ORDER_CREATION_ERROR";
                await order.save();

            } catch (restoreError) {
                console.error(
                    "Stock restore error:",
                    restoreError.message
                );
            }
        }

        return res.status(500).json({
            message: "Failed to create order."
        });
    }
};

// ==========================================
// SSL COMMERZ SUCCESS CALLBACK
// ==========================================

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
            }

            order.valId = val_id;
            await order.save();

            return res.redirect(
                `${FRONTEND_URL}/?payment=${verification.risky ? "review" : "failed"
                }`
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

// ==========================================
// SSL COMMERZ FAILED CALLBACK
// ==========================================

exports.sslFail = async (req, res) => {
    try {
        const { tran_id } = req.body;

        const order = await Order.findOne({
            tranId: tran_id
        });

        if (
            order &&
            order.paymentStatus === "Pending"
        ) {
            order.paymentStatus = "Failed";
            order.gatewayStatus = "FAILED";

            await restoreOrderStock(order);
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

// ==========================================
// SSL COMMERZ CANCEL CALLBACK
// ==========================================

exports.sslCancel = async (req, res) => {
    try {
        const { tran_id } = req.body;

        const order = await Order.findOne({
            tranId: tran_id
        });

        if (
            order &&
            order.paymentStatus === "Pending"
        ) {
            order.paymentStatus = "Failed";
            order.gatewayStatus = "CANCELLED";

            await restoreOrderStock(order);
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

// ==========================================
// SSL COMMERZ IPN CALLBACK
// ==========================================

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

// ==========================================
// CUSTOMER: GET OWN ORDERS
// ==========================================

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

// ==========================================
// ADMIN / MODERATOR: GET ALL ORDERS
// ==========================================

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

// ==========================================
// ADMIN / MODERATOR: UPDATE ORDER STATUS
// ==========================================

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
        }

        order.orderStatus = status;
        await order.save();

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

// ==========================================
// ADMIN / MODERATOR: UPDATE COD PAYMENT
// ==========================================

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
