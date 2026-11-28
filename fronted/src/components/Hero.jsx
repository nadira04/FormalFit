
import React, { useState } from "react";
import homeModelImg from "../assets/homemodel.webp";

const API_URL = (
  import.meta.env.VITE_API_URL || "https://formalfit.onrender.com"
).replace(/\/$/, "");

const HERO_PRODUCT_ID = "6b0a8ebc5e9d39a2e469e769";

const Hero = ({ onProductClick }) => {
  const [loading, setLoading] = useState(false);

  const handleProductClick = async () => {
    if (loading) return;

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/products`);

      const contentType = response.headers.get("content-type") || "";

      if (!response.ok || !contentType.includes("application/json")) {
        const errorText = await response.text();
        console.error("API Response:", errorText.slice(0, 300));
        throw new Error(`Product API error: ${response.status}`);
      }

      const data = await response.json();

      const products = Array.isArray(data)
        ? data
        : data.products || data.data || [];

      const heroProduct = products.find(
        (item) => item._id === HERO_PRODUCT_ID
      );

      if (!heroProduct) {
        throw new Error("Hero product not found. Check product ID and approval status.");
      }
      onProductClick({
        ...heroProduct,
        image: homeModelImg
      });


    } catch (error) {
      console.error("Hero Product Error:", error);
      alert(error.message || "Unable to load product.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row border border-gray-300 my-6 mx-4 sm:mx-[5vw] md:mx-[7vw] lg:mx-[9vw]">

      {/* Hero Left Side */}
      <div className="w-full sm:w-1/2 flex items-center justify-center py-10 sm:py-0">
        <div className="text-[#414141]">

          <div className="flex items-center gap-2">
            <p className="w-8 md:w-11 h-[2px] bg-[#414141]"></p>
            <p className="font-medium text-sm md:text-base">
              OUR BESTSELLERS
            </p>
          </div>

          <h1 className="text-3xl sm:py-3 lg:text-5xl leading-relaxed font-serif">
            Latest Arrivals
          </h1>

          <div
            onClick={handleProductClick}
            className="flex items-center gap-2 cursor-pointer"
          >
            <p className="font-semibold text-sm md:text-base">
              {loading ? "LOADING..." : "SHOP NOW"}
            </p>
            <p className="w-8 md:w-11 h-[1px] bg-[#414141]"></p>
          </div>

        </div>
      </div>

      {/* Hero Right Side */}
      <div className="w-full sm:w-1/2 bg-[#fde1d3] flex justify-center items-end">
        <img
          src={homeModelImg}
          alt="Hero Model"
          onClick={handleProductClick}
          className="w-full h-auto object-cover cursor-pointer"
        />
      </div>

    </div>
  );
};

export default Hero;
