
const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const permissionMiddleware = require("../middleware/permissionMiddleware");

const {
    createOrder,
    getMyOrders,
    getAllOrders,
    updateOrderStatus,
    updatePaymentStatus,
    sslSuccess,
    sslFail,
    sslCancel,
    sslIPN,
    getRewardStatus
} = require("../controllers/orderController");

const router = express.Router();

// SSLCommerz callbacks
router.post("/sslcommerz/success", sslSuccess);
router.post("/sslcommerz/fail", sslFail);
router.post("/sslcommerz/cancel", sslCancel);
router.post("/sslcommerz/ipn", sslIPN);

// Reward status
router.get("/rewards/status", authMiddleware, getRewardStatus);

// Customer routes
router.post("/", authMiddleware, createOrder);
router.get("/my", authMiddleware, getMyOrders);

// Admin routes
router.get(
    "/",
    authMiddleware,
    permissionMiddleware("order.view"),
    getAllOrders
);

router.patch(
    "/:id/status",
    authMiddleware,
    permissionMiddleware("order.update"),
    updateOrderStatus
);

router.patch(
    "/:id/payment",
    authMiddleware,
    permissionMiddleware("order.update"),
    updatePaymentStatus
);

module.exports = router;
