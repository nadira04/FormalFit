
import React, { useEffect, useState } from "react";

const API_URL = (
    import.meta.env.VITE_API_URL || "https://formalfit.onrender.com"
).replace(/\/$/, "");

const DELIVERY_CHARGE = 2;
const REQUIRED_REWARD_POINTS = 1000;
const REWARD_DISCOUNT_PERCENT = 10;

const countries = [
    { name: "Bangladesh", code: "+880", flag: "🇧🇩", min: 10, max: 10, pattern: /^[1-9]\d{9}$/ },
    { name: "USA / Canada", code: "+1", flag: "🇺🇸", min: 10, max: 10, pattern: /^[2-9]\d{9}$/ },
    { name: "United Kingdom", code: "+44", flag: "🇬🇧", min: 10, max: 10, pattern: /^\d{10}$/ },
    { name: "France", code: "+33", flag: "🇫🇷", min: 9, max: 9, pattern: /^[1-9]\d{8}$/ },
    { name: "Germany", code: "+49", flag: "🇩🇪", min: 7, max: 12, pattern: /^\d{7,12}$/ },
    { name: "Italy", code: "+39", flag: "🇮🇹", min: 9, max: 11, pattern: /^\d{9,11}$/ },
    { name: "Spain", code: "+34", flag: "🇪🇸", min: 9, max: 9, pattern: /^[6-9]\d{8}$/ },
    { name: "Netherlands", code: "+31", flag: "🇳🇱", min: 9, max: 9, pattern: /^[1-9]\d{8}$/ }
];

