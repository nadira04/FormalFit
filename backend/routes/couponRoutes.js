
const express = require("express");
const router = express.Router();

const {
    createCoupon,
    getCoupons,
    updateCoupon,
    deleteCoupon,
    toggleCouponStatus,
    validateCoupon
} = require("../controllers/couponController");

const authMiddleware = require("../middleware/authMiddleware");
const permissionMiddleware = require("../middleware/permissionMiddleware");

// Admin / Moderator coupon management
router.post("/", authMiddleware, permissionMiddleware("coupon.create"), createCoupon);
router.get("/", authMiddleware, permissionMiddleware("coupon.view"), getCoupons);
router.put("/:id", authMiddleware, permissionMiddleware("coupon.update"), updateCoupon);
router.delete("/:id", authMiddleware, permissionMiddleware("coupon.delete"), deleteCoupon);
router.patch("/:id/toggle", authMiddleware, permissionMiddleware("coupon.update"), toggleCouponStatus);

// Logged-in customer coupon validation
router.post("/validate", authMiddleware, validateCoupon);

module.exports = router;
