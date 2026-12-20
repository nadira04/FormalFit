
const express = require("express");

const authMiddleware = require("../middleware/authMiddleware");
const uploadReview = require("../middleware/uploadReview");

const {
    addReview,
    getProductReviews,
    updateReview,
    deleteReview,
    getMyProductReview
} = require("../controllers/reviewController");

const router = express.Router();

// Handle image upload errors
const handleReviewUpload = (req, res, next) => {
    uploadReview.array("images", 5)(req, res, (error) => {
        if (error) {
            return res.status(400).json({
                message: error.message
            });
        }

        next();
    });
};

// Public route
router.get("/product/:productId", getProductReviews);

// Customer routes
router.post(
    "/",
    authMiddleware,
    handleReviewUpload,
    addReview
);

router.get(
    "/product/:productId/my",
    authMiddleware,
    getMyProductReview
);

router.patch(
    "/:reviewId",
    authMiddleware,
    handleReviewUpload,
    updateReview
);

router.delete(
    "/:reviewId",
    authMiddleware,
    deleteReview
);

module.exports = router;