const Checkout = ({
    orderDetails,
    user,
    onBack,
    showToast,
    onOrderPlaced
}) => {

    const items = orderDetails?.items?.length
        ? orderDetails.items
        : orderDetails?.product
            ? orderDetails.sizes?.length
                ? orderDetails.sizes.map((item) => ({
                    product: orderDetails.product,
                    size: item.size,
                    quantity: item.quantity
                }))
                : [{
                    product: orderDetails.product,
                    size: orderDetails.size || null,
                    quantity: orderDetails.quantity || 1
                }]
            : [];


    const [loading, setLoading] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState("COD");

    const [countryCode, setCountryCode] = useState("+880");
    const [phone, setPhone] = useState("");
    const [phoneError, setPhoneError] = useState("");

    // Reward Points
    const [rewardStatus, setRewardStatus] = useState({
        isSubscriber: false,
        rewardPoints: 0,
        canRedeem: false
    });

    const [rewardLoading, setRewardLoading] = useState(true);
    const [rewardError, setRewardError] = useState(false);
    const [redeemRewardPoints, setRedeemRewardPoints] = useState(false);

    // Coupon
    const [couponCode, setCouponCode] = useState("");
    const [appliedCoupon, setAppliedCoupon] = useState(null);
    const [couponLoading, setCouponLoading] = useState(false);
    const [couponMessage, setCouponMessage] = useState("");
    const [couponError, setCouponError] = useState(false);

    const [delivery, setDelivery] = useState({
        fullName: user?.name || "",
        email: user?.email || "",
        address: "",
        city: "",
        postalCode: "",
        country: "Bangladesh"
    });

    // Load reward points
    useEffect(() => {
        let isMounted = true;

        const loadRewardStatus = async () => {
            const token = localStorage.getItem("token");

            if (!token) {
                if (isMounted) {
                    setRewardError(true);
                    setRewardLoading(false);
                }
                return;
            }

            try {
                const response = await fetch(
                    `${API_URL}/api/orders/rewards/status`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Failed to load reward points"
                    );
                }

                if (isMounted) {
                    const points = Number(data.rewardPoints || 0);

                    setRewardStatus({
                        isSubscriber: data.isSubscriber === true,
                        rewardPoints: points,
                        canRedeem:
                            data.isSubscriber === true &&
                            points >= REQUIRED_REWARD_POINTS
                    });

                    setRewardError(false);
                }
            } catch (error) {
                console.error("Reward Status Error:", error);

                if (isMounted) {
                    setRewardError(true);
                    setRedeemRewardPoints(false);
                }
            } finally {
                if (isMounted) {
                    setRewardLoading(false);
                }
            }
        };

        loadRewardStatus();

        return () => {
            isMounted = false;
        };
    }, []);

    const selectedCountry = countries.find(
        (item) => item.code === countryCode
    ) || countries[0];

    // Product pricing: individual, category and global discounts
    const getProductPricing = (product) => {
        const originalPrice = Number(product?.price || 0);

        const effectiveDiscountPercentage = Number(
            product?.effectiveDiscountPercentage || 0
        );

        const apiDiscountedPrice = Number(product?.discountedPrice);

        // Use effective discount calculated by backend
        if (
            effectiveDiscountPercentage > 0 &&
            Number.isFinite(apiDiscountedPrice) &&
            apiDiscountedPrice >= 0 &&
            apiDiscountedPrice < originalPrice
        ) {
            return {
                originalPrice,
                discountedPrice: apiDiscountedPrice,
                discountPercentage: effectiveDiscountPercentage,
                hasDiscount: true
            };
        }

        // Fallback for old cart items with individual discounts
        const individualDiscountEnabled =
            product?.discountEnabled === true;

        const individualPercentage = Math.min(
            90,
            Math.max(0, Number(product?.discountPercentage || 0))
        );

        if (individualDiscountEnabled && individualPercentage > 0) {
            const discountedPrice = Number(
                (
                    originalPrice *
                    (1 - individualPercentage / 100)
                ).toFixed(2)
            );

            return {
                originalPrice,
                discountedPrice,
                discountPercentage: individualPercentage,
                hasDiscount: discountedPrice < originalPrice
            };
        }

        return {
            originalPrice,
            discountedPrice: originalPrice,
            discountPercentage: 0,
            hasDiscount: false
        };
    };

    // Calculate original subtotal
    const originalSubtotal = items.reduce((total, item) => {
        return total +
            Number(item.product?.price || 0) *
            Number(item.quantity || 1);
    }, 0);

    // Calculate product discount
    const productDiscountAmount = items.reduce((total, item) => {
        const pricing = getProductPricing(item.product);
        const quantity = Number(item.quantity || 1);

        return total +
            (
                pricing.originalPrice -
                pricing.discountedPrice
            ) * quantity;
    }, 0);

    // Subtotal after product discounts
    const discountedSubtotal = Math.max(
        0,
        Number((originalSubtotal - productDiscountAmount).toFixed(2))
    );

    const currentPoints = Number(rewardStatus.rewardPoints || 0);

    const pointsNeeded = Math.max(
        0,
        REQUIRED_REWARD_POINTS - currentPoints
    );

    const canRedeemRewards =
        !rewardError &&
        rewardStatus.isSubscriber &&
        currentPoints >= REQUIRED_REWARD_POINTS;

    // Coupon discount is valid only for the subtotal used during validation
    const couponIsValid =
        appliedCoupon &&
        appliedCoupon.validatedSubtotal === discountedSubtotal;

    const couponDiscountAmount = couponIsValid
        ? Math.min(
            discountedSubtotal,
            Number(appliedCoupon.discountAmount || 0)
        )
        : 0;

    // Calculate amount after coupon
    const amountAfterCoupon = Math.max(
        0,
        discountedSubtotal - couponDiscountAmount
    );

    // Reward discount is calculated after coupon discount
    const rewardDiscount =
        redeemRewardPoints && canRedeemRewards
            ? Number(
                (
                    amountAfterCoupon *
                    REWARD_DISCOUNT_PERCENT / 100
                ).toFixed(2)
            )
            : 0;

    // Delivery charge is not discounted
    const totalAmount = Math.max(
        0,
        Number((
            amountAfterCoupon -
            rewardDiscount +
            DELIVERY_CHARGE
        ).toFixed(2))
    );

    const formatPrice = (amount) => {
        return `$${Number(amount).toFixed(2)}`;
    };

    const inputClass =
        "mt-2 w-full rounded-md border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-black";

    const handleChange = (e) => {
        const { name, value } = e.target;

        setDelivery((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const handleCountryCodeChange = (e) => {
        const code = e.target.value;

        setCountryCode(code);
        setPhone("");
        setPhoneError("");

        const country = countries.find(
            (item) => item.code === code
        );

        if (country) {
            setDelivery((prev) => ({
                ...prev,
                country: country.name
            }));
        }
    };

    const handlePhoneChange = (e) => {
        const value = e.target.value.replace(/\D/g, "");

        if (value.length <= selectedCountry.max) {
            setPhone(value);
            setPhoneError("");
        }
    };

    const validatePhone = () => {
        if (!phone) {
            setPhoneError("Phone number is required.");
            return false;
        }

        if (phone.length < selectedCountry.min) {
            setPhoneError(
                `Please enter at least ${selectedCountry.min} digits.`
            );
            return false;
        }

        if (phone.length > selectedCountry.max) {
            setPhoneError(
                `Maximum ${selectedCountry.max} digits allowed.`
            );
            return false;
        }

        if (!selectedCountry.pattern.test(phone)) {
            setPhoneError("Please enter a valid phone number.");
            return false;
        }

        return true;
    };

    // Apply coupon
    const handleApplyCoupon = async () => {
        const code = couponCode.trim().toUpperCase();

        if (!code) {
            setCouponError(true);
            setCouponMessage("Please enter a coupon code.");
            return;
        }

        const token = localStorage.getItem("token");

        if (!token) {
            showToast("Please login before applying a coupon.", "error");
            return;
        }

        setCouponLoading(true);
        setCouponMessage("");
        setCouponError(false);

        try {
            const response = await fetch(
                `${API_URL}/api/coupons/validate`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        code,
                        amount: discountedSubtotal
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Invalid or unavailable coupon."
                );
            }

            const coupon = data.coupon || data;

            let discountAmount = Number(
                data.discountAmount ??
                data.couponDiscountAmount ??
                coupon.discountAmount ??
                0
            );

            // Calculate discount if API does not return amount
            if (!discountAmount) {
                const discountValue = Number(
                    coupon.discountValue || 0
                );

                if (coupon.discountType === "percentage") {
                    discountAmount =
                        discountedSubtotal * discountValue / 100;
                } else if (coupon.discountType === "fixed") {
                    discountAmount = discountValue;
                }
            }

            discountAmount = Math.min(
                discountedSubtotal,
                Math.max(0, discountAmount)
            );

            if (discountAmount <= 0) {
                throw new Error(
                    "This coupon does not provide a valid discount."
                );
            }

            setAppliedCoupon({
                code,
                discountAmount: Number(discountAmount.toFixed(2)),
                validatedSubtotal: discountedSubtotal
            });

            setCouponCode(code);
            setCouponError(false);
            setCouponMessage("Coupon applied successfully!");

            showToast("Coupon applied successfully!");

        } catch (error) {
            setAppliedCoupon(null);
            setCouponError(true);
            setCouponMessage(
                error.message || "Unable to apply coupon."
            );
        } finally {
            setCouponLoading(false);
        }
    };

    const handleRemoveCoupon = () => {
        setAppliedCoupon(null);
        setCouponCode("");
        setCouponMessage("Coupon removed.");
        setCouponError(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!items.length) {
            showToast("Your cart is empty.", "error");
            return;
        }

        if (!validatePhone()) {
            showToast(
                "Please enter a valid phone number.",
                "error"
            );
            return;
        }

        const token = localStorage.getItem("token");

        if (!token) {
            showToast(
                "Please login before placing an order.",
                "error"
            );
            return;
        }

        if (rewardLoading) {
            showToast(
                "Please wait while reward points are loading.",
                "error"
            );
            return;
        }

        if (rewardError && redeemRewardPoints) {
            showToast(
                "Unable to verify your reward points. Please try again.",
                "error"
            );
            return;
        }

        if (couponLoading) {
            showToast(
                "Please wait while coupon is being verified.",
                "error"
            );
            return;
        }

        setLoading(true);

        try {
            const orderDelivery = {
                ...delivery,
                phone: `${countryCode}${phone}`
            };

            const orderItems = items.map((item) => ({
                productId: item.product?._id,
                size: item.size || null,
                quantity: Number(item.quantity || 1)
            }));

            const response = await fetch(`${API_URL}/api/orders`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    items: orderItems,
                    delivery: orderDelivery,
                    paymentMethod,
                    couponCode: couponIsValid
                        ? appliedCoupon.code
                        : null,
                    redeemRewardPoints:
                        redeemRewardPoints && canRedeemRewards
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to place order."
                );
            }

            if (paymentMethod === "SSLCommerz") {
                if (!data.paymentUrl) {
                    throw new Error(
                        "Payment gateway URL was not received."
                    );
                }

                window.location.href = data.paymentUrl;
                return;
            }

            showToast(
                "Your order has been placed successfully!"
            );

            onOrderPlaced(data.order);

        } catch (error) {
            showToast(
                error.message || "Something went wrong.",
                "error"
            );
        } finally {
            setLoading(false);
        }
    };

    if (!items.length) {
        return (
            <section className="mx-auto min-h-screen max-w-6xl px-4 py-20 text-center">
                <h1 className="text-2xl font-semibold">
                    No products to checkout
                </h1>

                <p className="mt-3 text-gray-500">
                    Please add products to your cart first.
                </p>

                <button
                    type="button"
                    onClick={onBack}
                    className="mt-6 rounded-md bg-black px-6 py-3 text-white"
                >
                    Go Back
                </button>
            </section>
        );
    }

    return (
        <section className="mx-auto min-h-screen max-w-6xl px-4 py-10 sm:px-8">

            <button
                type="button"
                onClick={onBack}
                className="mb-8 text-sm text-gray-600 hover:text-black"
            >
                ← Back
            </button>

            <h1 className="text-3xl font-semibold text-gray-900">
                Checkout
            </h1>

            <p className="mt-2 text-sm text-gray-500">
                Complete your delivery information to place your order.
            </p>

            <form
                onSubmit={handleSubmit}
                className="mt-10 grid gap-10 lg:grid-cols-3"
            >

                {/* Left Side */}
                <div className="space-y-6 lg:col-span-2">

                    {/* Delivery Information */}
                    <div className="rounded-lg border border-gray-200 p-5 sm:p-7">

                        <h2 className="text-xl font-semibold">
                            Delivery Information
                        </h2>

                        <div className="mt-6 grid gap-5 sm:grid-cols-2">

                            <div>
                                <label className="text-sm font-medium">
                                    Full Name *
                                </label>

                                <input
                                    type="text"
                                    name="fullName"
                                    value={delivery.fullName}
                                    onChange={handleChange}
                                    className={inputClass}
                                    placeholder="Enter your full name"
                                    required
                                    maxLength={100}
                                />
                            </div>

                            <div>
                                <label className="text-sm font-medium">
                                    Email Address *
                                </label>

                                <input
                                    type="email"
                                    name="email"
                                    value={delivery.email}
                                    onChange={handleChange}
                                    className={inputClass}
                                    placeholder="Enter your email"
                                    required
                                    maxLength={150}
                                />
                            </div>

                            {/* Phone Number */}
                            <div>
                                <label className="text-sm font-medium">
                                    Phone Number *
                                </label>

                                <div className="mt-2 grid grid-cols-3 gap-2">

                                    <select
                                        value={countryCode}
                                        onChange={handleCountryCodeChange}
                                        className="col-span-1 w-full rounded-md border border-gray-300 bg-white px-2 py-3 text-sm outline-none focus:border-black"
                                    >
                                        {countries.map((country) => (
                                            <option
                                                key={country.code}
                                                value={country.code}
                                            >
                                                {country.flag} {country.code}
                                            </option>
                                        ))}
                                    </select>

                                    <input
                                        type="tel"
                                        value={phone}
                                        onChange={handlePhoneChange}
                                        className={`col-span-2 w-full rounded-md border px-3 py-3 text-sm outline-none ${phoneError
                                            ? "border-red-500"
                                            : "border-gray-300 focus:border-black"
                                            }`}
                                        placeholder="Phone number"
                                        required
                                        inputMode="numeric"
                                        maxLength={selectedCountry.max}
                                        autoComplete="tel-national"
                                    />

                                </div>

                                {phoneError ? (
                                    <p className="mt-2 text-xs text-red-600">
                                        {phoneError}
                                    </p>
                                ) : (
                                    <p className="mt-2 text-xs text-gray-500">
                                        Enter {selectedCountry.min}
                                        {selectedCountry.min !== selectedCountry.max
                                            ? `-${selectedCountry.max}`
                                            : ""} digits for {selectedCountry.name}.
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="text-sm font-medium">
                                    City *
                                </label>

                                <input
                                    type="text"
                                    name="city"
                                    value={delivery.city}
                                    onChange={handleChange}
                                    className={inputClass}
                                    placeholder="Enter your city"
                                    required
                                    maxLength={100}
                                />
                            </div>

                            <div className="sm:col-span-2">
                                <label className="text-sm font-medium">
                                    Full Address *
                                </label>

                                <textarea
                                    name="address"
                                    value={delivery.address}
                                    onChange={handleChange}
                                    className={inputClass}
                                    placeholder="House, road, area, etc."
                                    rows="3"
                                    required
                                    maxLength={500}
                                />
                            </div>

                            <div>
                                <label className="text-sm font-medium">
                                    Postal Code
                                </label>

                                <input
                                    type="text"
                                    name="postalCode"
                                    value={delivery.postalCode}
                                    onChange={handleChange}
                                    className={inputClass}
                                    placeholder="Enter postal code"
                                    maxLength={20}
                                />
                            </div>

                            <div>
                                <label className="text-sm font-medium">
                                    Country *
                                </label>

                                <input
                                    type="text"
                                    name="country"
                                    value={delivery.country}
                                    onChange={handleChange}
                                    className={inputClass}
                                    required
                                    maxLength={100}
                                />
                            </div>

                        </div>
                    </div>

                    {/* Payment Method */}
                    <div className="rounded-lg border border-gray-200 p-5 sm:p-7">

                        <h2 className="text-xl font-semibold">
                            Payment Method
                        </h2>

                        <div className="mt-5 space-y-4">

                            <label className={`flex cursor-pointer items-center gap-4 rounded-lg border p-4 transition ${paymentMethod === "COD"
                                ? "border-black bg-gray-50"
                                : "border-gray-200"
                                }`}>
                                <input
                                    type="radio"
                                    name="paymentMethod"
                                    value="COD"
                                    checked={paymentMethod === "COD"}
                                    onChange={(e) =>
                                        setPaymentMethod(e.target.value)
                                    }
                                    className="h-4 w-4 accent-black"
                                />

                                <div>
                                    <p className="font-medium">
                                        Cash on Delivery
                                    </p>

                                    <p className="mt-1 text-xs text-gray-500">
                                        Pay when your product arrives.
                                    </p>
                                </div>
                            </label>

                            <label className={`flex cursor-pointer items-center gap-4 rounded-lg border p-4 transition ${paymentMethod === "SSLCommerz"
                                ? "border-black bg-gray-50"
                                : "border-gray-200"
                                }`}>
                                <input
                                    type="radio"
                                    name="paymentMethod"
                                    value="SSLCommerz"
                                    checked={paymentMethod === "SSLCommerz"}
                                    onChange={(e) =>
                                        setPaymentMethod(e.target.value)
                                    }
                                    className="h-4 w-4 accent-black"
                                />

                                <div>
                                    <p className="font-medium">
                                        Online Payment
                                    </p>

                                    <p className="mt-1 text-xs text-gray-500">
                                        Pay securely through SSLCommerz.
                                    </p>
                                </div>
                            </label>

                        </div>
                    </div>
                </div>

                {/* Right Side - Order Summary */}
                <div>
                    <div className="sticky top-6 rounded-lg border border-gray-200 p-5">

                        <h2 className="text-xl font-semibold">
                            Order Summary ({items.length})
                        </h2>

                        {/* Product List */}
                        <div className="mt-6 max-h-96 space-y-5 overflow-y-auto">

                            {items.map((item, index) => {
                                const product = item.product;
                                const quantity = Number(item.quantity || 1);
                                const pricing = getProductPricing(product);

                                const itemTotal =
                                    pricing.discountedPrice * quantity;

                                return (
                                    <div
                                        key={`${product._id}-${item.size || "no-size"}-${index}`}
                                        className="flex gap-4"
                                    >
                                        <img
                                            src={product.image}
                                            alt={product.name}
                                            className="h-24 w-20 rounded-md bg-gray-100 object-cover"
                                        />

                                        <div className="min-w-0 flex-1">
                                            <h3 className="font-medium">
                                                {product.name}
                                            </h3>

                                            {item.size && (
                                                <p className="mt-1 text-sm text-gray-500">
                                                    Size: {item.size}
                                                </p>
                                            )}

                                            <p className="mt-1 text-sm text-gray-500">
                                                Quantity: {quantity}
                                            </p>

                                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                                {pricing.hasDiscount && (
                                                    <span className="text-sm text-gray-400 line-through">
                                                        {formatPrice(
                                                            pricing.originalPrice * quantity
                                                        )}
                                                    </span>
                                                )}

                                                <span className="font-semibold">
                                                    {formatPrice(itemTotal)}
                                                </span>
                                            </div>

                                            {pricing.hasDiscount && (
                                                <p className="mt-1 text-xs font-medium text-green-700">
                                                    {pricing.discountPercentage}% OFF
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                        </div>

                        {/* Coupon Section */}
                        <div className="my-6 rounded-lg border border-gray-200 p-4">

                            <h3 className="font-semibold">
                                Apply Coupon
                            </h3>

                            {couponIsValid ? (
                                <div className="mt-3">
                                    <div className="flex items-center justify-between gap-2 rounded-md bg-green-50 p-3">
                                        <div>
                                            <p className="text-sm font-semibold text-green-700">
                                                {appliedCoupon.code}
                                            </p>

                                            <p className="mt-1 text-xs text-green-700">
                                                Coupon applied successfully
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={handleRemoveCoupon}
                                            className="text-sm font-medium text-red-600 hover:text-red-800"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="mt-3">
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={couponCode}
                                            onChange={(e) => {
                                                setCouponCode(
                                                    e.target.value.toUpperCase()
                                                );
                                                setCouponMessage("");
                                                setCouponError(false);
                                            }}
                                            placeholder="Enter coupon code"
                                            className="min-w-0 flex-1 rounded-md border border-gray-300 px-3 py-3 text-sm uppercase outline-none focus:border-black"
                                            maxLength={40}
                                        />

                                        <button
                                            type="button"
                                            onClick={handleApplyCoupon}
                                            disabled={couponLoading || !couponCode.trim()}
                                            className="rounded-md bg-black px-4 py-3 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-400"
                                        >
                                            {couponLoading ? "Applying..." : "Apply"}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {couponMessage && (
                                <p className={`mt-2 text-xs ${couponError
                                    ? "text-red-600"
                                    : "text-green-700"
                                    }`}>
                                    {couponMessage}
                                </p>
                            )}

                        </div>

                        {/* Reward Points Section */}
                        <div className="my-6 rounded-lg border border-gray-200 bg-gray-50 p-4">

                            <h3 className="font-semibold">
                                FormalFit Rewards
                            </h3>

                            {rewardLoading ? (
                                <p className="mt-3 text-sm text-gray-500">
                                    Loading reward points...
                                </p>
                            ) : rewardError ? (
                                <p className="mt-3 text-sm text-gray-500">
                                    Reward points could not be loaded.
                                </p>
                            ) : (
                                <>
                                    <p className="mt-3 text-2xl font-bold text-green-700">
                                        {currentPoints} Points
                                    </p>

                                    <p className="mt-1 text-xs text-gray-500">
                                        Your current reward points
                                    </p>

                                    {canRedeemRewards ? (
                                        <>
                                            <p className="mt-3 text-sm font-medium text-green-700">
                                                Congratulations! You can claim your 10% discount.
                                            </p>

                                            <label className="mt-4 flex cursor-pointer items-center gap-3">
                                                <input
                                                    type="checkbox"
                                                    checked={redeemRewardPoints}
                                                    onChange={(e) =>
                                                        setRedeemRewardPoints(e.target.checked)
                                                    }
                                                    className="h-4 w-4 accent-green-700"
                                                />

                                                <span className="text-sm font-medium">
                                                    Redeem 1000 Points
                                                </span>
                                            </label>
                                        </>
                                    ) : (
                                        <p className="mt-3 text-sm text-gray-600">
                                            You need {pointsNeeded} more points to claim your 10% discount.
                                        </p>
                                    )}
                                </>
                            )}

                        </div>

                        {/* Price Summary */}
                        <div className="space-y-4">

                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">
                                    Original Subtotal
                                </span>

                                <span className="font-medium">
                                    {formatPrice(originalSubtotal)}
                                </span>
                            </div>

                            {productDiscountAmount > 0 && (
                                <div className="flex justify-between text-sm text-green-700">
                                    <span>
                                        Product Discount
                                    </span>

                                    <span className="font-semibold">
                                        -{formatPrice(productDiscountAmount)}
                                    </span>
                                </div>
                            )}

                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">
                                    Subtotal After Product Discount
                                </span>

                                <span className="font-medium">
                                    {formatPrice(discountedSubtotal)}
                                </span>
                            </div>

                            {couponIsValid && couponDiscountAmount > 0 && (
                                <div className="flex justify-between text-sm text-green-700">
                                    <span>
                                        Coupon Discount ({appliedCoupon.code})
                                    </span>

                                    <span className="font-semibold">
                                        -{formatPrice(couponDiscountAmount)}
                                    </span>
                                </div>
                            )}

                            {redeemRewardPoints && rewardDiscount > 0 && (
                                <div className="flex justify-between text-sm text-green-700">
                                    <span>
                                        Reward Discount (10%)
                                    </span>

                                    <span className="font-semibold">
                                        -{formatPrice(rewardDiscount)}
                                    </span>
                                </div>
                            )}

                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">
                                    Delivery Charge
                                </span>

                                <span className="font-medium">
                                    {formatPrice(DELIVERY_CHARGE)}
                                </span>
                            </div>

                        </div>

                        <div className="my-5 border-t border-gray-200" />

                        {/* Grand Total */}
                        <div className="flex justify-between text-lg font-semibold">
                            <span>Grand Total</span>

                            <span>
                                {formatPrice(totalAmount)}
                            </span>
                        </div>

                        {/* Place Order Button */}
                        <button
                            type="submit"
                            disabled={loading || rewardLoading || couponLoading}
                            className="mt-7 w-full rounded-md bg-black px-6 py-4 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-400"
                        >
                            {loading
                                ? "Processing..."
                                : paymentMethod === "COD"
                                    ? "Place Order"
                                    : "Proceed to Payment"
                            }
                        </button>

                        <p className="mt-4 text-center text-xs leading-5 text-gray-500">
                            Your order information will be securely processed.
                        </p>

                    </div>
                </div>

            </form>
        </section>
    );
};

export default Checkout;
