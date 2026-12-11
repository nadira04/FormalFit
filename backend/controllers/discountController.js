
const Discount = require("../models/Discount");

const validateDiscountData = (data) => {
    const {
        name,
        scope,
        category,
        discountPercentage,
        startDate,
        endDate
    } = data;

    if (!name || !name.trim()) {
        return "Discount name is required";
    }

    if (!["all", "category"].includes(scope)) {
        return "Invalid discount scope";
    }

    if (scope === "category" && (!category || !category.trim())) {
        return "Category is required";
    }

    const percentage = Number(discountPercentage);

    if (!Number.isFinite(percentage) || percentage < 1 || percentage > 90) {
        return "Discount percentage must be between 1 and 90";
    }

    if (!startDate || !endDate) {
        return "Start date and end date are required";
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return "Invalid date";
    }

    if (end <= start) {
        return "End date must be after start date";
    }

    return null;
};

// Create discount
const createDiscount = async (req, res) => {
    try {
        const error = validateDiscountData(req.body);

        if (error) {
            return res.status(400).json({ message: error });
        }

        const {
            name,
            scope,
            category,
            discountPercentage,
            startDate,
            endDate
        } = req.body;

        const discount = await Discount.create({
            name: name.trim(),
            scope,
            category: scope === "category" ? category.trim() : null,
            discountPercentage: Number(discountPercentage),
            startDate,
            endDate,
            createdBy: req.user.id
        });

        res.status(201).json({
            message: "Discount created successfully",
            discount
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to create discount",
            error: error.message
        });
    }
};

// Get all discounts
const getDiscounts = async (req, res) => {
    try {
        const discounts = await Discount.find()
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json(discounts);
    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch discounts",
            error: error.message
        });
    }
};

// Update discount
const updateDiscount = async (req, res) => {
    try {
        const error = validateDiscountData(req.body);

        if (error) {
            return res.status(400).json({ message: error });
        }

        const {
            name,
            scope,
            category,
            discountPercentage,
            startDate,
            endDate
        } = req.body;

        const discount = await Discount.findByIdAndUpdate(
            req.params.id,
            {
                name: name.trim(),
                scope,
                category: scope === "category" ? category.trim() : null,
                discountPercentage: Number(discountPercentage),
                startDate,
                endDate
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!discount) {
            return res.status(404).json({
                message: "Discount not found"
            });
        }

        res.status(200).json({
            message: "Discount updated successfully",
            discount
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update discount",
            error: error.message
        });
    }
};

// Delete discount
const deleteDiscount = async (req, res) => {
    try {
        const discount = await Discount.findByIdAndDelete(req.params.id);

        if (!discount) {
            return res.status(404).json({
                message: "Discount not found"
            });
        }

        res.status(200).json({
            message: "Discount deleted successfully"
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to delete discount",
            error: error.message
        });
    }
};

// Activate / Deactivate discount
const toggleDiscountStatus = async (req, res) => {
    try {
        const discount = await Discount.findById(req.params.id);

        if (!discount) {
            return res.status(404).json({
                message: "Discount not found"
            });
        }

        discount.isActive = !discount.isActive;
        await discount.save();

        res.status(200).json({
            message: `Discount ${discount.isActive ? "activated" : "deactivated"} successfully`,
            discount
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update discount status",
            error: error.message
        });
    }
};

module.exports = {
    createDiscount,
    getDiscounts,
    updateDiscount,
    deleteDiscount,
    toggleDiscountStatus
};
