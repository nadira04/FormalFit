
const Product = require("../models/Product");

const CLOTHING_SIZES = ["S", "M", "L", "XL", "XXL"];
const SHOE_SIZES = ["39", "40", "41", "42", "43"];
const getAllowedSizes = (category) => {
    const normalizedCategory = category.trim().toLowerCase();

    if (normalizedCategory === "shoes") {
        return SHOE_SIZES;
    }

    if (normalizedCategory === "clothing" || normalizedCategory === "women's clothing") {
        return CLOTHING_SIZES;
    }

    return [];
};
const prepareSizes = (sizes, category) => {
    const allowedSizes = getAllowedSizes(category);

    if (allowedSizes.length === 0) {
        throw new Error("This category does not support sizes");
    }

    if (!Array.isArray(sizes) || sizes.length !== allowedSizes.length) {
        throw new Error("Please provide stock for all available sizes");
    }

    const sizeMap = new Map();

    for (const item of sizes) {
        if (!item || !allowedSizes.includes(String(item.size))) {
            throw new Error("Invalid product size");
        }

        if (sizeMap.has(String(item.size))) {
            throw new Error("Duplicate product size");
        }

        const stock = Number(item.stockQuantity);

        if (!Number.isInteger(stock) || stock < 0) {
            throw new Error("Each size stock must be a non-negative whole number");
        }

        sizeMap.set(String(item.size), stock);
    }

    return allowedSizes.map((size) => ({
        size,
        stockQuantity: sizeMap.get(size)
    }));
};

// Get all products
const getProducts = async (req, res) => {
    try {
        const products = await Product.find().sort({ createdAt: -1 });
        res.json(products);
    } catch (error) {
        console.error("Get products error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Create product
const createProduct = async (req, res) => {
    try {
        const {
            name,
            description,
            price,
            currency,
            category,
            image,
            stockQuantity,
            hasSizes,
            sizes
        } = req.body;

        if (
            !name?.trim() ||
            !description?.trim() ||
            price === undefined ||
            price === "" ||
            !category?.trim() ||
            !image?.trim()
        ) {
            return res.status(400).json({
                message: "Please provide all required product fields"
            });
        }

        const numericPrice = Number(price);
        const selectedCurrency = currency || "USD";
        const useSizes = hasSizes === true;

        if (!Number.isFinite(numericPrice) || numericPrice < 0) {
            return res.status(400).json({
                message: "Price must be a valid non-negative number"
            });
        }

        if (!["USD", "EUR", "GBP", "BDT"].includes(selectedCurrency)) {
            return res.status(400).json({
                message: "Currency must be USD, EUR, GBP, or BDT"
            });
        }

        let productSizes = [];
        let numericStock = 0;

        if (useSizes) {
            productSizes = prepareSizes(sizes, category.trim());

            numericStock = productSizes.reduce(
                (total, item) => total + item.stockQuantity,
                0
            );
        } else {
            if (stockQuantity === undefined || stockQuantity === "") {
                return res.status(400).json({
                    message: "Please provide stock quantity"
                });
            }

            numericStock = Number(stockQuantity);

            if (!Number.isInteger(numericStock) || numericStock < 0) {
                return res.status(400).json({
                    message: "Stock quantity must be a non-negative whole number"
                });
            }
        }

        const product = await Product.create({
            name: name.trim(),
            description: description.trim(),
            price: numericPrice,
            currency: selectedCurrency,
            category: category.trim(),
            image: image.trim(),
            hasSizes: useSizes,
            sizes: productSizes,
            stockQuantity: numericStock,
            soldQuantity: 0,
            createdBy: req.user._id
        });

        res.status(201).json({
            message: "Product created successfully",
            product
        });
    } catch (error) {
        console.error("Create product error:", error);

        res.status(400).json({
            message: error.message || "Failed to create product"
        });
    }
};

// Update product
const updateProduct = async (req, res) => {
    try {
        const {
            name,
            description,
            price,
            currency,
            category,
            image,
            stockQuantity,
            hasSizes,
            sizes
        } = req.body;

        if (
            !name?.trim() ||
            !description?.trim() ||
            price === undefined ||
            price === "" ||
            !category?.trim() ||
            !image?.trim()
        ) {
            return res.status(400).json({
                message: "Please provide all required product fields"
            });
        }

        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        const numericPrice = Number(price);
        const selectedCurrency = currency || "USD";

        if (!Number.isFinite(numericPrice) || numericPrice < 0) {
            return res.status(400).json({
                message: "Invalid price"
            });
        }

        if (!["USD", "EUR", "GBP", "BDT"].includes(selectedCurrency)) {
            return res.status(400).json({
                message: "Invalid currency"
            });
        }

        // Keep the existing mode if an older frontend does not send hasSizes
        const useSizes =
            hasSizes === undefined
                ? Boolean(product.hasSizes)
                : hasSizes === true;

        // Do not switch stock modes after sales have occurred
        if (useSizes !== Boolean(product.hasSizes)) {
            const previousSizeSales = (product.sizes || []).reduce(
                (total, item) => total + (item.soldQuantity || 0),
                0
            );

            if (
                (product.soldQuantity || 0) > 0 ||
                previousSizeSales > 0
            ) {
                return res.status(400).json({
                    message: "You cannot change the size setting after this product has sales."
                });
            }
        }

        if (useSizes) {
            const preparedSizes = prepareSizes(sizes, category.trim());

            const previousSizes = new Map(
                (product.sizes || []).map((item) => [
                    item.size,
                    item.soldQuantity || 0
                ])
            );

            product.sizes = preparedSizes.map((item) => ({
                size: item.size,
                stockQuantity: item.stockQuantity,
                soldQuantity: previousSizes.get(item.size) || 0
            }));

            product.stockQuantity = product.sizes.reduce(
                (total, item) => total + item.stockQuantity,
                0
            );

            product.soldQuantity = product.sizes.reduce(
                (total, item) => total + item.soldQuantity,
                0
            );
        } else {
            if (stockQuantity === undefined || stockQuantity === "") {
                return res.status(400).json({
                    message: "Please provide stock quantity"
                });
            }

            const numericStock = Number(stockQuantity);

            if (!Number.isInteger(numericStock) || numericStock < 0) {
                return res.status(400).json({
                    message: "Invalid stock quantity"
                });
            }

            product.stockQuantity = numericStock;
            product.sizes = [];
        }

        product.name = name.trim();
        product.description = description.trim();
        product.price = numericPrice;
        product.currency = selectedCurrency;
        product.category = category.trim();
        product.image = image.trim();
        product.hasSizes = useSizes;

        await product.save();

        res.json({
            message: "Product updated successfully",
            product
        });
    } catch (error) {
        console.error("Update product error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        res.status(400).json({
            message: error.message || "Failed to update product"
        });
    }
};

// Delete product
const deleteProduct = async (req, res) => {
    try {
        const product = await Product.findByIdAndDelete(req.params.id);

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        res.json({
            message: "Product deleted successfully"
        });
    } catch (error) {
        console.error("Delete product error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        res.status(500).json({
            message: "Server error"
        });
    }
};

module.exports = {
    getProducts,
    createProduct,
    updateProduct,
    deleteProduct
};
