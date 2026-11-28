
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

  const handleOrderNow = (orderDetails) => {
    setPendingOrder(orderDetails);

    if (!isLoggedIn) {
      setAuthMode("login");
      return;
    }

    setCurrentPage("checkout");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCheckoutBack = () => {
    setCurrentPage("product");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOrderPlaced = (order) => {
    setCompletedOrder(order);
    setPendingOrder(null);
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

    showToast("Logged out successfully");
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
          />
        ) : null;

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
                    <span className="text-gray-500">
                      Order ID
                    </span>
                    <span className="font-medium break-all">
                      {completedOrder._id}
                    </span>
                  </div>

                  <div className="mt-3 flex justify-between">
                    <span className="text-gray-500">
                      Payment Method
                    </span>
                    <span className="font-medium">
                      {completedOrder.paymentMethod}
                    </span>
                  </div>

                  <div className="mt-3 flex justify-between">
                    <span className="text-gray-500">
                      Payment Status
                    </span>
                    <span className="font-medium">
                      {completedOrder.paymentStatus}
                    </span>
                  </div>

                  <div className="mt-3 flex justify-between">
                    <span className="text-gray-500">
                      Order Status
                    </span>
                    <span className="font-medium">
                      {completedOrder.orderStatus}
                    </span>
                  </div>
                </div>
              )}

              <button
                onClick={() => {
                  setCompletedOrder(null);
                  setSelectedProduct(null);
                  setCurrentPage("home");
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
        onCartClick={() =>
          showToast("Cart feature is not implemented yet", "error")
        }
      />

      <main>{renderPage()}</main>

      {!showDashboard && <Footer />}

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
