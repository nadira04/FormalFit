
const express = require("express");
const router = express.Router();

const {
    createDiscount,
    getDiscounts,
    updateDiscount,
    deleteDiscount,
    toggleDiscountStatus
} = require("../controllers/discountController");

const authMiddleware = require("../middleware/authMiddleware");
const permissionMiddleware = require("../middleware/permissionMiddleware");

router.post(
    "/",
    authMiddleware,
    permissionMiddleware("discount.create"),
    createDiscount
);

router.get(
    "/",
    authMiddleware,
    permissionMiddleware("discount.view"),
    getDiscounts
);

router.put(
    "/:id",
    authMiddleware,
    permissionMiddleware("discount.update"),
    updateDiscount
);

router.delete(
    "/:id",
    authMiddleware,
    permissionMiddleware("discount.delete"),
    deleteDiscount
);

router.patch(
    "/:id/toggle",
    authMiddleware,
    permissionMiddleware("discount.update"),
    toggleDiscountStatus
);

module.exports = router;
