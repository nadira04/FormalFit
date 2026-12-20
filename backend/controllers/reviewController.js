
const mongoose = require("mongoose");
const Review = require("../models/Review");
const Product = require("../models/Product");
const Order = require("../models/Order");
const cloudinary = require("../config/cloudinary");

const uploadToCloudinary = (file) => {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: "formalfit/reviews",
                resource_type: "image"
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                resolve(result);
            }
        );

        uploadStream.end(file.buffer);
    });
};

const deleteCloudinaryImages = async (publicIds = []) => {
    for (const publicId of publicIds) {
        try {
            await cloudinary.uploader.destroy(publicId);
        } catch (error) {
            console.error(
                "Cloudinary image delete error:",
                publicId,
                error.message
            );
        }
    }
};

const uploadReviewImages = async (files = []) => {
    const uploadedImages = [];

    try {
        for (const file of files) {
            const result = await uploadToCloudinary(file);

            uploadedImages.push({
                url: result.secure_url,
                publicId: result.public_id
            });
        }

        return uploadedImages;
    } catch (error) {

        await deleteCloudinaryImages(
            uploadedImages.map(image => image.publicId)
        );

        throw error;
    }
};



exports.addReview = async (req, res) => {
    let uploadedImages = [];

    try {
        const { productId, orderId, rating, comment } = req.body;


        if (
            !mongoose.Types.ObjectId.isValid(productId) ||
            !mongoose.Types.ObjectId.isValid(orderId)
        ) {
            return res.status(400).json({
                message: "Invalid product or order ID."
            });
        }


        const numericRating = Number(rating);

        if (
            !Number.isInteger(numericRating) ||
            numericRating < 1 ||
            numericRating > 5
        ) {
            return res.status(400).json({
                message: "Rating must be between 1 and 5."
            });
        }


        if (
            typeof comment !== "string" ||
            comment.trim().length < 3 ||
            comment.trim().length > 1000
        ) {
            return res.status(400).json({
                message: "Review must be between 3 and 1000 characters."
            });
        }


        const product = await Product.findById(productId);

        if (!product) {
            return res.status(404).json({
                message: "Product not found."
            });
        }


        const order = await Order.findOne({
            _id: orderId,
            user: req.user._id,
            orderStatus: "Delivered",
            "items.product": productId
        });

        if (!order) {
            return res.status(403).json({
                message: "You can review only products from your delivered orders."
            });
        }


        const existingReview = await Review.findOne({
            user: req.user._id,
            product: productId
        });

        if (existingReview) {
            return res.status(409).json({
                message: "You have already reviewed this product."
            });
        }


        uploadedImages = await uploadReviewImages(req.files || []);

        const review = await Review.create({
            user: req.user._id,
            product: productId,
            order: orderId,
            rating: numericRating,
            comment: comment.trim(),

            images: uploadedImages.map(image => image.url),

            imagePublicIds: uploadedImages.map(
                image => image.publicId
            ),

            verifiedPurchase: true
        });

        const populatedReview = await Review.findById(review._id)
            .populate("user", "name");

        return res.status(201).json({
            message: "Review submitted successfully.",
            review: populatedReview
        });

    } catch (error) {

        await deleteCloudinaryImages(
            uploadedImages.map(image => image.publicId)
        );

        if (error.code === 11000) {
            return res.status(409).json({
                message: "You have already reviewed this product."
            });
        }

        console.error("Add review error:", error.message);

        return res.status(500).json({
            message: "Failed to submit review."
        });
    }
};


