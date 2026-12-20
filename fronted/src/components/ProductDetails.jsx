
import React, { useEffect, useState } from "react";
import ProductReviews from "./ProductReviews";

const ProductDetails = ({ product, onBack, onOrderNow, onAddToCart }) => {
    const [selectedSizes, setSelectedSizes] = useState({});
    const [quantity, setQuantity] = useState(1);
    const [cartMessage, setCartMessage] = useState("");

    const sizes = Array.isArray(product?.sizes) ? product.sizes : [];
    const hasSizes = sizes.length > 0;

    const selectedItems = sizes.filter(
        (item) => Number(selectedSizes[item.size] || 0) > 0
    ).map((item) => ({
        size: item.size,
        quantity: Number(selectedSizes[item.size]),
        stockQuantity: Number(item.stockQuantity || 0)
    }));

    const totalQuantity = hasSizes
        ? selectedItems.reduce((sum, item) => sum + item.quantity, 0)
        : quantity;

    const currencySymbol =
        product.currency === "BDT" ? "৳" :
            product.currency === "EUR" ? "€" :
                product.currency === "GBP" ? "£" : "$";

    const originalPrice = Number(product?.price || 0);

    const discountPercentage = Number(
        product?.effectiveDiscountPercentage || 0
    );

    const discountedPrice = Number(
        product?.discountedPrice ?? originalPrice
    );

    const hasDiscount =
        discountPercentage > 0 &&
        discountedPrice < originalPrice;

    const finalPrice = hasDiscount
        ? discountedPrice
        : originalPrice;

    const totalPrice = finalPrice * totalQuantity;

    const totalOriginalPrice = originalPrice * totalQuantity;

    const availableSizes = sizes.filter(
        (item) => Number(item.stockQuantity || 0) > 0
    );

    const productStock = Number(product?.stockQuantity || 0);

    useEffect(() => {
        setSelectedSizes({});
        setQuantity(1);
        setCartMessage("");
    }, [product?._id]);

    const handleSizeChange = (size) => {
        setSelectedSizes((prev) => {
            const updated = { ...prev };

            if (updated[size]) {
                delete updated[size];
            } else {
                updated[size] = 1;
            }

            return updated;
        });

        setCartMessage("");
    };

    const updateSizeQuantity = (size, newQuantity) => {
        const sizeData = sizes.find(
            (item) => item.size === size
        );

        const stock = Number(sizeData?.stockQuantity || 0);

        setSelectedSizes((prev) => ({
            ...prev,
            [size]: Math.max(1, Math.min(stock, newQuantity))
        }));

        setCartMessage("");
    };

    const validateSelection = () => {
        if (hasSizes && selectedItems.length === 0) {
            setCartMessage("Please select at least one available size.");
            return false;
        }

        if (!hasSizes && productStock <= 0) {
            setCartMessage("This product is out of stock.");
            return false;
        }

        if (!hasSizes && quantity > productStock) {
            setCartMessage("Selected quantity is not available.");
            return false;
        }

        for (const item of selectedItems) {
            if (
                item.stockQuantity <= 0 ||
                item.quantity > item.stockQuantity
            ) {
                setCartMessage(`${item.size} size quantity is not available.`);
                return false;
            }
        }

        return true;
    };

    const handleOrder = () => {
        if (!validateSelection()) return;

        if (hasSizes) {
            onOrderNow({
                product,
                sizes: selectedItems.map(({ size, quantity }) => ({
                    size,
                    quantity
                })),
                quantity: totalQuantity
            });
        } else {
            onOrderNow({
                product,
                size: null,
                quantity
            });
        }
    };


    const handleAddToCart = () => {
        if (!validateSelection()) return;

        if (typeof onAddToCart !== "function") {
            setCartMessage("Add to Cart is currently unavailable.");
            return;
        }

        if (hasSizes) {
            onAddToCart(
                product,
                selectedItems.map((item) => ({
                    size: item.size,
                    quantity: item.quantity
                }))
            );
        } else {
            onAddToCart(product, null, quantity);
        }

        setCartMessage("Product added to your cart!");
    };


    const hasSelection = hasSizes
        ? selectedItems.length > 0
        : productStock > 0;

    return (
        <section className="mx-auto min-h-screen max-w-7xl px-4 py-10 sm:px-8">

            <button
                onClick={onBack}
                className="mb-8 text-sm text-gray-600 hover:text-black"
            >
                ← Back to Products
            </button>

            <div className="grid gap-10 md:grid-cols-2">

                <div className="relative overflow-hidden bg-gray-100">
                    {hasDiscount && (
                        <span className="absolute left-4 top-4 z-10 rounded bg-red-600 px-3 py-2 text-sm font-semibold text-white">
                            {discountPercentage}% OFF
                        </span>
                    )}

                    <img
                        src={product.image}
                        alt={product.name}
                        className="h-full max-h-[650px] w-full object-cover"
                    />
                </div>

                <div className="py-2">

                    <p className="text-sm uppercase tracking-widest text-gray-500">
                        {product.category}
                    </p>

                    <h1 className="mt-3 text-3xl font-semibold text-gray-900 sm:text-4xl">
                        {product.name}
                    </h1>

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                        <p className={`text-2xl font-semibold ${hasDiscount ? "text-red-600" : "text-gray-900"}`}>
                            {currencySymbol}
                            {finalPrice.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2
                            })}
                        </p>

                        {hasDiscount && (
                            <>
                                <span className="text-lg text-gray-400 line-through">
                                    {currencySymbol}
                                    {originalPrice.toLocaleString()}
                                </span>

                                <span className="rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-600">
                                    Save {discountPercentage}%
                                </span>
                            </>
                        )}
                    </div>

                    <div className="my-6 border-t border-gray-200" />

                    <h2 className="font-semibold">Product Description</h2>

                    <p className="mt-3 whitespace-pre-line text-sm leading-7 text-gray-600">
                        {product.description}
                    </p>

                    <div className="my-6 border-t border-gray-200" />

                    {hasSizes && (
                        <div>
                            <h2 className="font-semibold">
                                Select Sizes
                            </h2>

                            <p className="mt-1 text-xs text-gray-500">
                                You can select multiple sizes.
                            </p>

                            <div className="mt-4 flex flex-wrap gap-3">
                                {sizes.map((item) => {
                                    const stock = Number(item.stockQuantity || 0);
                                    const isSelected = !!selectedSizes[item.size];
                                    const isOutOfStock = stock <= 0;

                                    return (
                                        <button
                                            key={item.size}
                                            type="button"
                                            disabled={isOutOfStock}
                                            title={
                                                isOutOfStock
                                                    ? "This size is out of stock"
                                                    : `Available stock: ${stock}`
                                            }
                                            onClick={() => handleSizeChange(item.size)}
                                            className={`min-w-14 rounded-md border px-4 py-3 text-sm transition ${isOutOfStock
                                                ? "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400"
                                                : isSelected
                                                    ? "border-black bg-black text-white"
                                                    : "border-gray-300 hover:border-black"
                                                }`}
                                        >
                                            {item.size}
                                        </button>
                                    );
                                })}
                            </div>

                            {selectedItems.length > 0 && (
                                <div className="mt-6 space-y-4">
                                    <h3 className="font-semibold">
                                        Selected Sizes & Quantity
                                    </h3>

                                    {selectedItems.map((item) => (
                                        <div
                                            key={item.size}
                                            className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-gray-200 p-4"
                                        >
                                            <div>
                                                <p className="font-semibold">
                                                    Size {item.size}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {item.stockQuantity} pieces available
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => updateSizeQuantity(
                                                        item.size,
                                                        item.quantity - 1
                                                    )}
                                                    disabled={item.quantity <= 1}
                                                    className="h-9 w-9 border border-gray-300 disabled:opacity-40"
                                                >
                                                    -
                                                </button>

                                                <span className="min-w-6 text-center">
                                                    {item.quantity}
                                                </span>

                                                <button
                                                    type="button"
                                                    onClick={() => updateSizeQuantity(
                                                        item.size,
                                                        item.quantity + 1
                                                    )}
                                                    disabled={item.quantity >= item.stockQuantity}
                                                    className="h-9 w-9 border border-gray-300 disabled:opacity-40"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {!hasSizes && (
                        <div className="mt-6">
                            <h2 className="font-semibold">Availability</h2>

                            <p className={`mt-2 text-sm ${productStock > 0 ? "text-green-600" : "text-red-600"
                                }`}>
                                {productStock > 0
                                    ? `${productStock} pieces available`
                                    : "Out of Stock"}
                            </p>

                            <div className="mt-6">
                                <label className="font-semibold">
                                    Quantity
                                </label>

                                <div className="mt-3 flex items-center gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setQuantity(prev => Math.max(1, prev - 1))}
                                        disabled={quantity <= 1}
                                        className="h-10 w-10 border border-gray-300 disabled:opacity-40"
                                    >
                                        -
                                    </button>

                                    <span className="min-w-6 text-center">
                                        {quantity}
                                    </span>

                                    <button
                                        type="button"
                                        onClick={() => setQuantity(prev => Math.min(productStock, prev + 1))}
                                        disabled={quantity >= productStock}
                                        className="h-10 w-10 border border-gray-300 disabled:opacity-40"
                                    >
                                        +
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {hasSizes && (
                        <div className="mt-6">
                            <h2 className="font-semibold">Total Selected Quantity</h2>
                            <p className="mt-2 text-sm text-gray-600">
                                {totalQuantity} pieces
                            </p>
                        </div>
                    )}

                    <div className="mt-7 border-t border-gray-200 pt-5">
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-500">Total Price</span>

                            <div className="text-right">
                                {hasDiscount && (
                                    <p className="text-sm text-gray-400 line-through">
                                        {currencySymbol}
                                        {totalOriginalPrice.toLocaleString()}
                                    </p>
                                )}

                                <p className="text-lg font-semibold">
                                    {currencySymbol}
                                    {totalPrice.toLocaleString(undefined, {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2
                                    })}
                                </p>
                            </div>
                        </div>
                    </div>

                    {cartMessage && (
                        <p className={`mt-4 text-sm ${cartMessage.includes("added")
                            ? "text-green-600"
                            : "text-red-600"
                            }`}>
                            {cartMessage}
                        </p>
                    )}

                    <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">

                        <button
                            type="button"
                            onClick={handleAddToCart}
                            disabled={!hasSelection}
                            className="w-full rounded-md border border-black px-6 py-4 text-sm font-medium text-black transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Add to Cart
                        </button>

                        <button
                            type="button"
                            onClick={handleOrder}
                            disabled={!hasSelection}
                            className="w-full rounded-md bg-black px-6 py-4 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-400"
                        >
                            {!hasSelection ? "Select Size" : "Order Now"}
                        </button>

                    </div>

                </div>
            </div>
            <ProductReviews productId={product._id} />
        </section>
    );
};

export default ProductDetails;
