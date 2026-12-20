
import React, { useEffect, useState } from 'react';

const API_URL = (
  import.meta.env.VITE_API_URL || "https://formalfit.onrender.com"
).replace(/\/$/, "");

const LatestCollections = ({ onProductClick, onAddToCart }) => {
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cartMessages, setCartMessages] = useState({});

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch(`${API_URL}/api/products`);

        if (!response.ok) {
          throw new Error("Failed to load products");
        }

        const data = await response.json();
        setProducts(Array.isArray(data) ? data : data.products || []);
      } catch (err) {
        console.error("Fetch products error:", err);
        setError("Products load kora jacche na.");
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

  const filteredProducts = category === "All"
    ? products
    : products.filter((product) => product.category === category);

  const handleProductClick = (product) => {
    if (onProductClick) {
      onProductClick(product);
    }
  };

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
    <div className="my-10 px-4 sm:px-[5vw] md:px-[7vw] lg:px-[9vw]">

      <div className="text-center py-8 text-3xl">
        <div className="inline-flex gap-2 items-center mb-3">
          <p className="text-gray-500 font-medium">
            LATEST <span className="text-gray-800 font-semibold">COLLECTIONS</span>
          </p>
          <p className="w-8 sm:w-12 h-[1px] sm:h-[2px] bg-gray-700"></p>
        </div>

        <p className="w-3/4 m-auto text-xs sm:text-sm md:text-base text-gray-600">
          Explore our new arrivals and find your perfect outfit today.
        </p>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap justify-center gap-3 mb-8">
        {categories.map((item) => (
          <button
            key={item}
            onClick={() => setCategory(item)}
            className={`px-4 py-2 rounded-full border text-sm transition ${category === item
              ? "bg-black text-white border-black"
              : "bg-white text-gray-700 border-gray-300 hover:bg-gray-100"
              }`}
          >
            {item}
          </button>
        ))}
      </div>

      {/* Product Grid */}
      {loading ? (
        <p className="text-center text-gray-500">Loading products...</p>
      ) : error ? (
        <p className="text-center text-red-500">{error}</p>
      ) : filteredProducts.length === 0 ? (
        <p className="text-center text-gray-500">
          No products found in this category.
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 gap-y-6">
          {filteredProducts.map((item) => {
            const sizes = Array.isArray(item.sizes) ? item.sizes : [];
            const hasSizes = sizes.length > 0;

            const availableStock = hasSizes
              ? sizes.some((size) => Number(size.stockQuantity) > 0)
              : Number(item.stockQuantity || 0) > 0;

            const discountPercentage = Number(
              item.effectiveDiscountPercentage || 0
            );

            const hasDiscount =
              discountPercentage > 0 &&
              Number(item.discountedPrice) < Number(item.price);

            return (
              <div
                key={item._id || item.id}
                className="text-gray-700"
              >
                <button
                  type="button"
                  onClick={() => handleProductClick(item)}
                  className="block w-full text-left cursor-pointer"
                  aria-label={`View ${item.name} details`}
                >
                  <div className="relative overflow-hidden bg-gray-100 rounded-sm">

                    {hasDiscount && (
                      <span className="absolute top-2 left-2 z-10 bg-red-600 text-white text-xs font-semibold px-2 py-1 rounded">
                        {discountPercentage}% OFF
                      </span>
                    )}

                    <img
                      src={item.image}
                      alt={item.name}
                      className="hover:scale-110 transition ease-in-out duration-300 w-full h-64 object-cover"
                    />
                  </div>

                  <p className="pt-3 pb-1 text-sm truncate hover:text-pink-500 transition">
                    {item.name}
                  </p>
                </button>

                {/* Product Rating */}
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-yellow-500 text-sm">★</span>

                  <span className="text-xs font-semibold text-gray-700">
                    {Number(item.averageRating || 0).toFixed(1)}
                  </span>

                  <span className="text-xs text-gray-500">
                    ({item.totalReviews || 0} reviews)
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap mt-2">
                  {hasDiscount ? (
                    <>
                      <span className="text-sm font-semibold text-red-600">
                        {getCurrencySymbol(item.currency)}
                        {Number(item.discountedPrice).toFixed(2)}
                      </span>

                      <span className="text-xs text-gray-400 line-through">
                        {getCurrencySymbol(item.currency)}
                        {Number(item.price).toFixed(2)}
                      </span>
                    </>
                  ) : (
                    <span className="text-sm font-medium">
                      {getCurrencySymbol(item.currency)}
                      {item.price}
                    </span>
                  )}
                </div>

                <p className="text-xs text-gray-500 mt-1">
                  {item.category}
                </p>

                <button
                  type="button"
                  onClick={() => handleAddToCart(item)}
                  disabled={!availableStock}
                  className="mt-3 w-full rounded-md border border-black px-3 py-2 text-xs font-medium transition hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-100 disabled:text-gray-400"
                >
                  {!availableStock ? "Out of Stock" : "Add to Cart"}
                </button>

                {cartMessages[item._id] && (
                  <p className={`mt-2 text-xs text-center ${cartMessages[item._id] === "Added to Cart!"
                    ? "text-green-600"
                    : "text-red-600"
                    }`}>
                    {cartMessages[item._id]}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LatestCollections;
