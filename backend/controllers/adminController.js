
const User = require("../models/user");
const Role = require("../models/Role");
const Permission = require("../models/Permission");
const Order = require("../models/Order");

const getDashboard = async (req, res) => {
    try {
        // Bangladesh current date
        const dateParts = new Intl.DateTimeFormat("en-US", {
            timeZone: "Asia/Dhaka",
            year: "numeric",
            month: "2-digit"
        }).formatToParts(new Date());

        const currentYear = Number(
            dateParts.find(part => part.type === "year").value
        );

        const currentMonth = Number(
            dateParts.find(part => part.type === "month").value
        );

        const currentMonthKey =
            `${currentYear}-${String(currentMonth).padStart(2, "0")}`;

        // Start of the last 12 months in Bangladesh timezone
        const startDate = new Date(
            Date.UTC(currentYear, currentMonth - 12, 1) - 6 * 60 * 60 * 1000
        );

        const [
            totalUsers,
            totalRoles,
            totalPermissions,
            salesSummary,
            monthlyData,
            yearlyData,
            paidOrderDetails
        ] = await Promise.all([
            User.countDocuments(),
            Role.countDocuments(),
            Permission.countDocuments(),

            // All-time sales
            Order.aggregate([
                {
                    $match: {
                        paymentStatus: "Paid"
                    }
                },
                {
                    $group: {
                        _id: null,
                        totalSales: {
                            $sum: "$totalAmount"
                        },
                        totalOrders: {
                            $sum: 1
                        }
                    }
                }
            ]),

            // Monthly sales
            Order.aggregate([
                {
                    $match: {
                        paymentStatus: "Paid"
                    }
                },
                {
                    $group: {
                        _id: {
                            $dateToString: {
                                format: "%Y-%m",
                                date: "$createdAt",
                                timezone: "Asia/Dhaka"
                            }
                        },
                        sales: {
                            $sum: "$totalAmount"
                        },
                        orders: {
                            $sum: 1
                        }
                    }
                },
                {
                    $sort: {
                        _id: 1
                    }
                }
            ]),

            // Yearly sales with monthly breakdown
            Order.aggregate([
                {
                    $match: {
                        paymentStatus: "Paid"
                    }
                },
                {
                    $group: {
                        _id: {
                            year: {
                                $dateToString: {
                                    format: "%Y",
                                    date: "$createdAt",
                                    timezone: "Asia/Dhaka"
                                }
                            },
                            month: {
                                $dateToString: {
                                    format: "%m",
                                    date: "$createdAt",
                                    timezone: "Asia/Dhaka"
                                }
                            }
                        },
                        sales: {
                            $sum: "$totalAmount"
                        },
                        orders: {
                            $sum: 1
                        }
                    }
                },
                {
                    $sort: {
                        "_id.year": 1,
                        "_id.month": 1
                    }
                }
            ]),

            // Detailed paid orders from the last 12 months
            Order.find({
                paymentStatus: "Paid",
                createdAt: {
                    $gte: startDate
                }
            })
                .select(
                    "user items delivery totalAmount currency paymentMethod paymentStatus orderStatus createdAt"
                )
                .populate("user", "name email")
                .sort({
                    createdAt: -1
                })
        ]);

        // Map monthly sales
        const monthlyMap = new Map(
            monthlyData.map(item => [item._id, item])
        );

        // Group detailed orders by month
        const monthlyOrderMap = new Map();

        for (const order of paidOrderDetails) {
            const parts = new Intl.DateTimeFormat("en-US", {
                timeZone: "Asia/Dhaka",
                year: "numeric",
                month: "2-digit"
            }).formatToParts(order.createdAt);

            const year = parts.find(
                part => part.type === "year"
            ).value;

            const month = parts.find(
                part => part.type === "month"
            ).value;

            const monthKey = `${year}-${month}`;

            if (!monthlyOrderMap.has(monthKey)) {
                monthlyOrderMap.set(monthKey, []);
            }

            monthlyOrderMap.get(monthKey).push({
                _id: order._id,
                createdAt: order.createdAt,

                customerName:
                    order.user?.name ||
                    order.delivery?.fullName ||
                    "Unknown Customer",

                customerEmail:
                    order.user?.email ||
                    order.delivery?.email ||
                    "",

                items: (order.items || []).map(item => ({
                    name: item.name || "Product",
                    image: item.image || "",
                    price: item.price || 0,
                    currency: item.currency || order.currency || "USD",
                    quantity: item.quantity || 0,
                    size: item.size || null
                })),

                totalAmount: order.totalAmount || 0,
                currency: order.currency || "USD",
                paymentMethod: order.paymentMethod || "N/A",
                paymentStatus: order.paymentStatus,
                orderStatus: order.orderStatus || "Pending"
            });
        }

        // Last 12 months chart
        const last12Months = [];

        for (let i = 11; i >= 0; i--) {
            const date = new Date(
                Date.UTC(currentYear, currentMonth - 1 - i, 1)
            );

            const key = date.toISOString().slice(0, 7);

            last12Months.push({
                month: date.toLocaleString("en-US", {
                    month: "long",
                    timeZone: "UTC"
                }),

                monthKey: key,
                year: date.getUTCFullYear(),

                sales: monthlyMap.get(key)?.sales || 0,
                orders: monthlyMap.get(key)?.orders || 0,

                orderDetails: monthlyOrderMap.get(key) || []
            });
        }

        // Current month sales
        const currentMonthData = monthlyMap.get(currentMonthKey);

        // Create yearly sales map
        const yearlyMap = new Map();

        for (const item of yearlyData) {
            const year = item._id.year;
            const monthNumber = Number(item._id.month);

            if (!yearlyMap.has(year)) {
                yearlyMap.set(year, {
                    year,
                    sales: 0,
                    orders: 0,
                    months: []
                });
            }

            const yearData = yearlyMap.get(year);

            yearData.sales += item.sales;
            yearData.orders += item.orders;

            yearData.months.push({
                month: new Date(
                    Date.UTC(Number(year), monthNumber - 1, 1)
                ).toLocaleString("en-US", {
                    month: "long",
                    timeZone: "UTC"
                }),
                monthNumber,
                sales: item.sales,
                orders: item.orders
            });
        }

        // Prepare yearly chart with all 12 months
        const yearlyChartData = Array.from(yearlyMap.values()).map(
            yearData => {
                const monthlySalesMap = new Map(
                    yearData.months.map(item => [
                        item.monthNumber,
                        item
                    ])
                );

                const months = [];

                for (let monthNumber = 1; monthNumber <= 12; monthNumber++) {
                    const existingMonth = monthlySalesMap.get(monthNumber);

                    const monthName = new Date(
                        Date.UTC(
                            Number(yearData.year),
                            monthNumber - 1,
                            1
                        )
                    ).toLocaleString("en-US", {
                        month: "long",
                        timeZone: "UTC"
                    });

                    months.push({
                        month: monthName,
                        monthNumber,
                        sales: existingMonth?.sales || 0,
                        orders: existingMonth?.orders || 0
                    });
                }

                return {
                    year: yearData.year,
                    sales: yearData.sales,
                    orders: yearData.orders,
                    months
                };
            }
        );

        // Current year sales
        const currentYearData = yearlyChartData.find(
            item => item.year === String(currentYear)
        );

        const salesAnalytics = {
            currency: "USD",

            totalSales: salesSummary[0]?.totalSales || 0,
            totalOrders: salesSummary[0]?.totalOrders || 0,

            monthlySales: currentMonthData?.sales || 0,
            monthlyOrders: currentMonthData?.orders || 0,

            yearlySales: currentYearData?.sales || 0,
            yearlyOrders: currentYearData?.orders || 0,

            monthlyChart: last12Months,

            yearlyChart: yearlyChartData
        };

        return res.json({
            totalUsers,
            totalRoles,
            totalPermissions,
            salesAnalytics
        });

    } catch (error) {
        console.error("Dashboard error:", error);

        return res.status(500).json({
            message: "Server error"
        });
    }
};

