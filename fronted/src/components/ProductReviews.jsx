import React, { useEffect, useState } from "react";

const API_URL = (
    import.meta.env.VITE_API_URL || "https://formalfit.onrender.com"
).replace(/\/$/, "");

const ProductReviews = ({ productId }) => {
    const [reviews, setReviews] = useState([]);
    const [averageRating, setAverageRating] = useState(0);
    const [totalReviews, setTotalReviews] = useState(0);
    const [ratingBreakdown, setRatingBreakdown] = useState({});
    const [myReview, setMyReview] = useState(null);
    const [deliveredOrders, setDeliveredOrders] = useState([]);

    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState("");
    const [images, setImages] = useState([]);

    const [showForm, setShowForm] = useState(false);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [selectedOrderId, setSelectedOrderId] = useState("");

    const token = localStorage.getItem("token");

    const fetchReviews = async () => {
        try {
            const response = await fetch(
                `${API_URL}/api/reviews/product/${productId}`
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to load reviews.");
            }

            setReviews(data.reviews || []);
            setAverageRating(Number(data.averageRating || 0));
            setTotalReviews(Number(data.totalReviews || 0));
            setRatingBreakdown(data.ratingBreakdown || {});
        } catch (error) {
            console.error("Review loading error:", error);
        }
    };

    const fetchCustomerData = async () => {
        if (!token) return;

        try {
            const [ordersResponse, myReviewResponse] = await Promise.all([
                fetch(`${API_URL}/api/orders/my`, {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }),

                fetch(
                    `${API_URL}/api/reviews/product/${productId}/my`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                )
            ]);

            const ordersData = await ordersResponse.json();
            const myReviewData = await myReviewResponse.json();

            if (ordersResponse.ok) {
                const orders = Array.isArray(ordersData)
                    ? ordersData
                    : ordersData.orders || [];

                const eligibleOrders = orders.filter((order) => {
                    if (order.orderStatus !== "Delivered") return false;

                    return (order.items || []).some((item) => {
                        const itemProductId =
                            typeof item.product === "object"
                                ? item.product?._id
                                : item.product;

                        return String(itemProductId) === String(productId);
                    });
                });

                setDeliveredOrders(eligibleOrders);

                if (eligibleOrders.length > 0) {
                    setSelectedOrderId(eligibleOrders[0]._id);
                }
            }

            if (myReviewResponse.ok) {
                setMyReview(myReviewData.review || null);
            }
        } catch (error) {
            console.error("Customer review data error:", error);
        }
    };

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);

            await fetchReviews();
            await fetchCustomerData();

            setLoading(false);
        };

        loadData();
    }, [productId]);

    const resetForm = () => {
        setRating(5);
        setComment("");
        setImages([]);
        setShowForm(false);
        setMessage("");
    };

    const handleImageChange = (event) => {
        const selectedFiles = Array.from(event.target.files || []);

        if (selectedFiles.length > 5) {
            setMessage("You can upload maximum 5 images.");
            event.target.value = "";
            return;
        }

        const validFiles = selectedFiles.filter((file) =>
            ["image/jpeg", "image/png", "image/webp"].includes(file.type)
        );

        if (validFiles.length !== selectedFiles.length) {
            setMessage("Only JPG, PNG and WEBP images are allowed.");
            event.target.value = "";
            return;
        }

        const oversizedFile = validFiles.some(
            (file) => file.size > 5 * 1024 * 1024
        );

        if (oversizedFile) {
            setMessage("Each image must be smaller than 5 MB.");
            event.target.value = "";
            return;
        }

        setImages(validFiles);
        setMessage("");
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!token) {
            setMessage("Please login to submit a review.");
            return;
        }

        if (!comment.trim() || comment.trim().length < 3) {
            setMessage("Review must contain at least 3 characters.");
            return;
        }

        if (!myReview && !selectedOrderId) {
            setMessage("No eligible delivered order found.");
            return;
        }

        setSubmitting(true);
        setMessage("");

        try {
            const formData = new FormData();

            formData.append("productId", productId);
            formData.append("rating", rating);
            formData.append("comment", comment.trim());

            if (!myReview) {
                formData.append("orderId", selectedOrderId);
            }

            images.forEach((image) => {
                formData.append("images", image);
            });

            const url = myReview
                ? `${API_URL}/api/reviews/${myReview._id}`
                : `${API_URL}/api/reviews`;

            const response = await fetch(url, {
                method: myReview ? "PATCH" : "POST",
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: formData
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to submit review.");
            }

            setMyReview(data.review || myReview);

            await fetchReviews();

            if (myReview) {
                setMessage("Review updated successfully!");
            } else {
                setMessage("Review submitted successfully!");
            }

            resetForm();

            // Refresh the current user's review
            const myResponse = await fetch(
                `${API_URL}/api/reviews/product/${productId}/my`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (myResponse.ok) {
                const myData = await myResponse.json();
                setMyReview(myData.review || null);
            }
        } catch (error) {
            setMessage(error.message || "Something went wrong.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleEdit = () => {
        setRating(myReview.rating);
        setComment(myReview.comment);
        setImages([]);
        setShowForm(true);
        setMessage("");
    };

    const handleDelete = async () => {
        if (!window.confirm("Are you sure you want to delete your review?")) {
            return;
        }

        try {
            const response = await fetch(
                `${API_URL}/api/reviews/${myReview._id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to delete review.");
            }

            setMyReview(null);
            resetForm();
            await fetchReviews();

            setMessage("Review deleted successfully!");
        } catch (error) {
            setMessage(error.message);
        }
    };

    const renderStars = (value) => {
        return (
            <span className="text-yellow-500">
                {"★".repeat(Math.round(Number(value || 0)))}
                <span className="text-gray-300">
                    {"★".repeat(5 - Math.round(Number(value || 0)))}
                </span>
            </span>
        );
    };

    if (loading) {
        return (
            <div className="py-10 text-center text-gray-500">
                Loading reviews...
            </div>
        );
    }

    return (
        <section className="mt-16 border-t border-gray-200 pt-10">

            <div className="mb-8">
                <h2 className="text-2xl font-semibold">
                    Customer Reviews
                </h2>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <span className="text-3xl font-semibold">
                        {averageRating.toFixed(1)}
                    </span>

                    <div>
                        <div className="text-xl">
                            {renderStars(averageRating)}
                        </div>

                        <p className="text-sm text-gray-500">
                            {totalReviews} {totalReviews === 1 ? "Review" : "Reviews"}
                        </p>
                    </div>
                </div>
            </div>

            {/* Rating Breakdown */}
            <div className="mb-10 max-w-md space-y-2">
                {[5, 4, 3, 2, 1].map((star) => {
                    const count = Number(ratingBreakdown[star] || 0);
                    const percentage = totalReviews
                        ? (count / totalReviews) * 100
                        : 0;

                    return (
                        <div
                            key={star}
                            className="flex items-center gap-3 text-sm"
                        >
                            <span className="w-12">{star} ★</span>

                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200">
                                <div
                                    className="h-full rounded-full bg-yellow-400"
                                    style={{ width: `${percentage}%` }}
                                />
                            </div>

                            <span className="w-8 text-right text-gray-500">
                                {count}
                            </span>
                        </div>
                    );
                })}
            </div>

            {/* Review Form Button */}
            {token && !myReview && deliveredOrders.length > 0 && (
                <button
                    type="button"
                    onClick={() => setShowForm(!showForm)}
                    className="mb-6 rounded-md bg-black px-6 py-3 text-sm text-white hover:bg-gray-800"
                >
                    Write a Review
                </button>
            )}

            {!token && (
                <p className="mb-6 text-sm text-gray-500">
                    Please login and purchase this product to write a review.
                </p>
            )}

            {token && !myReview && deliveredOrders.length === 0 && (
                <p className="mb-6 text-sm text-gray-500">
                    Only customers with a delivered order can review this product.
                </p>
            )}

            {/* Review Form */}
            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="mb-10 max-w-2xl rounded-lg border border-gray-200 p-5"
                >
                    <h3 className="mb-4 text-lg font-semibold">
                        {myReview ? "Edit Your Review" : "Write Your Review"}
                    </h3>

                    {!myReview && deliveredOrders.length > 1 && (
                        <div className="mb-5">
                            <label className="mb-2 block text-sm font-medium">
                                Select Delivered Order
                            </label>

                            <select
                                value={selectedOrderId}
                                onChange={(event) =>
                                    setSelectedOrderId(event.target.value)
                                }
                                className="w-full rounded-md border border-gray-300 px-3 py-3"
                                required
                            >
                                {deliveredOrders.map((order) => (
                                    <option key={order._id} value={order._id}>
                                        Order #{order._id.slice(-8)}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="mb-5">
                        <label className="mb-2 block text-sm font-medium">
                            Your Rating
                        </label>

                        <div className="flex gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    type="button"
                                    onClick={() => setRating(star)}
                                    className={`text-3xl ${star <= rating
                                            ? "text-yellow-400"
                                            : "text-gray-300"
                                        }`}
                                >
                                    ★
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="mb-5">
                        <label className="mb-2 block text-sm font-medium">
                            Your Review
                        </label>

                        <textarea
                            value={comment}
                            onChange={(event) => setComment(event.target.value)}
                            rows={4}
                            minLength={3}
                            maxLength={1000}
                            required
                            placeholder="Share your experience with this product..."
                            className="w-full rounded-md border border-gray-300 px-4 py-3 outline-none focus:border-black"
                        />
                    </div>

                    <div className="mb-5">
                        <label className="mb-2 block text-sm font-medium">
                            Upload Images (Optional)
                        </label>

                        <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            onChange={handleImageChange}
                            className="w-full text-sm"
                        />

                        <p className="mt-2 text-xs text-gray-500">
                            Maximum 5 images, 5 MB each. JPG, PNG or WEBP.
                        </p>

                        {images.length > 0 && (
                            <p className="mt-2 text-sm text-gray-600">
                                {images.length} image(s) selected
                            </p>
                        )}

                        {myReview?.images?.length > 0 && (
                            <p className="mt-2 text-xs text-gray-500">
                                Existing images will be replaced when you upload new images.
                            </p>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="rounded-md bg-black px-6 py-3 text-sm text-white disabled:opacity-50"
                        >
                            {submitting
                                ? "Submitting..."
                                : myReview
                                    ? "Update Review"
                                    : "Submit Review"}
                        </button>

                        <button
                            type="button"
                            onClick={resetForm}
                            className="rounded-md border border-gray-300 px-6 py-3 text-sm"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {message && (
                <p className="mb-5 text-sm text-gray-600">
                    {message}
                </p>
            )}

            {/* Existing Reviews */}
            <div className="space-y-6">
                {reviews.length === 0 ? (
                    <p className="py-8 text-center text-gray-500">
                        No reviews yet. Be the first to review this product!
                    </p>
                ) : (
                    reviews.map((review) => (
                        <article
                            key={review._id}
                            className="border-b border-gray-200 pb-6"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h3 className="font-semibold">
                                        {review.user?.name || "Customer"}
                                    </h3>

                                    <div className="mt-1">
                                        {renderStars(review.rating)}
                                    </div>
                                </div>

                                <span className="text-xs text-gray-400">
                                    {review.createdAt
                                        ? new Date(review.createdAt).toLocaleDateString()
                                        : ""}
                                </span>
                            </div>

                            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-gray-600">
                                {review.comment}
                            </p>

                            {review.images?.length > 0 && (
                                <div className="mt-4 flex flex-wrap gap-3">
                                    {review.images.map((image, index) => (
                                        <a
                                            key={index}
                                            href={image}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <img
                                                src={image}
                                                alt="Customer review"
                                                className="h-24 w-24 rounded-md border object-cover"
                                            />
                                        </a>
                                    ))}
                                </div>
                            )}

                            {myReview?._id === review._id && (
                                <div className="mt-4 flex gap-4">
                                    <button
                                        type="button"
                                        onClick={handleEdit}
                                        className="text-sm font-medium text-blue-600"
                                    >
                                        Edit
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleDelete}
                                        className="text-sm font-medium text-red-600"
                                    >
                                        Delete
                                    </button>
                                </div>
                            )}
                        </article>
                    ))
                )}
            </div>
        </section>
    );
};

export default ProductReviews;