
import React, { useState } from "react";

import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import LatestCollections from "./components/LatestCollections";
import Features from "./components/Features";
import Footer from "./components/Footer";
import AuthModal from "./components/AuthModal";
import Dashboard from "./components/Dashboard";
import Collection from "./components/Collection";
import About from "./components/About";
import Contact from "./components/Contact";
import ProductDetails from "./components/ProductDetails";
import Checkout from "./components/Checkout";

const DELIVERY_CHARGE = 2;

const getSavedCart = () => {
  try {
    const savedCart = JSON.parse(
      localStorage.getItem("formalfit_cart")
    );

    return Array.isArray(savedCart) ? savedCart : [];
  } catch {
    return [];
  }
};

function App() {
  const [authMode, setAuthMode] = useState(null);
  const [showDashboard, setShowDashboard] = useState(false);
  const [currentPage, setCurrentPage] = useState("home");
  const [searchTerm, setSearchTerm] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productReturnPage, setProductReturnPage] = useState("home");

  const [pendingOrder, setPendingOrder] = useState(null);
  const [completedOrder, setCompletedOrder] = useState(null);

  const [cart, setCart] = useState(getSavedCart);

  const [checkoutReturnPage, setCheckoutReturnPage] = useState("product");
  const [checkoutFromCart, setCheckoutFromCart] = useState(false);

  const [isLoggedIn, setIsLoggedIn] = useState(
    () => !!localStorage.getItem("token")
  );

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user")) || null;
    } catch {
      return null;
    }
  });

  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const saveCart = (updatedCart) => {
    setCart(updatedCart);

    localStorage.setItem(
      "formalfit_cart",
      JSON.stringify(updatedCart)
    );
  };

  const navigateTo = (page) => {
    setCurrentPage(page);
    setShowDashboard(false);
    setSelectedProduct(null);
    setPendingOrder(null);

    if (page !== "collection") {
      setShowSearch(false);
      setSearchTerm("");
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleProductClick = (product) => {
    setProductReturnPage(currentPage);
    setSelectedProduct(product);
    setCurrentPage("product");
    setShowDashboard(false);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleProductBack = () => {
    setSelectedProduct(null);
    setCurrentPage(productReturnPage);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };


  const handleAddToCart = (product, sizeOrItems = null, quantity = 1) => {
    if (!product?._id) {
      showToast("Invalid product.", "error");
      return;
    }

    // Support both single size and multiple sizes
    const requestedItems = Array.isArray(sizeOrItems)
      ? sizeOrItems
      : [{
        size: sizeOrItems,
        quantity
      }];

    const sizes = Array.isArray(product.sizes) ? product.sizes : [];

    const newCart = [...cart];

    for (const requested of requestedItems) {
      const size = requested.size || null;
      const requestedQuantity = Number(requested.quantity);

      if (
        !Number.isInteger(requestedQuantity) ||
        requestedQuantity < 1
      ) {
        showToast("Invalid quantity.", "error");
        return;
      }

      const availableStock = sizes.length > 0
        ? Number(
          sizes.find((item) => item.size === size)?.stockQuantity || 0
        )
        : Number(product.stockQuantity || 0);

      if (availableStock <= 0) {
        showToast(
          size
            ? `${size} size is out of stock.`
            : "Product is out of stock.",
          "error"
        );
        return;
      }

      const existingIndex = newCart.findIndex(
        (item) =>
          item.product?._id === product._id &&
          (item.size || null) === size
      );

      const existingQuantity = existingIndex !== -1
        ? Number(newCart[existingIndex].quantity || 0)
        : 0;

      if (existingQuantity + requestedQuantity > availableStock) {
        showToast(
          `Only ${Math.max(0, availableStock - existingQuantity)} more pieces available for ${size || "this product"}.`,
          "error"
        );
        return;
      }

      if (existingIndex !== -1) {
        newCart[existingIndex] = {
          ...newCart[existingIndex],
          product,
          quantity: existingQuantity + requestedQuantity
        };
      } else {
        newCart.push({
          product,
          size,
          quantity: requestedQuantity
        });
      }
    }

    // Save all selected sizes together
    saveCart(newCart);
    showToast("Selected sizes added to cart successfully!");
  };


  // Remove product from cart
  const handleRemoveFromCart = (index) => {
    const newCart = cart.filter(
      (_, itemIndex) => itemIndex !== index
    );

    saveCart(newCart);
    showToast("Product removed from cart.");
  };

  // Update cart quantity
  const handleUpdateCartQuantity = (index, quantity) => {
    const newQuantity = Number(quantity);

    if (!Number.isInteger(newQuantity) || newQuantity < 1) {
      return;
    }

    const item = cart[index];

    if (!item) return;

    const sizes = Array.isArray(item.product?.sizes)
      ? item.product.sizes
      : [];

    const availableStock = sizes.length > 0
      ? Number(
        sizes.find((size) => size.size === item.size)?.stockQuantity || 0
      )
      : Number(item.product?.stockQuantity || 0);

    if (newQuantity > availableStock) {
      showToast(
        `Only ${availableStock} pieces available.`,
        "error"
      );
      return;
    }

    const newCart = cart.map((cartItem, itemIndex) =>
      itemIndex === index
        ? { ...cartItem, quantity: newQuantity }
        : cartItem
    );

    saveCart(newCart);
  };

  // Cart checkout
  const handleCartCheckout = () => {
    if (!cart.length) {
      showToast("Your cart is empty.", "error");
      return;
    }

    setPendingOrder({
      items: cart.map((item) => ({ ...item }))
    });

    setCheckoutReturnPage("cart");
    setCheckoutFromCart(true);

    if (!isLoggedIn) {
      setAuthMode("login");
      showToast("Please login to continue checkout.", "error");
      return;
    }

    setCurrentPage("checkout");
    setShowDashboard(false);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Single product order
  const handleOrderNow = (orderDetails) => {
    setPendingOrder(orderDetails);
    setCheckoutReturnPage("product");
    setCheckoutFromCart(false);

    if (!isLoggedIn) {
      setAuthMode("login");
      return;
    }

    setCurrentPage("checkout");
    setShowDashboard(false);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCheckoutBack = () => {
    if (checkoutReturnPage === "cart") {
      setCurrentPage("cart");
    } else {
      setCurrentPage("product");
    }

    setPendingOrder(null);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Called after successful COD order
  const handleOrderPlaced = (order) => {
    setCompletedOrder(order);
    setPendingOrder(null);

    // Clear cart only if checkout started from cart
    if (checkoutFromCart) {
      saveCart([]);
    }

    setCheckoutFromCart(false);
    setCurrentPage("orderSuccess");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSearchClick = () => {
    setCurrentPage("collection");
    setShowDashboard(false);
    setShowSearch(true);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLoginSuccess = (userData) => {
    setIsLoggedIn(true);
    setUser(userData);
    setShowDashboard(false);
    setAuthMode(null);

    localStorage.setItem("user", JSON.stringify(userData));

    if (pendingOrder) {
      setCurrentPage("checkout");
      showToast("Login successful. Complete your checkout.");
    } else {
      showToast("Login successful");
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setIsLoggedIn(false);
    setUser(null);
    setShowDashboard(false);
    setCurrentPage("home");
    setSelectedProduct(null);
    setPendingOrder(null);
    setCompletedOrder(null);
    setCheckoutFromCart(false);

    showToast("Logged out successfully");
  };

  // Get product discount pricing
  const getCartProductPricing = (product) => {
    const originalPrice = Number(product?.price || 0);

    const discountPercentage = Number(
      product?.effectiveDiscountPercentage ||
      (product?.discountEnabled ? product?.discountPercentage : 0) ||
      0
    );

    const discountedPrice =
      product?.discountedPrice !== undefined &&
        product?.discountedPrice !== null
        ? Number(product.discountedPrice)
        : Number(
          (
            originalPrice *
            (1 - discountPercentage / 100)
          ).toFixed(2)
        );

    const hasDiscount =
      discountPercentage > 0 &&
      discountedPrice < originalPrice;

    return {
      originalPrice,
      discountedPrice: hasDiscount ? discountedPrice : originalPrice,
      discountPercentage: hasDiscount ? discountPercentage : 0
    };
  };

  // Cart calculations
  const subtotal = cart.reduce((total, item) => {
    const pricing = getCartProductPricing(item.product);

    return (
      total +
      pricing.discountedPrice * Number(item.quantity || 1)
    );
  }, 0);

  const originalSubtotal = cart.reduce(
    (total, item) =>
      total +
      Number(item.product?.price || 0) *
      Number(item.quantity || 1),
    0
  );

  const totalProductDiscount = originalSubtotal - subtotal;

  const totalItems = cart.reduce(
    (total, item) => total + Number(item.quantity || 1),
    0
  );

  const grandTotal = subtotal + DELIVERY_CHARGE;

  // Shopping Cart UI
  const renderCart = () => {
    return (
      <section className="mx-auto min-h-screen max-w-6xl px-4 py-10 sm:px-8">

        <h1 className="text-3xl font-semibold">
          Shopping Cart
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Review your products before checkout.
        </p>

        {!cart.length ? (
          <div className="py-24 text-center">

            <div className="text-5xl">🛍️</div>

            <h2 className="mt-5 text-2xl font-semibold">
              Your cart is empty
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Looks like you haven't added anything yet.
            </p>

            <button
              onClick={() => navigateTo("collection")}
              className="mt-7 rounded-md bg-black px-8 py-3 text-sm font-medium text-white hover:bg-gray-800"
            >
              Explore Collection
            </button>

          </div>
        ) : (
          <div className="mt-10 grid gap-10 lg:grid-cols-3">

            {/* Cart Products */}
            <div className="space-y-5 lg:col-span-2">

              {cart.map((item, index) => {
                const product = item.product;
                const quantity = Number(item.quantity || 1);
                const pricing = getCartProductPricing(product);

                return (
                  <div
                    key={`${product._id}-${item.size || "no-size"}-${index}`}
                    className="flex flex-col gap-5 rounded-lg border border-gray-200 p-4 sm:flex-row"
                  >

                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-40 w-full rounded-md bg-gray-100 object-cover sm:h-36 sm:w-32"
                    />

                    <div className="flex flex-1 flex-col justify-between">

                      <div>
                        <h3 className="text-lg font-medium">
                          {product.name}
                        </h3>

                        {item.size && (
                          <p className="mt-1 text-sm text-gray-500">
                            Size: {item.size}
                          </p>
                        )}

                        {/* Product Price */}
                        <div className="mt-2 flex flex-wrap items-center gap-2">

                          {pricing.discountPercentage > 0 ? (
                            <>
                              <span className="font-semibold text-gray-400 line-through">
                                ${pricing.originalPrice.toFixed(2)}
                              </span>

                              <span className="font-semibold text-green-700">
                                ${pricing.discountedPrice.toFixed(2)}
                              </span>

                              <span className="rounded bg-green-100 px-2 py-1 text-xs font-semibold text-green-700">
                                {pricing.discountPercentage}% OFF
                              </span>
                            </>
                          ) : (
                            <span className="font-semibold">
                              ${pricing.originalPrice.toFixed(2)}
                            </span>
                          )}

                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">

                        {/* Quantity Controls */}
                        <div className="flex items-center rounded-md border border-gray-300">

                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateCartQuantity(index, quantity - 1)
                            }
                            disabled={quantity <= 1}
                            className="px-4 py-2 disabled:opacity-40"
                          >
                            −
                          </button>

                          <span className="min-w-10 text-center text-sm">
                            {quantity}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateCartQuantity(index, quantity + 1)
                            }
                            disabled={(() => {
                              const sizes = Array.isArray(product.sizes)
                                ? product.sizes
                                : [];

                              const stock = sizes.length > 0
                                ? Number(
                                  sizes.find((s) => s.size === item.size)?.stockQuantity || 0
                                )
                                : Number(product.stockQuantity || 0);

                              return quantity >= stock;
                            })()}
                            className="px-4 py-2 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            +
                          </button>

                        </div>

                        {/* Item Total */}
                        <div className="flex items-center gap-5">

                          <div className="text-right">

                            {pricing.discountPercentage > 0 && (
                              <p className="text-sm text-gray-400 line-through">
                                ${(pricing.originalPrice * quantity).toFixed(2)}
                              </p>
                            )}

                            <p className="font-semibold text-green-700">
                              ${(pricing.discountedPrice * quantity).toFixed(2)}
                            </p>

                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveFromCart(index)}
                            className="text-sm text-red-600 hover:text-red-800"
                          >
                            Remove
                          </button>

                        </div>

                      </div>
                    </div>
                  </div>
                );
              })}

            </div>

            {/* Cart Summary */}
            <div>
              <div className="sticky top-6 rounded-lg border border-gray-200 p-5">

                <h2 className="text-xl font-semibold">
                  Cart Summary
                </h2>

                <div className="mt-6 flex justify-between text-sm">
                  <span className="text-gray-500">
                    Total Items
                  </span>

                  <span>{totalItems}</span>
                </div>

                <div className="mt-4 flex justify-between text-sm">
                  <span className="text-gray-500">
                    Subtotal
                  </span>

                  <span className="font-medium">
                    ${subtotal.toFixed(2)}
                  </span>
                </div>

                {totalProductDiscount > 0 && (
                  <div className="mt-4 flex justify-between text-sm">
                    <span className="text-green-700">
                      Product Discount
                    </span>

                    <span className="font-medium text-green-700">
                      -${totalProductDiscount.toFixed(2)}
                    </span>
                  </div>
                )}

                <div className="mt-4 flex justify-between text-sm">
                  <span className="text-gray-500">
                    Delivery Charge
                  </span>

                  <span className="font-medium">
                    ${DELIVERY_CHARGE.toFixed(2)}
                  </span>
                </div>

                <div className="my-5 border-t border-gray-200" />

                <div className="flex justify-between text-lg font-semibold">
                  <span>Grand Total</span>
                  <span>${grandTotal.toFixed(2)}</span>
                </div>

                <button
                  type="button"
                  onClick={handleCartCheckout}
                  className="mt-7 w-full rounded-md bg-black px-6 py-4 text-sm font-medium text-white transition hover:bg-gray-800"
                >
                  Proceed to Checkout
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo("collection")}
                  className="mt-3 w-full rounded-md border border-gray-300 px-6 py-3 text-sm font-medium hover:bg-gray-50"
                >
                  Continue Shopping
                </button>

              </div>
            </div>

          </div>
        )}

      </section>
    );
  };

  const renderPage = () => {
    if (showDashboard && isLoggedIn) {
      return (
        <Dashboard
          user={user}
          onBack={() => setShowDashboard(false)}
        />
      );
    }

    switch (currentPage) {
      case "product":
        return selectedProduct ? (
          <ProductDetails
            product={selectedProduct}
            onBack={handleProductBack}
            onOrderNow={handleOrderNow}
            onAddToCart={handleAddToCart}
          />
        ) : null;

      case "cart":
        return renderCart();

      case "checkout":
        return pendingOrder && isLoggedIn ? (
          <Checkout
            orderDetails={pendingOrder}
            user={user}
            onBack={handleCheckoutBack}
            showToast={showToast}
            onOrderPlaced={handleOrderPlaced}
          />
        ) : null;

      case "orderSuccess":
        return (
          <section className="flex min-h-[70vh] items-center justify-center px-4 py-16">
            <div className="w-full max-w-lg rounded-xl border border-gray-200 p-8 text-center shadow-sm">

              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl text-green-600">
                ✓
              </div>

              <h1 className="mt-6 text-2xl font-semibold">
                Order Placed Successfully!
              </h1>

              <p className="mt-3 text-sm leading-6 text-gray-500">
                Thank you for shopping with FormalFit.
                Your order has been received successfully.
              </p>

              {completedOrder && (
                <div className="mt-6 rounded-lg bg-gray-50 p-4 text-left text-sm">

                  <div className="flex justify-between gap-3">
                    <span className="text-gray-500">Order ID</span>
                    <span className="break-all font-medium">
                      {completedOrder._id}
                    </span>
                  </div>

                  <div className="mt-3 flex justify-between">
                    <span className="text-gray-500">Payment Method</span>
                    <span className="font-medium">
                      {completedOrder.paymentMethod}
                    </span>
                  </div>

                  <div className="mt-3 flex justify-between">
                    <span className="text-gray-500">Payment Status</span>
                    <span className="font-medium">
                      {completedOrder.paymentStatus}
                    </span>
                  </div>

                  <div className="mt-3 flex justify-between">
                    <span className="text-gray-500">Order Status</span>
                    <span className="font-medium">
                      {completedOrder.orderStatus}
                    </span>
                  </div>

                  {completedOrder.totalAmount !== undefined && (
                    <div className="mt-3 flex justify-between">
                      <span className="text-gray-500">Total Amount</span>
                      <span className="font-semibold">
                        ${Number(completedOrder.totalAmount).toFixed(2)}
                      </span>
                    </div>
                  )}

                </div>
              )}

              <button
                onClick={() => {
                  setCompletedOrder(null);
                  setSelectedProduct(null);
                  setCurrentPage("home");
                  setCheckoutFromCart(false);

                  window.scrollTo({
                    top: 0,
                    behavior: "smooth"
                  });
                }}
                className="mt-7 w-full rounded-md bg-black px-6 py-4 text-sm font-medium text-white transition hover:bg-gray-800"
              >
                Continue Shopping
              </button>

            </div>
          </section>
        );

      case "collection":
        return (
          <Collection
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            showSearch={showSearch}
            onProductClick={handleProductClick}
            onAddToCart={handleAddToCart}
          />
        );

      case "about":
        return <About />;

      case "contact":
        return <Contact showToast={showToast} />;

      default:
        return (
          <>
            <Hero onProductClick={handleProductClick} />

            <LatestCollections
              onProductClick={handleProductClick}
              onAddToCart={handleAddToCart}
            />

            <Features
              isLoggedIn={isLoggedIn}
              onLoginClick={() => setAuthMode("login")}
              showToast={showToast}
            />
          </>
        );
    }
  };

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans">

      <Navbar
        onNavigate={navigateTo}
        currentPage={currentPage}
        onLoginClick={() => setAuthMode("login")}
        onSignupClick={() => setAuthMode("signup")}
        isLoggedIn={isLoggedIn}
        user={user}
        onLogout={handleLogout}
        onDashboardClick={() => {
          setShowDashboard(true);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onSearchClick={handleSearchClick}
        onCartClick={() => navigateTo("cart")}
        cartCount={totalItems}
      />

      <main>{renderPage()}</main>

      {!showDashboard && <Footer onNavigate={navigateTo} />}

      {authMode && (
        <AuthModal
          mode={authMode}
          onClose={() => setAuthMode(null)}
          onSwitchMode={(newMode) => setAuthMode(newMode)}
          onSuccess={handleLoginSuccess}
          showToast={showToast}
        />
      )}

      {toast && (
        <div className={`toast-message ${toast.type}`}>
          <span>
            {toast.type === "success" ? "✓" : "✕"}
          </span>
          <p>{toast.message}</p>
        </div>
      )}

    </div>
  );
}

export default App;
