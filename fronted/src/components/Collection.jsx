
import React, { useEffect, useState } from "react";

const API_URL = (
    import.meta.env.VITE_API_URL || "https://formalfit.onrender.com"
).replace(/\/$/, "");

const Collection = ({
    searchTerm,
    setSearchTerm,
    showSearch,
    onProductClick,
    onAddToCart
}) => {
    const [products, setProducts] = useState([]);
    const [category, setCategory] = useState("All");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [cartMessages, setCartMessages] = useState({});

    useEffect(() => {
        const fetchProducts = async () => {
            try {
                const response = await fetch(`${API_URL}/api/products`);
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.message || "Failed to load products");
                }

                setProducts(Array.isArray(data) ? data : data.products || []);
            } catch (err) {
                setError(err.message || "Failed to load products");
            } finally {
                setLoading(false);
            }
        };

        fetchProducts();
    }, []);

    const categories = [
        "All",
        ...new Set(products.map((product) => product.category).filter(Boolean))
    ];

    const filteredProducts = products.filter((product) => {
        const matchesCategory =
            category === "All" || product.category === category;

        const term = (searchTerm || "").trim().toLowerCase();

        const matchesSearch =
            !term ||
            [product.name, product.description, product.category].some(
                (value) => value?.toLowerCase().includes(term)
            );

        return matchesCategory && matchesSearch;
    });

    const getCurrencySymbol = (currency) => {
        switch (currency) {
            case "BDT": return "৳";
            case "EUR": return "€";
            case "GBP": return "£";
            default: return "$";
        }
    };

    const handleAddToCart = (product) => {
        if (typeof onAddToCart !== "function") {
            return;
        }

        const sizes = Array.isArray(product.sizes) ? product.sizes : [];
        const hasSizes = sizes.length > 0;

        let selectedSize = null;

        if (hasSizes) {
            const availableSize = sizes.find(
                (item) => Number(item.stockQuantity) > 0
            );

            if (!availableSize) {
                setCartMessages((prev) => ({
                    ...prev,
                    [product._id]: "Out of Stock"
                }));
                return;
            }

            selectedSize = availableSize.size;
        } else if (Number(product.stockQuantity || 0) <= 0) {
            setCartMessages((prev) => ({
                ...prev,
                [product._id]: "Out of Stock"
            }));
            return;
        }

        onAddToCart(product, selectedSize, 1);

        setCartMessages((prev) => ({
            ...prev,
            [product._id]: "Added to Cart!"
        }));
    };

    return (
        <section className="mx-auto min-h-[60vh] max-w-7xl px-4 py-12 sm:px-8">
            <div className="mb-10 text-center">
                <p className="mb-3 text-sm tracking-[0.25em] text-pink-500">
                    DISCOVER YOUR STYLE
                </p>
                <h1 className="text-4xl font-semibold">
                    Our <span className="text-pink-500">Collection</span>
                </h1>
            </div>

            {showSearch && (
                <input
                    type="search"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search products..."
                    className="mx-auto mb-6 block w-full max-w-lg rounded-md border border-gray-300 px-4 py-3 outline-none focus:border-pink-500"
                />
            )}

            <div className="mb-8 flex flex-wrap justify-center gap-3">
                {categories.map((item) => (
                    <button
                        key={item}
                        onClick={() => setCategory(item)}
                        className={`rounded-full border px-4 py-2 text-sm ${category === item
                            ? "border-black bg-black text-white"
                            : "border-gray-300 hover:border-pink-500"
                            }`}
                    >
                        {item}
                    </button>
                ))}
            </div>

            {loading ? (
                <p className="py-10 text-center">Loading products...</p>
            ) : error ? (
                <p className="py-10 text-center text-red-600">{error}</p>
            ) : filteredProducts.length === 0 ? (
                <p className="py-10 text-center text-gray-500">
                    No products found.
                </p>
            ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {filteredProducts.map((product) => {
                        const sizes = Array.isArray(product.sizes)
                            ? product.sizes
                            : [];

                        const hasSizes = sizes.length > 0;

                        const availableStock = hasSizes
                            ? sizes.some(
                                (size) => Number(size.stockQuantity) > 0
                            )
                            : Number(product.stockQuantity || 0) > 0;

                        const discountPercentage = Number(
                            product.effectiveDiscountPercentage || 0
                        );

                        const hasDiscount =
                            discountPercentage > 0 &&
                            Number(product.discountedPrice) < Number(product.price);

                        return (
                            <article
                                key={product._id}
                                className="overflow-hidden border border-gray-100 transition hover:shadow-lg"
                            >
                                <button
                                    type="button"
                                    onClick={() => onProductClick?.(product)}
                                    className="block w-full cursor-pointer text-left"
                                >
                                    <div className="relative aspect-[3/4] overflow-hidden bg-gray-100">
                                        {hasDiscount && (
                                            <span className="absolute left-3 top-3 z-10 rounded bg-red-600 px-3 py-1.5 text-xs font-semibold text-white">
                                                {discountPercentage}% OFF
                                            </span>
                                        )}

                                        <img
                                            src={product.image}
                                            alt={product.name}
                                            className="h-full w-full object-cover transition duration-300 hover:scale-105"
                                        />
                                    </div>

                                    <div className="p-4 pb-2">
                                        <p className="text-xs uppercase text-pink-500">
                                            {product.category}
                                        </p>

                                        <h2 className="mt-2 font-medium">
                                            {product.name}
                                        </h2>


                                        <div className="mt-2 flex items-center gap-1.5">
                                            <span className="text-yellow-500">★</span>
                                            <span className="text-sm font-medium text-gray-700">
                                                {Number(product.averageRating || 0).toFixed(1)}
                                            </span>
                                            <span className="text-xs text-gray-500">
                                                ({product.totalReviews || 0} reviews)
                                            </span>
                                        </div>

                                        <p className="mt-2 line-clamp-2 text-sm text-gray-500">
                                            {product.description}
                                        </p>

                                        <div className="mt-3 flex flex-wrap items-center gap-2">
                                            {hasDiscount ? (
                                                <>
                                                    <span className="font-semibold text-red-600">
                                                        {getCurrencySymbol(product.currency)}
                                                        {Number(product.discountedPrice).toFixed(2)}
                                                    </span>

                                                    <span className="text-sm text-gray-400 line-through">
                                                        {getCurrencySymbol(product.currency)}
                                                        {Number(product.price).toFixed(2)}
                                                    </span>
                                                </>
                                            ) : (
                                                <span className="font-semibold">
                                                    {getCurrencySymbol(product.currency)}
                                                    {Number(product.price).toLocaleString()}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </button>

                                <div className="px-4 pb-4">
                                    <button
                                        type="button"
                                        onClick={() => handleAddToCart(product)}
                                        disabled={!availableStock}
                                        className="w-full rounded-md border border-black px-4 py-3 text-sm font-medium transition hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-100 disabled:text-gray-400"
                                    >
                                        {!availableStock
                                            ? "Out of Stock"
                                            : "Add to Cart"}
                                    </button>

                                    {cartMessages[product._id] && (
                                        <p className={`mt-2 text-center text-xs ${cartMessages[product._id] === "Added to Cart!"
                                            ? "text-green-600"
                                            : "text-red-600"
                                            }`}>
                                            {cartMessages[product._id]}
                                        </p>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </section>
    );
};

export default Collection;
