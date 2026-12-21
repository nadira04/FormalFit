import React from 'react';

const Footer = ({ onNavigate }) => {
  return (
    <footer className="border-t border-gray-200 mt-20 pt-10 px-4 sm:px-[5vw] md:px-[7vw] lg:px-[9vw]">
      <div className="flex flex-col sm:grid grid-cols-[3fr_1fr_1fr] gap-14 my-10 text-sm">

        <div>
          <div className="text-2xl font-bold tracking-wider mb-5">
            FORMALFIT<span className="text-pink-500">.</span>
          </div>
          <p className="w-full md:w-2/3 text-gray-600">
            We believe in providing the best quality products to our customers. Our mission is to make sure that our customers are satisfied with their purchases and have a great shopping experience.
          </p>
        </div>

        <div>
          <p className="text-xl font-medium mb-5">COMPANY</p>
          <ul className="flex flex-col gap-2 text-gray-600">
            <li>
              <button
                onClick={() => onNavigate("home")}
                className="hover:text-pink-500"
              >
                Home
              </button>
            </li>

            <li>
              <button
                onClick={() => onNavigate("collection")}
                className="hover:text-pink-500"
              >
                Collection
              </button>
            </li>

            <li>
              <button
                onClick={() => onNavigate("about")}
                className="hover:text-pink-500"
              >
                About Us
              </button>
            </li>

            <li>
              <button
                onClick={() => onNavigate("contact")}
                className="hover:text-pink-500"
              >
                Contact Us
              </button>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xl font-medium mb-5">GET IN TOUCH</p>
          <ul className="flex flex-col gap-1 text-gray-600">
            <li>+880 17333 12345</li>
            <li>contact@formalfit.com</li>
          </ul>
        </div>
      </div>

      <hr />

      <p className="py-5 text-sm text-center text-gray-500">
        Copyright 2026 @ formalfit.com - All Right Reserved.
      </p>
    </footer>
  );
};

export default Footer;