exports.getProductReviews = async (req, res) => {
    try {
        const { productId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                message: "Invalid product ID."
            });
        }

        const product = await Product.findById(productId);

        if (!product) {
            return res.status(404).json({
                message: "Product not found."
            });
        }

        const reviews = await Review.find({ product: productId })
            .populate("user", "name")
            .sort({ createdAt: -1 });

        // Calculate rating summary
        const summary = await Review.aggregate([
            {
                $match: {
                    product: new mongoose.Types.ObjectId(productId)
                }
            },
            {
                $group: {
                    _id: "$product",
                    averageRating: { $avg: "$rating" },
                    totalReviews: { $sum: 1 },

                    fiveStars: {
                        $sum: {
                            $cond: [{ $eq: ["$rating", 5] }, 1, 0]
                        }
                    },

                    fourStars: {
                        $sum: {
                            $cond: [{ $eq: ["$rating", 4] }, 1, 0]
                        }
                    },

                    threeStars: {
                        $sum: {
                            $cond: [{ $eq: ["$rating", 3] }, 1, 0]
                        }
                    },

                    twoStars: {
                        $sum: {
                            $cond: [{ $eq: ["$rating", 2] }, 1, 0]
                        }
                    },

                    oneStar: {
                        $sum: {
                            $cond: [{ $eq: ["$rating", 1] }, 1, 0]
                        }
                    }
                }
            }
        ]);

        const result = summary[0] || {
            averageRating: 0,
            totalReviews: 0,
            fiveStars: 0,
            fourStars: 0,
            threeStars: 0,
            twoStars: 0,
            oneStar: 0
        };

        return res.json({
            averageRating: Number(result.averageRating.toFixed(1)),
            totalReviews: result.totalReviews,

            ratingBreakdown: {
                5: result.fiveStars,
                4: result.fourStars,
                3: result.threeStars,
                2: result.twoStars,
                1: result.oneStar
            },

            reviews
        });

    } catch (error) {
        console.error("Get reviews error:", error.message);

        return res.status(500).json({
            message: "Failed to load product reviews."
        });
    }
};


exports.updateReview = async (req, res) => {
    let newUploadedImages = [];

    try {
        const { reviewId } = req.params;
        const { rating, comment } = req.body;


        if (
            rating === undefined &&
            comment === undefined &&
            (!req.files || req.files.length === 0)
        ) {
            return res.status(400).json({
                message: "Please provide at least one field to update."
            });
        }


        if (!mongoose.Types.ObjectId.isValid(reviewId)) {
            return res.status(400).json({
                message: "Invalid review ID."
            });
        }


        const review = await Review.findOne({
            _id: reviewId,
            user: req.user._id
        });

        if (!review) {
            return res.status(404).json({
                message: "Review not found."
            });
        }


        if (rating !== undefined) {
            const numericRating = Number(rating);

            if (
                !Number.isInteger(numericRating) ||
                numericRating < 1 ||
                numericRating > 5
            ) {
                return res.status(400).json({
                    message: "Rating must be between 1 and 5."
                });
            }

            review.rating = numericRating;
        }


        if (comment !== undefined) {
            if (
                typeof comment !== "string" ||
                comment.trim().length < 3 ||
                comment.trim().length > 1000
            ) {
                return res.status(400).json({
                    message: "Review must be between 3 and 1000 characters."
                });
            }

            review.comment = comment.trim();
        }


        if (req.files && req.files.length > 0) {
            newUploadedImages = await uploadReviewImages(req.files);

            const oldPublicIds = review.imagePublicIds || [];

            review.images = newUploadedImages.map(
                image => image.url
            );

            review.imagePublicIds = newUploadedImages.map(
                image => image.publicId
            );

            await review.save();


            await deleteCloudinaryImages(oldPublicIds);

        } else {
            await review.save();
        }

        const updatedReview = await Review.findById(review._id)
            .populate("user", "name");

        return res.json({
            message: "Review updated successfully.",
            review: updatedReview
        });

    } catch (error) {

        await deleteCloudinaryImages(
            newUploadedImages.map(image => image.publicId)
        );

        console.error("Update review error:", error.message);

        return res.status(500).json({
            message: "Failed to update review."
        });
    }
};



exports.deleteReview = async (req, res) => {
    try {
        const { reviewId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(reviewId)) {
            return res.status(400).json({
                message: "Invalid review ID."
            });
        }


        const review = await Review.findOneAndDelete({
            _id: reviewId,
            user: req.user._id
        });

        if (!review) {
            return res.status(404).json({
                message: "Review not found."
            });
        }


        await deleteCloudinaryImages(
            review.imagePublicIds || []
        );

        return res.json({
            message: "Review and its images deleted successfully."
        });

    } catch (error) {
        console.error("Delete review error:", error.message);

        return res.status(500).json({
            message: "Failed to delete review."
        });
    }
};



exports.getMyProductReview = async (req, res) => {
    try {
        const { productId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                message: "Invalid product ID."
            });
        }

        const review = await Review.findOne({
            user: req.user._id,
            product: productId
        });

        return res.json({
            review
        });

    } catch (error) {
        console.error("Get my review error:", error.message);

        return res.status(500).json({
            message: "Failed to load your review."
        });
    }
};