const getUsers = async (req, res) => {
    try {
        const users = await User.find()
            .select("-password")
            .populate("roles", "name")
            .sort({ createdAt: -1 });

        res.json(users);
    } catch (error) {
        console.error("Get users error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

const getRoles = async (req, res) => {
    try {
        const roles = await Role.find()
            .populate("permissions", "name description")
            .sort({ name: 1 });

        res.json(roles);
    } catch (error) {
        console.error("Get roles error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

const getPermissions = async (req, res) => {
    try {
        const permissions = await Permission.find().sort({ name: 1 });
        res.json(permissions);
    } catch (error) {
        console.error("Get permissions error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

const assignUserRole = async (req, res) => {
    try {
        const { roleId } = req.body;

        if (!roleId) {
            return res.status(400).json({
                message: "Please select a role"
            });
        }

        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const role = await Role.findById(roleId);

        if (!role) {
            return res.status(404).json({
                message: "Role not found"
            });
        }

        user.roles = [role._id];
        await user.save();

        const updatedUser = await User.findById(user._id)
            .select("-password")
            .populate("roles", "name");

        res.json({
            message: "User role updated successfully",
            user: updatedUser
        });
    } catch (error) {
        console.error("Assign role error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

const updateUser = async (req, res) => {
    try {
        const { name, email } = req.body;

        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                message: "Name is required"
            });
        }

        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({
                message: "Email is required"
            });
        }

        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        // Check whether another user already uses this email.
        const existingUser = await User.findOne({
            email: {
                $regex: `^${normalizedEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                $options: "i"
            },
            _id: { $ne: req.params.id }
        });

        if (existingUser) {
            return res.status(409).json({
                message: "This email is already registered"
            });
        }

        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        user.name = normalizedName;
        user.email = normalizedEmail;

        await user.save();

        const updatedUser = await User.findById(user._id)
            .select("-password")
            .populate("roles", "name");

        res.json({
            message: "User information updated successfully",
            user: updatedUser
        });

    } catch (error) {
        console.error("Update user error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "This email is already registered"
            });
        }

        res.status(500).json({
            message: "Server error"
        });
    }
};

const deleteUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        // Prevent deleting the currently logged-in admin.
        if (String(user._id) === String(req.user._id)) {
            return res.status(400).json({
                message: "You cannot delete your own account"
            });
        }

        const targetRoles = await Role.find({
            _id: { $in: user.roles }
        }).select("name");

        const isAdmin = targetRoles.some(
            (role) => role.name.toLowerCase() === "admin"
        );

        // Prevent deleting the last admin account.
        if (isAdmin) {
            const adminRole = await Role.findOne({ name: "admin" });

            if (adminRole) {
                const adminCount = await User.countDocuments({
                    roles: adminRole._id
                });

                if (adminCount <= 1) {
                    return res.status(400).json({
                        message: "Cannot delete the last admin"
                    });
                }
            }
        }

        await user.deleteOne();

        res.json({
            message: "User deleted successfully",
            userId: user._id
        });
    } catch (error) {
        console.error("Delete user error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

const createRole = async (req, res) => {
    try {
        const {
            name,
            description = "",
            permissions = []
        } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({
                message: "Role name is required"
            });
        }

        if (!Array.isArray(permissions)) {
            return res.status(400).json({
                message: "Permissions must be an array"
            });
        }

        const normalizedName = name.trim().toLowerCase();
        const exists = await Role.findOne({ name: normalizedName });

        if (exists) {
            return res.status(409).json({
                message: "Role already exists"
            });
        }

        const uniquePermissions = [...new Set(permissions)];

        const validPermissions = await Permission.find({
            _id: { $in: uniquePermissions }
        }).select("_id");

        if (validPermissions.length !== uniquePermissions.length) {
            return res.status(400).json({
                message: "One or more permissions are invalid"
            });
        }

        const role = await Role.create({
            name: normalizedName,
            description: description.trim(),
            permissions: uniquePermissions
        });

        const savedRole = await Role.findById(role._id)
            .populate("permissions", "name description");

        res.status(201).json({
            message: "Role created successfully",
            role: savedRole
        });
    } catch (error) {
        console.error("Create role error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Role already exists"
            });
        }

        res.status(500).json({ message: "Server error" });
    }
};

const updateRole = async (req, res) => {
    try {
        const { name, description, permissions } = req.body;
        const role = await Role.findById(req.params.id);

        if (!role) {
            return res.status(404).json({
                message: "Role not found"
            });
        }

        if (name !== undefined) {
            if (typeof name !== "string" || !name.trim()) {
                return res.status(400).json({
                    message: "Role name is required"
                });
            }

            const normalizedName = name.trim().toLowerCase();

            const exists = await Role.findOne({
                name: normalizedName,
                _id: { $ne: role._id }
            });

            if (exists) {
                return res.status(409).json({
                    message: "Role name already exists"
                });
            }

            role.name = normalizedName;
        }

        if (description !== undefined) {
            role.description = description.trim();
        }

        if (permissions !== undefined) {
            if (!Array.isArray(permissions)) {
                return res.status(400).json({
                    message: "Permissions must be an array"
                });
            }

            const uniquePermissions = [...new Set(permissions)];

            const validPermissions = await Permission.find({
                _id: { $in: uniquePermissions }
            }).select("_id");

            if (validPermissions.length !== uniquePermissions.length) {
                return res.status(400).json({
                    message: "One or more permissions are invalid"
                });
            }

            role.permissions = uniquePermissions;
        }

        await role.save();

        const updatedRole = await Role.findById(role._id)
            .populate("permissions", "name description");

        res.json({
            message: "Role updated successfully",
            role: updatedRole
        });
    } catch (error) {
        console.error("Update role error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Role name already exists"
            });
        }

        res.status(500).json({ message: "Server error" });
    }
};

const deleteRole = async (req, res) => {
    try {
        const role = await Role.findById(req.params.id);

        if (!role) {
            return res.status(404).json({
                message: "Role not found"
            });
        }

        if (["admin", "user"].includes(role.name.toLowerCase())) {
            return res.status(400).json({
                message: "Cannot delete the default admin or user role"
            });
        }

        await User.updateMany(
            { roles: role._id },
            { $pull: { roles: role._id } }
        );

        await role.deleteOne();

        res.json({
            message: "Role deleted successfully and removed from assigned users"
        });
    } catch (error) {
        console.error("Delete role error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

const createPermission = async (req, res) => {
    try {
        const { name, description = "" } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({
                message: "Permission name is required"
            });
        }

        const normalizedName = name.trim().toLowerCase();

        const exists = await Permission.findOne({
            name: normalizedName
        });

        if (exists) {
            return res.status(409).json({
                message: "Permission already exists"
            });
        }

        // Create new permission
        const permission = await Permission.create({
            name: normalizedName,
            description: description.trim()
        });

        // Automatically assign the new permission to Admin
        const adminRole = await Role.findOneAndUpdate(
            { name: "admin" },
            {
                $addToSet: {
                    permissions: permission._id
                }
            },
            { new: true }
        );

        res.status(201).json({
            message: adminRole
                ? "Permission created and automatically assigned to Admin"
                : "Permission created, but Admin role was not found",
            permission,
            assignedToAdmin: Boolean(adminRole)
        });

    } catch (error) {
        console.error("Create permission error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Permission already exists"
            });
        }

        res.status(500).json({
            message: "Server error"
        });
    }
};

const updatePermission = async (req, res) => {
    try {
        const { name, description } = req.body;
        const permission = await Permission.findById(req.params.id);

        if (!permission) {
            return res.status(404).json({
                message: "Permission not found"
            });
        }

        if (name !== undefined) {
            if (typeof name !== "string" || !name.trim()) {
                return res.status(400).json({
                    message: "Permission name is required"
                });
            }

            const normalizedName = name.trim().toLowerCase();

            const exists = await Permission.findOne({
                name: normalizedName,
                _id: { $ne: permission._id }
            });

            if (exists) {
                return res.status(409).json({
                    message: "Permission name already exists"
                });
            }

            permission.name = normalizedName;
        }

        if (description !== undefined) {
            permission.description = description.trim();
        }

        await permission.save();

        res.json({
            message: "Permission updated successfully",
            permission
        });
    } catch (error) {
        console.error("Update permission error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Permission already exists"
            });
        }

        res.status(500).json({ message: "Server error" });
    }
};

const deletePermission = async (req, res) => {
    try {
        const permission = await Permission.findById(req.params.id);

        if (!permission) {
            return res.status(404).json({
                message: "Permission not found"
            });
        }

        await Role.updateMany(
            { permissions: permission._id },
            { $pull: { permissions: permission._id } }
        );

        await permission.deleteOne();

        res.json({
            message: "Permission deleted successfully and removed from assigned roles"
        });
    } catch (error) {
        console.error("Delete permission error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

module.exports = {
    getDashboard,
    getUsers,
    getRoles,
    getPermissions,
    assignUserRole,
    updateUser,
    deleteUser,
    createRole,
    updateRole,
    deleteRole,
    createPermission,
    updatePermission,
    deletePermission
};
