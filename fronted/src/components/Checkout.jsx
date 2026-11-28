
import React, { useState } from "react";

const API_URL = (
    import.meta.env.VITE_API_URL || "https://formalfit.onrender.com"
).replace(/\/$/, "");

const DELIVERY_CHARGE = 2;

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
    // Support both cart checkout and old single-product checkout
    const items = orderDetails?.items?.length
        ? orderDetails.items
        : orderDetails?.product
            ? [{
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

    const [delivery, setDelivery] = useState({
        fullName: user?.name || "",
        email: user?.email || "",
        address: "",
        city: "",
        postalCode: "",
        country: "Bangladesh"
    });

    const selectedCountry = countries.find(
        (item) => item.code === countryCode
    ) || countries[0];

    const subtotal = items.reduce((total, item) => {
        return total +
            Number(item.product?.price || 0) *
            Number(item.quantity || 1);
    }, 0);

    const totalAmount = subtotal + DELIVERY_CHARGE;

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

        setLoading(true);

        try {
            const orderDelivery = {
                ...delivery,
                phone: `${countryCode}${phone}`
            };

            // Send all products to backend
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
                    paymentMethod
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

                {/* Order Summary */}
                <div>
                    <div className="sticky top-6 rounded-lg border border-gray-200 p-5">

                        <h2 className="text-xl font-semibold">
                            Order Summary ({items.length})
                        </h2>

                        <div className="mt-6 max-h-96 space-y-5 overflow-y-auto">

                            {items.map((item, index) => {
                                const product = item.product;
                                const quantity = Number(item.quantity || 1);
                                const itemTotal =
                                    Number(product.price) * quantity;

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

                                            <p className="mt-2 font-semibold">
                                                {formatPrice(itemTotal)}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}

                        </div>

                        <div className="my-6 border-t border-gray-200" />

                        <div className="flex justify-between text-sm">
                            <span className="text-gray-500">
                                Subtotal
                            </span>

                            <span className="font-medium">
                                {formatPrice(subtotal)}
                            </span>
                        </div>

                        <div className="mt-4 flex justify-between text-sm">
                            <span className="text-gray-500">
                                Delivery Charge
                            </span>

                            <span className="font-medium">
                                {formatPrice(DELIVERY_CHARGE)}
                            </span>
                        </div>

                        <div className="my-5 border-t border-gray-200" />

                        <div className="flex justify-between text-lg font-semibold">
                            <span>Grand Total</span>

                            <span>
                                {formatPrice(totalAmount)}
                            </span>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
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
