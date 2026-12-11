import React, { useCallback, useEffect, useState } from "react";
import OrderManagement from "./OrderManagement";

const API_URL = (
    import.meta.env.VITE_API_URL || "https://formalfit.onrender.com"
).replace(/\/$/, "");
const getAvailableSizes = (category) => {
    const normalizedCategory = category?.trim().toLowerCase();

    const clothingCategories = [
        "clothing",
        "shirts",
        "trousers",
        "suits",
        "women's clothing"
    ];

    if (normalizedCategory === "shoes") {
        return ["39", "40", "41", "42", "43"];
    }

    if (clothingCategories.includes(normalizedCategory)) {
        return ["S", "M", "L", "XL", "XXL"];
    }

    return [];
};

const emptyProductForm = {
    name: "",
    description: "",
    price: "",
    currency: "USD",
    category: "",
    image: "",
    stockQuantity: "",
    hasSizes: false,
    sizes: [
        { size: "S", stockQuantity: "0" },
        { size: "M", stockQuantity: "0" },
        { size: "L", stockQuantity: "0" },
        { size: "XL", stockQuantity: "0" },
        { size: "XXL", stockQuantity: "0" }
    ]
};


const emptyRoleForm = {
    id: "",
    name: "",
    description: "",
    permissions: []
};

const emptyPermissionForm = {
    id: "",
    name: "",
    description: ""
};

const Dashboard = ({ user, onBack }) => {
    const [tab, setTab] = useState("overview");

    const [stats, setStats] = useState({});
    const [users, setUsers] = useState([]);
    const [roles, setRoles] = useState([]);
    const [permissions, setPermissions] = useState([]);
    const [products, setProducts] = useState([]);
    const [discounts, setDiscounts] = useState([]);
    const [coupons, setCoupons] = useState([]);
    const [discountSaving, setDiscountSaving] = useState(false);
    const [couponSaving, setCouponSaving] = useState(false);

    const emptyDiscountForm = {
        id: "",
        name: "",
        scope: "all",
        category: "",
        discountPercentage: "",
        startDate: "",
        endDate: ""
    };

    const emptyCouponForm = {
        id: "",
        code: "",
        scope: "all",
        category: "",
        discountType: "percentage",
        discountValue: "",
        minimumOrderAmount: "0",
        maximumDiscount: "",
        startDate: "",
        endDate: "",
        usageLimit: ""
    };

    const [discountForm, setDiscountForm] = useState(emptyDiscountForm);
    const [couponForm, setCouponForm] = useState(emptyCouponForm);
    const [myOrders, setMyOrders] = useState([]);
    const [expandedMonths, setExpandedMonths] = useState({});
    const [expandedYears, setExpandedYears] = useState({});
    const [rewardStatus, setRewardStatus] = useState({
        isSubscriber: false,
        rewardPoints: 0,
        canRedeem: false
    });
    const [rewardLoading, setRewardLoading] = useState(false);
    const [myOrdersLoading, setMyOrdersLoading] = useState(false);
    const [contacts, setContacts] = useState([]);
    const [subscribers, setSubscribers] = useState([]);
    const [subscriberLoading, setSubscriberLoading] = useState(false);
    const [bulkEmailForm, setBulkEmailForm] = useState({
        subject: "",
        message: ""
    });

    const [bulkEmailSending, setBulkEmailSending] = useState(false);
    const [bulkEmailResult, setBulkEmailResult] = useState(null);
    const [contactStats, setContactStats] = useState({
        totalMessages: 0,
        unreadMessages: 0
    });
    const [contactLoading, setContactLoading] = useState(false);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [userSaving, setUserSaving] = useState(false);
    const [productSaving, setProductSaving] = useState(false);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [userRoleSelections, setUserRoleSelections] = useState({});
    const [editingUser, setEditingUser] = useState(null);

    const [editUserForm, setEditUserForm] = useState({
        name: "",
        email: ""
    });

    const [userEditSaving, setUserEditSaving] = useState(false);
    const [roleForm, setRoleForm] = useState(emptyRoleForm);
    const [permissionForm, setPermissionForm] = useState(emptyPermissionForm);
    const [productForm, setProductForm] = useState(emptyProductForm);
    const [editingProductId, setEditingProductId] = useState("");


    const token = localStorage.getItem("token");

    const rolesOfUser = (user?.roles || []).map((role) =>
        typeof role === "string"
            ? role.toLowerCase()
            : role?.name?.toLowerCase()
    );

    const isAdmin = rolesOfUser.includes("admin");
    const isModerator = rolesOfUser.includes("moderator");

    const roleName = isAdmin
        ? "Admin"
        : isModerator
            ? "Moderator"
            : "User";

    const apiRequest = useCallback(async (path, options = {}) => {
        const response = await fetch(`${API_URL}/api/admin${path}`, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
                ...(options.headers || {})
            }
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.message || "Request failed");
        }

        return data;
    }, [token]);
    const managementRequest = useCallback(async (path, options = {}) => {
        const response = await fetch(`${API_URL}/api${path}`, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
                ...(options.headers || {})
            }
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.message || "Request failed");
        }

        return data;
    }, [token]);

    const loadDiscounts = useCallback(async () => {
        const data = await managementRequest("/discounts");
        setDiscounts(Array.isArray(data) ? data : data.discounts || []);
    }, [managementRequest]);

    const loadCoupons = useCallback(async () => {
        const data = await managementRequest("/coupons");
        setCoupons(Array.isArray(data) ? data : data.coupons || []);
    }, [managementRequest]);
    const loadProducts = useCallback(async () => {
        const response = await fetch(`${API_URL}/api/products`);

        const data = await response.json().catch(() => []);

        if (!response.ok) {
            throw new Error(data.message || "Failed to load products");
        }

        setProducts(Array.isArray(data) ? data : data.products || []);
    }, []);

    const loadMyOrders = useCallback(async () => {
        setMyOrdersLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/orders/my`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json().catch(() => []);

            if (!response.ok) {
                throw new Error(data.message || "Failed to load your orders");
            }

            setMyOrders(Array.isArray(data) ? data : data.orders || []);
        } catch (error) {
            setError(error.message);
        } finally {
            setMyOrdersLoading(false);
        }
    }, [token]);
    const loadRewardStatus = useCallback(async () => {
        setRewardLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/orders/rewards/status`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to load reward points");
            }

            setRewardStatus(data);
        } catch (error) {
            console.error("Reward Status Error:", error);
        } finally {
            setRewardLoading(false);
        }
    }, [token]);
    const loadContacts = useCallback(async () => {
        setContactLoading(true);

        try {
            const data = await apiRequest("/contacts");

            setContacts(data.contacts || []);

            setContactStats({
                totalMessages: data.totalMessages || 0,
                unreadMessages: data.unreadMessages || 0
            });
        } finally {
            setContactLoading(false);
        }
    }, [apiRequest]);
    const loadSubscribers = useCallback(async () => {
        setSubscriberLoading(true);

        try {
            const data = await apiRequest("/subscribers");

            console.log("Dashboard Subscribers:", data);

            setSubscribers(data.subscribers || []);

        } catch (error) {
            console.error("Subscriber Loading Error:", error);
            setError(error.message);
        } finally {
            setSubscriberLoading(false);
        }
    }, [apiRequest]);
    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            if (isAdmin) {
                const [
                    dashboardData,
                    roleData,
                    permissionData,
                    userData
                ] = await Promise.all([
                    apiRequest("/dashboard"),
                    apiRequest("/roles"),
                    apiRequest("/permissions"),
                    apiRequest("/users")
                ]);

                setStats(dashboardData);
                setRoles(roleData);
                setPermissions(permissionData);
                setUsers(userData);

                const selections = {};

                userData.forEach((item) => {
                    const currentRole = item.roles?.[0];

                    selections[item._id] = currentRole?._id || "";
                });

                setUserRoleSelections(selections);

                try {
                    const contactData = await apiRequest("/contacts");

                    setContacts(contactData.contacts || []);

                    setContactStats({
                        totalMessages: contactData.totalMessages || 0,
                        unreadMessages: contactData.unreadMessages || 0
                    });
                } catch (contactError) {
                    console.error(
                        "Contact API Error:",
                        contactError.message
                    );

                    setContacts([]);
                    setContactStats({
                        totalMessages: 0,
                        unreadMessages: 0
                    });
                }
                try {
                    const subscriberData = await apiRequest("/subscribers");

                    console.log("Subscriber API Response:", subscriberData);

                    setSubscribers(subscriberData.subscribers || []);

                } catch (subscriberError) {
                    console.error("Subscriber API Error:", subscriberError);
                    setError(`Subscriber Error: ${subscriberError.message}`);
                } finally {
                    setSubscriberLoading(false);
                }
            }
            if (isModerator || isAdmin) {
                await loadProducts();
            }

            if (isAdmin) {
                await Promise.all([
                    loadDiscounts(),
                    loadCoupons()
                ]);
            }

        } catch (err) {
            setError(err.message);
            console.error("Dashboard API Error:", err);
        } finally {
            setLoading(false);
        }
    }, [
        apiRequest,
        isAdmin,
        isModerator,
        loadProducts,
        loadSubscribers,
        loadMyOrders,
        loadDiscounts,
        loadCoupons
    ]);

    useEffect(() => {
        loadData();
    }, [loadData]);
    useEffect(() => {
        if (!isAdmin && !isModerator) {
            loadMyOrders();
            loadRewardStatus();
        }
    }, [isAdmin, isModerator, loadMyOrders, loadRewardStatus]);
    const showNotice = (message) => {
        setNotice(message);
        setError("");
    };

    const resetRoleForm = () => {
        setRoleForm({ ...emptyRoleForm });
    };

    const resetPermissionForm = () => {
        setPermissionForm({ ...emptyPermissionForm });
    };

    const cancelProductEdit = () => {
        setEditingProductId("");
        setProductForm({ ...emptyProductForm });
    };

    const togglePermission = (id) => {
        setRoleForm((previous) => ({
            ...previous,
            permissions: previous.permissions.includes(id)
                ? previous.permissions.filter((item) => item !== id)
                : [...previous.permissions, id]
        }));
    };
    const sendBulkEmail = async (event) => {
        event.preventDefault();

        if (subscribers.length === 0) {
            setError("No newsletter subscribers available.");
            return;
        }

        if (!bulkEmailForm.subject.trim() || !bulkEmailForm.message.trim()) {
            setError("Please enter both subject and message.");
            return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to send this email to all ${subscribers.length} newsletter subscribers?`
        );

        if (!confirmed) return;

        setBulkEmailSending(true);
        setBulkEmailResult(null);
        setError("");
        setNotice("");

        try {
            const response = await fetch("/api/send-bulk-email", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    subject: bulkEmailForm.subject.trim(),
                    message: bulkEmailForm.message.trim()
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to send emails.");
            }

            setBulkEmailResult({
                sent: result.sent ?? result.sentCount ?? 0,
                failed: result.failed ?? result.failedCount ?? 0,
                total: result.total ?? subscribers.length
            });

            showNotice(
                result.message || "Bulk email sending completed."
            );

            setBulkEmailForm({
                subject: "",
                message: ""
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setBulkEmailSending(false);
        }
    };
    const saveRole = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        setNotice("");

        try {
            const editing = Boolean(roleForm.id);

            const result = await apiRequest(
                editing ? `/roles/${roleForm.id}` : "/roles",
                {
                    method: editing ? "PUT" : "POST",
                    body: JSON.stringify({
                        name: roleForm.name,
                        description: roleForm.description,
                        permissions: roleForm.permissions
                    })
                }
            );

            resetRoleForm();
            showNotice(result.message || "Role saved successfully");
            await loadData();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const editRole = (role) => {
        setRoleForm({
            id: role._id,
            name: role.name,
            description: role.description || "",
            permissions: (role.permissions || []).map(
                (permission) => permission._id
            )
        });

        setTab("roles");
        setError("");
        setNotice("");
    };

    const removeRole = async (role) => {
        if (!window.confirm(`Delete the "${role.name}" role?`)) return;

        setError("");
        setNotice("");

        try {
            const result = await apiRequest(`/roles/${role._id}`, {
                method: "DELETE"
            });

            showNotice(result.message || "Role deleted successfully");

            if (roleForm.id === role._id) {
                resetRoleForm();
            }

            await loadData();
        } catch (err) {
            setError(err.message);
        }
    };

    const savePermission = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        setNotice("");

        try {
            const editing = Boolean(permissionForm.id);

            const result = await apiRequest(
                editing
                    ? `/permissions/${permissionForm.id}`
                    : "/permissions",
                {
                    method: editing ? "PUT" : "POST",
                    body: JSON.stringify({
                        name: permissionForm.name,
                        description: permissionForm.description
                    })
                }
            );

            resetPermissionForm();
            showNotice(result.message || "Permission saved successfully");
            await loadData();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const editPermission = (permission) => {
        setPermissionForm({
            id: permission._id,
            name: permission.name,
            description: permission.description || ""
        });

        setTab("permissions");
        setError("");
        setNotice("");
    };

    const removePermission = async (permission) => {
        if (!window.confirm(`Delete "${permission.name}"?`)) return;

        setError("");
        setNotice("");

        try {
            const result = await apiRequest(
                `/permissions/${permission._id}`,
                { method: "DELETE" }
            );

            showNotice(result.message || "Permission deleted successfully");

            if (permissionForm.id === permission._id) {
                resetPermissionForm();
            }

            await loadData();
        } catch (err) {
            setError(err.message);
        }
    };

    const assignRoleToUser = async (userId) => {
        const roleId = userRoleSelections[userId];

        if (!roleId) {
            setError("Please select a role first.");
            return;
        }

        setUserSaving(true);
        setError("");
        setNotice("");

        try {
            const result = await apiRequest(`/users/${userId}/role`, {
                method: "PUT",
                body: JSON.stringify({ roleId })
            });

            showNotice(result.message || "User role updated successfully");
            await loadData();
        } catch (err) {
            setError(err.message);
        } finally {
            setUserSaving(false);
        }
    };
    const openEditUser = (listedUser) => {
        setEditingUser(listedUser);

        setEditUserForm({
            name: listedUser.name || "",
            email: listedUser.email || ""
        });

        setError("");
        setNotice("");
    };

    const updateUserInformation = async (event) => {
        event.preventDefault();

        if (!editingUser) return;

        if (!editUserForm.name.trim() || !editUserForm.email.trim()) {
            setError("Name and email are required.");
            return;
        }

        setUserEditSaving(true);
        setError("");
        setNotice("");

        try {
            const result = await apiRequest(`/users/${editingUser._id}`, {
                method: "PUT",
                body: JSON.stringify({
                    name: editUserForm.name.trim(),
                    email: editUserForm.email.trim().toLowerCase()
                })
            });

            const updatedUser = result.user;

            setUsers((previousUsers) =>
                previousUsers.map((item) =>
                    item._id === updatedUser._id
                        ? updatedUser
                        : item
                )
            );

            setEditingUser(null);

            setEditUserForm({
                name: "",
                email: ""
            });

            showNotice(
                result.message || "User information updated successfully."
            );

        } catch (err) {
            setError(err.message);
        } finally {
            setUserEditSaving(false);
        }
    };
    const deleteUserAccount = async (listedUser) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${listedUser.name}"?\n\nThis action cannot be undone.`
        );

        if (!confirmed) return;

        setUserSaving(true);
        setError("");
        setNotice("");

        try {
            const result = await apiRequest(`/users/${listedUser._id}`, {
                method: "DELETE"
            });

            showNotice(result.message || "User deleted successfully");
            await loadData();
        } catch (err) {
            setError(err.message);
        } finally {
            setUserSaving(false);
        }
    };
    const replyViaEmail = (contact) => {
        const to = encodeURIComponent(contact.email);
        const subject = encodeURIComponent(
            `Re: ${contact.subject || "Your Message"}`
        );

        const body = encodeURIComponent(
            `Hello ${contact.name},\n\nThank you for contacting FormalFit.\n\n`
        );

        const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${subject}&body=${body}`;

        window.open(gmailUrl, "_blank", "noopener,noreferrer");
    };
    const updateContact = async (contact) => {
        setError("");
        setNotice("");

        try {
            const newStatus =
                contact.status === "Unread" ? "Read" : "Unread";

            const result = await apiRequest(`/contacts/${contact._id}`, {
                method: "PUT",
                body: JSON.stringify({
                    status: newStatus
                })
            });

            showNotice(result.message || "Message status updated");
            await loadContacts();
        } catch (err) {
            setError(err.message);
        }
    };

    const removeContact = async (contact) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete the message from "${contact.name}"?`
        );

        if (!confirmed) return;

        setError("");
        setNotice("");

        try {
            const result = await apiRequest(`/contacts/${contact._id}`, {
                method: "DELETE"
            });

            showNotice(result.message || "Message deleted successfully");
            await loadContacts();
        } catch (err) {
            setError(err.message);
        }
    };

    const exportSubscribersCSV = () => {
        if (subscribers.length === 0) {
            setError("No subscribers available to export.");
            return;
        }

        const headers = ["Email", "Subscribed Date"];

        const rows = subscribers.map((subscriber) => [
            subscriber.email,
            subscriber.createdAt
                ? new Date(subscriber.createdAt).toLocaleString()
                : ""
        ]);

        const csvContent = [headers, ...rows]
            .map((row) =>
                row
                    .map((value) =>
                        `"${String(value ?? "").replace(/"/g, '""')}"`
                    )
                    .join(",")
            )
            .join("\n");

        const blob = new Blob(
            ["\uFEFF" + csvContent],
            { type: "text/csv;charset=utf-8;" }
        );

        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "formalfit-subscribers.csv";

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        window.URL.revokeObjectURL(url);
    };
    const resetDiscountForm = () => {
        setDiscountForm({ ...emptyDiscountForm });
    };

    const resetCouponForm = () => {
        setCouponForm({ ...emptyCouponForm });
    };

    const saveDiscount = async (event) => {
        event.preventDefault();
        setDiscountSaving(true);
        setError("");
        setNotice("");

        try {
            const editing = Boolean(discountForm.id);

            const payload = {
                name: discountForm.name.trim(),
                scope: discountForm.scope,
                category: discountForm.scope === "category"
                    ? discountForm.category.trim()
                    : null,
                discountPercentage: Number(discountForm.discountPercentage),
                startDate: discountForm.startDate,
                endDate: discountForm.endDate
            };

            const result = await managementRequest(
                editing ? `/discounts/${discountForm.id}` : "/discounts",
                {
                    method: editing ? "PUT" : "POST",
                    body: JSON.stringify(payload)
                }
            );

            resetDiscountForm();
            await loadDiscounts();

            showNotice(result.message || "Discount saved successfully.");
        } catch (err) {
            setError(err.message);
        } finally {
            setDiscountSaving(false);
        }
    };

    const editDiscount = (discount) => {
        setDiscountForm({
            id: discount._id,
            name: discount.name || "",
            scope: discount.scope || "all",
            category: discount.category || "",
            discountPercentage: String(discount.discountPercentage ?? ""),
            startDate: discount.startDate
                ? new Date(discount.startDate).toISOString().slice(0, 10)
                : "",
            endDate: discount.endDate
                ? new Date(discount.endDate).toISOString().slice(0, 10)
                : ""
        });

        setTab("discounts");
        setError("");
        setNotice("");
    };

    const removeDiscount = async (discount) => {
        if (!window.confirm(`Delete discount "${discount.name}"?`)) return;

        try {
            const result = await managementRequest(`/discounts/${discount._id}`, {
                method: "DELETE"
            });

            await loadDiscounts();
            showNotice(result.message || "Discount deleted successfully.");
        } catch (err) {
            setError(err.message);
        }
    };

    const toggleDiscount = async (discount) => {
        try {
            const result = await managementRequest(`/discounts/${discount._id}`, {
                method: "PUT",
                body: JSON.stringify({
                    isActive: !discount.isActive
                })
            });

            await loadDiscounts();
            showNotice(result.message || "Discount status updated.");
        } catch (err) {
            setError(err.message);
        }
    };

    const saveCoupon = async (event) => {
        event.preventDefault();
        setCouponSaving(true);
        setError("");
        setNotice("");

        try {
            const editing = Boolean(couponForm.id);

            const payload = {
                code: couponForm.code.trim().toUpperCase(),
                scope: couponForm.scope,
                category: couponForm.scope === "category"
                    ? couponForm.category.trim()
                    : null,
                discountType: couponForm.discountType,
                discountValue: Number(couponForm.discountValue),
                minimumOrderAmount: Number(couponForm.minimumOrderAmount || 0),
                maximumDiscount: couponForm.maximumDiscount === ""
                    ? null
                    : Number(couponForm.maximumDiscount),
                startDate: couponForm.startDate,
                endDate: couponForm.endDate,
                usageLimit: couponForm.usageLimit === ""
                    ? null
                    : Number(couponForm.usageLimit)
            };

            const result = await managementRequest(
                editing ? `/coupons/${couponForm.id}` : "/coupons",
                {
                    method: editing ? "PUT" : "POST",
                    body: JSON.stringify(payload)
                }
            );

            resetCouponForm();
            await loadCoupons();

            showNotice(result.message || "Coupon saved successfully.");
        } catch (err) {
            setError(err.message);
        } finally {
            setCouponSaving(false);
        }
    };

    const editCoupon = (coupon) => {
        setCouponForm({
            id: coupon._id,
            code: coupon.code || "",
            scope: coupon.scope || "all",
            category: coupon.category || "",
            discountType: coupon.discountType || "percentage",
            discountValue: String(coupon.discountValue ?? ""),
            minimumOrderAmount: String(coupon.minimumOrderAmount ?? 0),
            maximumDiscount: coupon.maximumDiscount == null
                ? ""
                : String(coupon.maximumDiscount),
            startDate: coupon.startDate
                ? new Date(coupon.startDate).toISOString().slice(0, 10)
                : "",
            endDate: coupon.endDate
                ? new Date(coupon.endDate).toISOString().slice(0, 10)
                : "",
            usageLimit: coupon.usageLimit == null
                ? ""
                : String(coupon.usageLimit)
        });

        setTab("coupons");
        setError("");
        setNotice("");
    };

    const removeCoupon = async (coupon) => {
        if (!window.confirm(`Delete coupon "${coupon.code}"?`)) return;

        try {
            const result = await managementRequest(`/coupons/${coupon._id}`, {
                method: "DELETE"
            });

            await loadCoupons();
            showNotice(result.message || "Coupon deleted successfully.");
        } catch (err) {
            setError(err.message);
        }
    };

    const toggleCoupon = async (coupon) => {
        try {
            const result = await managementRequest(`/coupons/${coupon._id}`, {
                method: "PUT",
                body: JSON.stringify({
                    isActive: !coupon.isActive
                })
            });

            await loadCoupons();
            showNotice(result.message || "Coupon status updated.");
        } catch (err) {
            setError(err.message);
        }
    };
    const saveProduct = async (event) => {
        event.preventDefault();
        setProductSaving(true);
        setError("");
        setNotice("");

        try {
            const editing = Boolean(editingProductId);

            const formattedSizes = productForm.sizes.map((item) => ({
                size: item.size,
                stockQuantity: Number(item.stockQuantity)
            }));

            const payload = {
                ...productForm,
                price: Number(productForm.price),
                hasSizes: productForm.hasSizes,
                stockQuantity: productForm.hasSizes
                    ? formattedSizes.reduce(
                        (total, item) => total + item.stockQuantity,
                        0
                    )
                    : Number(productForm.stockQuantity),
                sizes: productForm.hasSizes ? formattedSizes : []
            };

            const response = await fetch(
                editing
                    ? `${API_URL}/api/products/${editingProductId}`
                    : `${API_URL}/api/products`,
                {
                    method: editing ? "PUT" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(payload)
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(result.message || "Failed to save product");
            }

            cancelProductEdit();
            await loadProducts();

            showNotice(
                result.message ||
                (editing
                    ? "Product updated successfully"
                    : "Product added successfully")
            );
        } catch (err) {
            setError(err.message);
        } finally {
            setProductSaving(false);
        }
    };


    const editProduct = (product) => {
        setEditingProductId(product._id);

        setProductForm({
            name: product.name || "",
            description: product.description || "",
            price: String(product.price ?? ""),
            currency: product.currency || "USD",
            category: product.category || "",
            image: product.image || "",
            stockQuantity: String(product.stockQuantity ?? 0),
            hasSizes: Boolean(
                product.hasSizes || product.sizes?.length
            ),

            sizes: getAvailableSizes(product.category).map((size) => {
                const existingSize = (product.sizes || []).find(
                    (item) => item.size === size
                );

                return {
                    size,
                    stockQuantity: String(existingSize?.stockQuantity ?? 0)
                };
            })
        });

        setError("");
        setNotice("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };
    const removeProduct = async (product) => {
        const confirmed = window.confirm(
            `Delete "${product.name}"?\n\nThis action cannot be undone.`
        );

        if (!confirmed) return;

        setError("");
        setNotice("");

        try {
            const response = await fetch(
                `${API_URL}/api/products/${product._id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(result.message || "Failed to delete product");
            }

            setProducts((previous) =>
                previous.filter((item) => item._id !== product._id)
            );

            if (editingProductId === product._id) {
                cancelProductEdit();
            }

            showNotice(result.message || "Product deleted successfully");
        } catch (err) {
            setError(err.message);
        }
    };

    const inputClass =
        "mt-2 w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm text-black outline-none focus:border-black focus:ring-1 focus:ring-black";

    const buttonClass =
        "rounded-md bg-black px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40";

    const secondaryButtonClass =
        "rounded-md border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-black transition hover:bg-gray-100";

    const deleteButtonClass =
        "rounded-md border border-red-600 bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40";
    const sales = stats.salesAnalytics || {};
    const availableCategories = [
        ...new Set(
            products
                .map((product) => product.category?.trim())
                .filter(Boolean)
        )
    ].sort();
    const formatSales = (amount) => {
        return new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: sales.currency || "USD",
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(Number(amount) || 0);
    };
    const tabs = [
        ["overview", "Overview"],
        ["users", "Users"],
        ["roles", "Roles"],
        ["permissions", "Permissions"],
        ["contacts", "Contact Messages"],
        ["subscribers", "Subscribers"],
        ["products", "Products"],
        ["discounts", "Discounts"],
        ["coupons", "Coupons"],
        ["orders", "Orders"]
    ];



    const monthlyChart = sales.monthlyChart || [];
    const yearlyChart = sales.yearlyChart || [];

    const maxMonthlySales = Math.max(
        1,
        ...monthlyChart.map(item => Number(item.sales) || 0)
    );

    const maxYearlySales = Math.max(
        1,
        ...yearlyChart.map(item => Number(item.sales) || 0)
    );

    return (
        <div className="min-h-screen bg-white px-4 py-8 text-black sm:px-8">
            <div className="mx-auto max-w-7xl">
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-6">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                            FORMALFIT
                        </p>

                        <h1 className="mt-2 text-3xl font-bold tracking-tight">
                            {roleName} Dashboard
                        </h1>

                        <p className="mt-2 text-sm text-gray-500">
                            Welcome, {user?.name || "User"}
                        </p>
                    </div>

                    <button onClick={onBack} className={secondaryButtonClass}>
                        Back to Home
                    </button>
                </div>

                {error && (
                    <div className="mb-5 rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-700">
                        <strong>Error:</strong> {error}
                    </div>
                )}

                {notice && (
                    <div className="mb-5 rounded-md border border-gray-300 bg-gray-50 p-4 text-sm text-black">
                        {notice}
                    </div>
                )}

                {isAdmin && (
                    <div className="mb-8 flex flex-wrap gap-2 border-b border-gray-200 pb-3">
                        {tabs.map(([value, label]) => (
                            <button
                                key={value}
                                onClick={() => setTab(value)}
                                className={`rounded-md px-4 py-2.5 text-sm font-medium transition ${tab === value
                                    ? "bg-black text-white"
                                    : "bg-white text-gray-600 hover:bg-gray-100 hover:text-black"
                                    }`}
                            >
                                {label}
                                {value === "contacts" &&
                                    contactStats.unreadMessages > 0 && (
                                        <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs text-white">
                                            {contactStats.unreadMessages}
                                        </span>
                                    )}
                            </button>
                        ))}
                    </div>
                )}
                {isModerator && !isAdmin && (
                    <div className="mb-6 flex flex-wrap gap-2 border-b pb-4">
                        {[
                            ["products", "Products"],
                            ["orders", "Orders"]
                        ].map(([value, label]) => (
                            <button
                                key={value}
                                onClick={() => setTab(value)}
                                className={`rounded-lg px-5 py-2 text-sm font-medium transition ${tab === value
                                    ? "bg-black text-white"
                                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                                    }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                )}
                {loading ? (
                    <div className="rounded-lg border border-gray-200 p-8 text-center text-sm text-gray-500">
                        Loading dashboard...
                    </div>
                ) : isAdmin && tab !== "products" ? (
                    <>
                        {tab === "overview" && (
                            <section>
                                <h2 className="mb-5 text-xl font-semibold">
                                    Dashboard Overview
                                </h2>

                                {/* Sales Overview */}
                                <div className="mb-8">
                                    <h3 className="mb-4 text-lg font-semibold">Sales Overview</h3>

                                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                        {[
                                            ["Total Sales", formatSales(sales.totalSales)],
                                            ["Monthly Sales", formatSales(sales.monthlySales)],
                                            ["Yearly Sales", formatSales(sales.yearlySales)],
                                            ["Total Orders", sales.totalOrders ?? 0]
                                        ].map(([label, value]) => (
                                            <div key={label} className="rounded-lg border border-gray-200 bg-white p-6">
                                                <p className="text-sm text-gray-500">{label}</p>
                                                <p className="mt-3 text-2xl font-semibold">{value}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Existing Statistics */}
                                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                    {[
                                        ["Total Users", stats.totalUsers],
                                        ["Total Roles", stats.totalRoles],
                                        ["Total Permissions", stats.totalPermissions],
                                        ["Total Messages", contactStats.totalMessages],
                                        ["Unread Messages", contactStats.unreadMessages],
                                        ["Total Subscribers", subscribers.length]
                                    ].map(([label, value]) => (
                                        <div
                                            key={label}
                                            className="rounded-lg border border-gray-200 bg-white p-6"
                                        >
                                            <p className="text-sm text-gray-500">{label}</p>
                                            <p className="mt-3 text-3xl font-semibold">{value ?? 0}</p>
                                        </div>
                                    ))}
                                </div>



                                {/* Monthly Sales Report */}
                                <div className="mt-8 rounded-lg border border-gray-200 bg-white p-6">
                                    <div className="mb-5">
                                        <h3 className="text-lg font-semibold">
                                            Monthly Sales Report
                                        </h3>

                                        <p className="mt-1 text-sm text-gray-500">
                                            Monthly sales and detailed paid order history.
                                        </p>
                                    </div>

                                    <div className="space-y-4">
                                        {monthlyChart.map((item) => (
                                            <div
                                                key={item.monthKey}
                                                className="overflow-hidden rounded-lg border border-gray-200"
                                            >
                                                {/* Month Dropdown Header */}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setExpandedMonths((prev) => ({
                                                            ...prev,
                                                            [item.monthKey]: !prev[item.monthKey]
                                                        }))
                                                    }
                                                    className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left transition hover:bg-gray-50"
                                                >
                                                    <div>
                                                        <h4 className="font-semibold">
                                                            {item.month} {item.year}
                                                        </h4>

                                                        <p className="mt-1 text-xs text-gray-500">
                                                            {item.orders} Paid Orders
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center gap-4">
                                                        <p className="text-lg font-bold text-green-700">
                                                            {formatSales(item.sales)}
                                                        </p>

                                                        <svg
                                                            className={`h-5 w-5 text-gray-500 transition-transform duration-200 ${expandedMonths[item.monthKey]
                                                                ? "rotate-180"
                                                                : ""
                                                                }`}
                                                            fill="none"
                                                            stroke="currentColor"
                                                            viewBox="0 0 24 24"
                                                        >
                                                            <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                strokeWidth="2"
                                                                d="M19 9l-7 7-7-7"
                                                            />
                                                        </svg>
                                                    </div>
                                                </button>

                                                {/* Dropdown Content */}
                                                {expandedMonths[item.monthKey] && (
                                                    <div className="border-t border-gray-200 p-4">

                                                        {/* Sales Progress */}
                                                        <div className="mb-5">
                                                            <div className="mb-2 flex justify-between text-xs text-gray-500">
                                                                <span>Monthly Sales Progress</span>
                                                                <span>
                                                                    {formatSales(item.sales)}
                                                                </span>
                                                            </div>

                                                            <div className="h-3 overflow-hidden rounded-full bg-gray-100">
                                                                <div
                                                                    className="h-full rounded-full"
                                                                    style={{
                                                                        width: `${Math.min(
                                                                            (Number(item.sales) / maxMonthlySales) * 100,
                                                                            100
                                                                        )}%`,
                                                                        backgroundColor: "#2f7d3c"
                                                                    }}
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* Order Details */}
                                                        {item.orderDetails?.length > 0 ? (
                                                            <div className="space-y-3">
                                                                {item.orderDetails.map((order) => (
                                                                    <div
                                                                        key={order._id}
                                                                        className="rounded-md border border-gray-200 p-4"
                                                                    >
                                                                        {/* Order Header */}
                                                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                                                            <div>
                                                                                <p className="font-semibold">
                                                                                    Order #
                                                                                    {order._id.slice(-8).toUpperCase()}
                                                                                </p>

                                                                                <p className="mt-1 text-xs text-gray-500">
                                                                                    {new Date(
                                                                                        order.createdAt
                                                                                    ).toLocaleString("en-GB", {
                                                                                        timeZone: "Asia/Dhaka",
                                                                                        day: "2-digit",
                                                                                        month: "short",
                                                                                        year: "numeric",
                                                                                        hour: "2-digit",
                                                                                        minute: "2-digit",
                                                                                        hour12: true
                                                                                    })}
                                                                                </p>
                                                                            </div>

                                                                            <p className="font-semibold text-green-700">
                                                                                {formatSales(order.totalAmount)}
                                                                            </p>
                                                                        </div>

                                                                        {/* Customer Information */}
                                                                        <div className="mt-3 rounded-md bg-gray-50 p-3">
                                                                            <p className="text-sm font-medium">
                                                                                {order.customerName}
                                                                            </p>

                                                                            <p className="text-xs text-gray-500">
                                                                                {order.customerEmail}
                                                                            </p>
                                                                        </div>

                                                                        {/* Products */}
                                                                        <div className="mt-3 space-y-3">
                                                                            {(order.items || []).map(
                                                                                (product, index) => (
                                                                                    <div
                                                                                        key={index}
                                                                                        className="flex flex-wrap items-center gap-3 border-b border-gray-100 pb-3 last:border-0"
                                                                                    >
                                                                                        {product.image && (
                                                                                            <img
                                                                                                src={product.image}
                                                                                                alt={product.name}
                                                                                                className="h-14 w-14 rounded-md border object-cover"
                                                                                            />
                                                                                        )}

                                                                                        <div className="min-w-0 flex-1">
                                                                                            <p className="text-sm font-medium">
                                                                                                {product.name}
                                                                                            </p>

                                                                                            <p className="mt-1 text-xs text-gray-500">
                                                                                                Quantity: {product.quantity}
                                                                                                {product.size &&
                                                                                                    ` | Size: ${product.size}`}
                                                                                            </p>

                                                                                            <p className="text-xs text-gray-500">
                                                                                                Unit Price:{" "}
                                                                                                {formatSales(product.price)}
                                                                                            </p>
                                                                                        </div>

                                                                                        <p className="text-sm font-semibold">
                                                                                            {formatSales(
                                                                                                product.price * product.quantity
                                                                                            )}
                                                                                        </p>
                                                                                    </div>
                                                                                )
                                                                            )}
                                                                        </div>

                                                                        {/* Payment Information */}
                                                                        <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-gray-200 pt-3 text-xs">
                                                                            <div>
                                                                                <p className="text-gray-500">
                                                                                    Payment Method
                                                                                </p>
                                                                                <p className="mt-1 font-medium">
                                                                                    {order.paymentMethod}
                                                                                </p>
                                                                            </div>

                                                                            <div>
                                                                                <p className="text-gray-500">
                                                                                    Payment Status
                                                                                </p>
                                                                                <p className="mt-1 font-semibold text-green-700">
                                                                                    {order.paymentStatus}
                                                                                </p>
                                                                            </div>

                                                                            <div>
                                                                                <p className="text-gray-500">
                                                                                    Order Status
                                                                                </p>
                                                                                <p className="mt-1 font-medium">
                                                                                    {order.orderStatus}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <p className="rounded-md bg-gray-50 p-4 text-center text-sm text-gray-500">
                                                                No paid orders in this month.
                                                            </p>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>



                                {/* Yearly Sales Report */}
                                <div className="mt-8 rounded-lg border border-gray-200 bg-white p-6">
                                    <h3 className="mb-5 text-lg font-semibold">
                                        Yearly Sales Report
                                    </h3>

                                    {yearlyChart.length === 0 ? (
                                        <p className="rounded-md bg-gray-50 p-4 text-center text-sm text-gray-500">
                                            No yearly sales data available.
                                        </p>
                                    ) : (
                                        <div className="space-y-4">
                                            {yearlyChart.map((item) => {
                                                const isExpanded = Boolean(expandedYears[item.year]);

                                                const months = item.months || [];

                                                const maxMonthSales = Math.max(
                                                    1,
                                                    ...months.map((month) => Number(month.sales) || 0)
                                                );

                                                return (
                                                    <div
                                                        key={item.year}
                                                        className="overflow-hidden rounded-lg border border-gray-200"
                                                    >
                                                        {/* Year Dropdown Header */}
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setExpandedYears((previous) => ({
                                                                    ...previous,
                                                                    [item.year]: !previous[item.year]
                                                                }))
                                                            }
                                                            className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left transition hover:bg-gray-50"
                                                        >
                                                            <div className="flex items-center gap-3">
                                                                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-green-50 text-green-700 transition-transform duration-200">
                                                                    <svg
                                                                        className={`h-5 w-5 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""
                                                                            }`}
                                                                        fill="none"
                                                                        stroke="currentColor"
                                                                        viewBox="0 0 24 24"
                                                                    >
                                                                        <path
                                                                            strokeLinecap="round"
                                                                            strokeLinejoin="round"
                                                                            strokeWidth={2}
                                                                            d="m6 9 6 6 6-6"
                                                                        />
                                                                    </svg>
                                                                </span>

                                                                <div>
                                                                    <p className="font-semibold text-gray-900">
                                                                        {item.year}
                                                                    </p>

                                                                    <p className="mt-1 text-xs text-gray-500">
                                                                        {item.orders || 0} Orders
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            <div className="text-right">
                                                                <p className="font-semibold text-gray-900">
                                                                    {formatSales(item.sales)}
                                                                </p>

                                                                <p className="mt-1 text-xs text-gray-500">
                                                                    Total Sales
                                                                </p>
                                                            </div>
                                                        </button>

                                                        {/* Yearly Sales Progress */}
                                                        <div className="px-4 pb-4">
                                                            <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                                                                <div
                                                                    className="h-full rounded-full transition-all"
                                                                    style={{
                                                                        width: `${(Number(item.sales) / maxYearlySales) * 100}%`,
                                                                        backgroundColor: "#2f7d3c"
                                                                    }}
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* Monthly Breakdown */}
                                                        {isExpanded && (
                                                            <div className="border-t border-gray-200 bg-gray-50 p-4">
                                                                <h4 className="mb-4 text-sm font-semibold text-gray-700">
                                                                    Monthly Sales - {item.year}
                                                                </h4>


                                                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                                                    {months.length > 0 ? (
                                                                        months.map((month) => (
                                                                            <div
                                                                                key={month.monthNumber}
                                                                                className="rounded-lg border border-gray-200 bg-white p-4"
                                                                            >
                                                                                <div className="mb-2 flex items-center justify-between gap-2">
                                                                                    <span className="font-medium text-gray-700">
                                                                                        {month.month}
                                                                                    </span>

                                                                                    <span className="text-sm font-semibold text-gray-900">
                                                                                        {formatSales(month.sales)}
                                                                                    </span>
                                                                                </div>

                                                                                <p className="mb-2 text-xs text-gray-500">
                                                                                    {month.orders || 0} Orders
                                                                                </p>

                                                                                <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                                                                                    <div
                                                                                        className="h-full rounded-full"
                                                                                        style={{
                                                                                            width: `${(Number(month.sales) / maxMonthSales) * 100}%`,
                                                                                            backgroundColor: "#2f7d3c"
                                                                                        }}
                                                                                    />
                                                                                </div>
                                                                            </div>
                                                                        ))
                                                                    ) : (
                                                                        <p className="col-span-full text-sm text-gray-500">
                                                                            No monthly sales data available.
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>



                                <div className="mt-8 rounded-lg border border-gray-200 p-6">
                                    <h3 className="text-lg font-semibold">
                                        Quick Management
                                    </h3>

                                    <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                        {[
                                            ["users", "Manage Users"],
                                            ["roles", "Manage Roles"],
                                            ["permissions", "Manage Permissions"],
                                            ["contacts", "Contact Messages"],
                                            ["subscribers", "Newsletter Subscribers"],
                                            ["discounts", "Manage Discounts"],
                                            ["coupons", "Manage Coupons"]
                                        ].map(([value, label]) => (
                                            <button
                                                key={value}
                                                onClick={() => setTab(value)}
                                                className="rounded-md border border-gray-200 p-5 text-left transition hover:border-black hover:bg-gray-50"
                                            >
                                                <p className="font-medium">
                                                    {label}
                                                </p>

                                                <p className="mt-1 text-sm text-gray-500">
                                                    View and manage {label.toLowerCase()}
                                                </p>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </section>
                        )}

                        {tab === "users" && (
                            <section>
                                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <h2 className="text-xl font-semibold">
                                            User Management
                                        </h2>

                                        <p className="mt-1 text-sm text-gray-500">
                                            Registered users and their assigned roles.
                                        </p>
                                    </div>

                                    <div className="flex gap-2">
                                        <span className="rounded-md border border-gray-200 px-3 py-2 text-sm">
                                            Total: {users.length} users
                                        </span>

                                        <button
                                            onClick={loadData}
                                            className={secondaryButtonClass}
                                        >
                                            Refresh
                                        </button>
                                    </div>
                                </div>

                                <div className="overflow-x-auto rounded-lg border border-gray-200">
                                    <table className="w-full min-w-[850px] text-left text-sm">
                                        <thead className="border-b border-gray-200 bg-gray-50">
                                            <tr>
                                                <th className="px-5 py-4">User</th>
                                                <th className="px-5 py-4">Email</th>
                                                <th className="px-5 py-4">Current Role</th>
                                                <th className="px-5 py-4">Assign Role</th>
                                                <th className="px-5 py-4">Actions</th>
                                            </tr>
                                        </thead>

                                        <tbody className="divide-y divide-gray-100">
                                            {users.map((listedUser) => {
                                                const currentRoleIds = (
                                                    listedUser.roles || []
                                                ).map((role) => role._id);

                                                const selectedRole =
                                                    userRoleSelections[listedUser._id] || "";

                                                const unchanged =
                                                    currentRoleIds.length === 1 &&
                                                    currentRoleIds[0] === selectedRole;

                                                const isSelf =
                                                    String(listedUser._id) ===
                                                    String(user?._id || user?.id);

                                                return (
                                                    <tr
                                                        key={listedUser._id}
                                                        className="hover:bg-gray-50"
                                                    >
                                                        <td className="px-5 py-4">
                                                            <p className="font-medium">
                                                                {listedUser.name}
                                                            </p>

                                                            <p className="mt-1 text-xs text-gray-500">
                                                                ID: {listedUser._id}
                                                            </p>
                                                        </td>

                                                        <td className="px-5 py-4 text-gray-600">
                                                            {listedUser.email}
                                                        </td>

                                                        <td className="px-5 py-4">
                                                            {(listedUser.roles || [])
                                                                .map((role) => role.name)
                                                                .join(", ") || "No role"}
                                                        </td>

                                                        <td className="px-5 py-4">
                                                            <select
                                                                value={selectedRole}
                                                                disabled={isSelf || userSaving}
                                                                onChange={(e) =>
                                                                    setUserRoleSelections((previous) => ({
                                                                        ...previous,
                                                                        [listedUser._id]: e.target.value
                                                                    }))
                                                                }
                                                                className="w-40 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm disabled:bg-gray-100"
                                                            >
                                                                <option value="">
                                                                    Select role
                                                                </option>

                                                                {roles.map((role) => (
                                                                    <option
                                                                        key={role._id}
                                                                        value={role._id}
                                                                    >
                                                                        {role.name}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </td>


                                                        <td className="px-5 py-4">
                                                            <div className="flex flex-wrap gap-2">

                                                                <button
                                                                    onClick={() => openEditUser(listedUser)}
                                                                    disabled={userEditSaving}
                                                                    className={secondaryButtonClass}
                                                                >
                                                                    Edit
                                                                </button>

                                                                {isSelf ? (
                                                                    <span className="text-xs text-gray-500 self-center">
                                                                        Your account
                                                                    </span>
                                                                ) : (
                                                                    <>
                                                                        <button
                                                                            onClick={() =>
                                                                                assignRoleToUser(listedUser._id)
                                                                            }
                                                                            disabled={
                                                                                userSaving ||
                                                                                !selectedRole ||
                                                                                unchanged
                                                                            }
                                                                            className={buttonClass}
                                                                        >
                                                                            Assign
                                                                        </button>

                                                                        <button
                                                                            onClick={() =>
                                                                                deleteUserAccount(listedUser)
                                                                            }
                                                                            disabled={userSaving}
                                                                            className={deleteButtonClass}
                                                                        >
                                                                            Delete
                                                                        </button>
                                                                    </>
                                                                )}

                                                            </div>
                                                        </td>

                                                    </tr>
                                                );
                                            })}

                                            {users.length === 0 && (
                                                <tr>
                                                    <td
                                                        colSpan={5}
                                                        className="px-5 py-10 text-center text-gray-500"
                                                    >
                                                        No registered users found.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        )}

                        {tab === "roles" && (
                            <section>
                                <h2 className="mb-5 text-xl font-semibold">
                                    Role Management
                                </h2>

                                <div className="grid gap-6 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
                                    <form
                                        onSubmit={saveRole}
                                        className="h-fit rounded-lg border border-gray-200 p-5"
                                    >
                                        <h3 className="text-lg font-semibold">
                                            {roleForm.id ? "Edit Role" : "Create Role"}
                                        </h3>

                                        <label className="mt-5 block text-sm font-medium">
                                            Role Name
                                            <input
                                                value={roleForm.name}
                                                onChange={(e) =>
                                                    setRoleForm({
                                                        ...roleForm,
                                                        name: e.target.value
                                                    })
                                                }
                                                required
                                                placeholder="e.g. moderator"
                                                className={inputClass}
                                            />
                                        </label>

                                        <label className="mt-4 block text-sm font-medium">
                                            Description
                                            <textarea
                                                value={roleForm.description}
                                                onChange={(e) =>
                                                    setRoleForm({
                                                        ...roleForm,
                                                        description: e.target.value
                                                    })
                                                }
                                                rows={3}
                                                className={inputClass}
                                            />
                                        </label>

                                        <div className="mt-5">
                                            <p className="text-sm font-medium">
                                                Assign Permissions
                                            </p>

                                            <div className="mt-3 max-h-72 space-y-3 overflow-y-auto rounded-md border border-gray-200 p-3">
                                                {permissions.map((permission) => (
                                                    <label
                                                        key={permission._id}
                                                        className="flex cursor-pointer items-start gap-3 text-sm"
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={roleForm.permissions.includes(
                                                                permission._id
                                                            )}
                                                            onChange={() =>
                                                                togglePermission(permission._id)
                                                            }
                                                            className="mt-1 accent-black"
                                                        />

                                                        <span>
                                                            <span className="block font-medium">
                                                                {permission.name}
                                                            </span>

                                                            {permission.description && (
                                                                <span className="text-xs text-gray-500">
                                                                    {permission.description}
                                                                </span>
                                                            )}
                                                        </span>
                                                    </label>
                                                ))}

                                                {permissions.length === 0 && (
                                                    <p className="text-sm text-gray-500">
                                                        No permissions found.
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="mt-5 flex flex-wrap gap-2">
                                            <button
                                                type="submit"
                                                disabled={saving}
                                                className={buttonClass}
                                            >
                                                {saving
                                                    ? "Saving..."
                                                    : roleForm.id
                                                        ? "Update Role"
                                                        : "Create Role"}
                                            </button>

                                            {roleForm.id && (
                                                <button
                                                    type="button"
                                                    onClick={resetRoleForm}
                                                    className={secondaryButtonClass}
                                                >
                                                    Cancel
                                                </button>
                                            )}
                                        </div>
                                    </form>

                                    <div className="rounded-lg border border-gray-200 p-5">
                                        <h3 className="text-lg font-semibold">
                                            All Roles
                                        </h3>

                                        <div className="mt-4 space-y-3">
                                            {roles.map((role) => (
                                                <div
                                                    key={role._id}
                                                    className="rounded-md border border-gray-200 p-4"
                                                >
                                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                                        <div>
                                                            <h4 className="font-semibold capitalize">
                                                                {role.name}
                                                            </h4>

                                                            <p className="mt-1 text-sm text-gray-500">
                                                                {role.description || "No description"}
                                                            </p>
                                                        </div>

                                                        <div className="flex gap-2">
                                                            <button
                                                                onClick={() => editRole(role)}
                                                                className={secondaryButtonClass}
                                                            >
                                                                Edit
                                                            </button>

                                                            <button
                                                                onClick={() => removeRole(role)}
                                                                disabled={["admin", "user"].includes(
                                                                    role.name.toLowerCase()
                                                                )}
                                                                className={deleteButtonClass}
                                                            >
                                                                Delete
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                                        Permissions
                                                    </p>

                                                    <div className="mt-2 flex flex-wrap gap-2">
                                                        {(role.permissions || []).map(
                                                            (permission) => (
                                                                <span
                                                                    key={permission._id}
                                                                    className="rounded-md border border-gray-200 px-2 py-1 text-xs"
                                                                >
                                                                    {permission.name}
                                                                </span>
                                                            )
                                                        )}

                                                        {(!role.permissions ||
                                                            role.permissions.length === 0) && (
                                                                <span className="text-sm text-gray-500">
                                                                    No permissions assigned
                                                                </span>
                                                            )}
                                                    </div>
                                                </div>
                                            ))}

                                            {roles.length === 0 && (
                                                <p className="text-sm text-gray-500">
                                                    No roles found.
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </section>
                        )}

                        {tab === "permissions" && (
                            <section>
                                <h2 className="mb-5 text-xl font-semibold">
                                    Permission Management
                                </h2>

                                <div className="grid gap-6 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
                                    <form
                                        onSubmit={savePermission}
                                        className="h-fit rounded-lg border border-gray-200 p-5"
                                    >
                                        <h3 className="text-lg font-semibold">
                                            {permissionForm.id
                                                ? "Edit Permission"
                                                : "Create Permission"}
                                        </h3>

                                        <label className="mt-5 block text-sm font-medium">
                                            Permission Name
                                            <input
                                                value={permissionForm.name}
                                                onChange={(e) =>
                                                    setPermissionForm({
                                                        ...permissionForm,
                                                        name: e.target.value
                                                    })
                                                }
                                                required
                                                placeholder="e.g. user.delete"
                                                className={inputClass}
                                            />
                                        </label>

                                        <label className="mt-4 block text-sm font-medium">
                                            Description
                                            <textarea
                                                value={permissionForm.description}
                                                onChange={(e) =>
                                                    setPermissionForm({
                                                        ...permissionForm,
                                                        description: e.target.value
                                                    })
                                                }
                                                rows={3}
                                                className={inputClass}
                                            />
                                        </label>

                                        <div className="mt-5 flex flex-wrap gap-2">
                                            <button
                                                type="submit"
                                                disabled={saving}
                                                className={buttonClass}
                                            >
                                                {saving
                                                    ? "Saving..."
                                                    : permissionForm.id
                                                        ? "Update Permission"
                                                        : "Create Permission"}
                                            </button>

                                            {permissionForm.id && (
                                                <button
                                                    type="button"
                                                    onClick={resetPermissionForm}
                                                    className={secondaryButtonClass}
                                                >
                                                    Cancel
                                                </button>
                                            )}
                                        </div>
                                    </form>

                                    <div className="rounded-lg border border-gray-200 p-5">
                                        <h3 className="text-lg font-semibold">
                                            All Permissions
                                        </h3>

                                        <div className="mt-4 space-y-3">
                                            {permissions.map((permission) => (
                                                <div
                                                    key={permission._id}
                                                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-gray-200 p-4"
                                                >
                                                    <div>
                                                        <h4 className="font-medium">
                                                            {permission.name}
                                                        </h4>

                                                        <p className="mt-1 text-sm text-gray-500">
                                                            {permission.description ||
                                                                "No description"}
                                                        </p>
                                                    </div>

                                                    <div className="flex gap-2">
                                                        <button
                                                            onClick={() =>
                                                                editPermission(permission)
                                                            }
                                                            className={secondaryButtonClass}
                                                        >
                                                            Edit
                                                        </button>

                                                        <button
                                                            onClick={() =>
                                                                removePermission(permission)
                                                            }
                                                            className={deleteButtonClass}
                                                        >
                                                            Delete
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}

                                            {permissions.length === 0 && (
                                                <p className="text-sm text-gray-500">
                                                    No permissions found.
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </section>
                        )}

                        {tab === "contacts" && (
                            <section>
                                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <h2 className="text-xl font-semibold">
                                            Contact Messages
                                        </h2>

                                        <p className="mt-1 text-sm text-gray-500">
                                            View and manage messages submitted through the contact form.
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            loadContacts().catch((err) =>
                                                setError(err.message)
                                            )
                                        }
                                        disabled={contactLoading}
                                        className={secondaryButtonClass}
                                    >
                                        {contactLoading
                                            ? "Refreshing..."
                                            : "Refresh Messages"}
                                    </button>
                                </div>

                                <div className="mb-6 grid gap-4 sm:grid-cols-2">
                                    <div className="rounded-lg border border-gray-200 p-5">
                                        <p className="text-sm text-gray-500">
                                            Total Messages
                                        </p>

                                        <p className="mt-2 text-3xl font-semibold">
                                            {contactStats.totalMessages}
                                        </p>
                                    </div>

                                    <div className="rounded-lg border border-gray-200 p-5">
                                        <p className="text-sm text-gray-500">
                                            Unread Messages
                                        </p>

                                        <p className="mt-2 text-3xl font-semibold">
                                            {contactStats.unreadMessages}
                                        </p>
                                    </div>
                                </div>

                                {contactLoading ? (
                                    <div className="rounded-lg border border-gray-200 p-8 text-center text-sm text-gray-500">
                                        Loading messages...
                                    </div>
                                ) : contacts.length === 0 ? (
                                    <div className="rounded-lg border border-gray-200 p-8 text-center text-sm text-gray-500">
                                        No contact messages found.
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {contacts.map((contact) => (
                                            <div
                                                key={contact._id}
                                                className="rounded-lg border border-gray-200 p-5"
                                            >
                                                <div className="flex flex-wrap items-start justify-between gap-3">
                                                    <div>
                                                        <h3 className="text-lg font-semibold">
                                                            {contact.name}
                                                        </h3>

                                                        <a
                                                            href={`mailto:${contact.email}`}
                                                            className="mt-1 block text-sm text-gray-500 hover:text-black"
                                                        >
                                                            {contact.email}
                                                        </a>
                                                    </div>

                                                    <span
                                                        className={`rounded-md px-3 py-1 text-xs font-medium ${contact.status === "Unread"
                                                            ? "bg-yellow-100 text-yellow-800"
                                                            : "bg-green-100 text-green-800"
                                                            }`}
                                                    >
                                                        {contact.status}
                                                    </span>
                                                </div>

                                                <div className="mt-4 border-t border-gray-100 pt-4">
                                                    <p className="text-sm font-semibold">
                                                        {contact.subject || "No Subject"}
                                                    </p>

                                                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-gray-600">
                                                        {contact.message}
                                                    </p>

                                                    <p className="mt-4 text-xs text-gray-400">
                                                        Submitted:{" "}
                                                        {contact.createdAt
                                                            ? new Date(
                                                                contact.createdAt
                                                            ).toLocaleString()
                                                            : "Unknown"}
                                                    </p>
                                                </div>

                                                <div className="mt-5 flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateContact(contact)
                                                        }
                                                        className={secondaryButtonClass}
                                                    >
                                                        Mark as{" "}
                                                        {contact.status === "Unread"
                                                            ? "Read"
                                                            : "Unread"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => replyViaEmail(contact)}
                                                        className="rounded-md bg-green-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-green-700"
                                                    >
                                                        Reply via Email
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            removeContact(contact)
                                                        }
                                                        className={deleteButtonClass}
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>
                        )}
                        {tab === "subscribers" && (
                            <section>
                                <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <h2 className="text-xl font-semibold">
                                            Newsletter Subscribers
                                        </h2>

                                        <p className="mt-1 text-sm text-gray-500">
                                            Manage all users subscribed to the FormalFit newsletter.
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                loadSubscribers().catch((err) =>
                                                    setError(err.message)
                                                )
                                            }
                                            disabled={subscriberLoading}
                                            className={secondaryButtonClass}
                                        >
                                            {subscriberLoading ? "Refreshing..." : "Refresh"}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={exportSubscribersCSV}
                                            disabled={subscribers.length === 0}
                                            className={buttonClass}
                                        >
                                            Download CSV
                                        </button>
                                    </div>
                                </div>

                                {/* Total Subscribers */}
                                <div className="mb-6 grid gap-4 sm:grid-cols-2">
                                    <div className="rounded-lg border border-gray-200 bg-white p-6">
                                        <p className="text-sm text-gray-500">
                                            Total Subscribers
                                        </p>

                                        <p className="mt-3 text-3xl font-semibold">
                                            {subscribers.length}
                                        </p>
                                    </div>

                                    <div className="rounded-lg border border-gray-200 bg-white p-6">
                                        <p className="text-sm text-gray-500">
                                            Newsletter Status
                                        </p>

                                        <p className="mt-3 text-xl font-semibold text-green-600">
                                            Active
                                        </p>
                                    </div>
                                </div>
                                {/* Bulk Email Section */}
                                <div className="mb-8 rounded-xl border border-gray-200 bg-white p-6">
                                    <div className="mb-5">
                                        <h3 className="text-lg font-semibold">
                                            Send Bulk Email
                                        </h3>

                                        <p className="mt-1 text-sm text-gray-500">
                                            Send an email directly to all newsletter subscribers.
                                        </p>

                                        <p className="mt-2 text-sm font-medium text-green-700">
                                            Recipients: {subscribers.length} subscribers
                                        </p>
                                    </div>

                                    <form onSubmit={sendBulkEmail} className="space-y-4">
                                        <div>
                                            <label className="text-sm font-medium">
                                                Email Subject
                                            </label>

                                            <input
                                                type="text"
                                                value={bulkEmailForm.subject}
                                                onChange={(e) =>
                                                    setBulkEmailForm((prev) => ({
                                                        ...prev,
                                                        subject: e.target.value
                                                    }))
                                                }
                                                placeholder="Enter email subject"
                                                className={inputClass}
                                                required
                                                maxLength={150}
                                            />
                                        </div>

                                        <div>
                                            <label className="text-sm font-medium">
                                                Email Message
                                            </label>

                                            <textarea
                                                value={bulkEmailForm.message}
                                                onChange={(e) =>
                                                    setBulkEmailForm((prev) => ({
                                                        ...prev,
                                                        message: e.target.value
                                                    }))
                                                }
                                                placeholder="Write your newsletter email here..."
                                                rows={7}
                                                className={inputClass}
                                                required
                                                maxLength={10000}
                                            />
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3">
                                            <button
                                                type="submit"
                                                disabled={
                                                    bulkEmailSending ||
                                                    subscribers.length === 0 ||
                                                    !bulkEmailForm.subject.trim() ||
                                                    !bulkEmailForm.message.trim()
                                                }
                                                className={buttonClass}
                                            >
                                                {bulkEmailSending
                                                    ? "Sending Emails..."
                                                    : `Send to All ${subscribers.length} Subscribers`}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setBulkEmailForm({
                                                        subject: "",
                                                        message: ""
                                                    });
                                                    setBulkEmailResult(null);
                                                }}
                                                disabled={bulkEmailSending}
                                                className={secondaryButtonClass}
                                            >
                                                Clear
                                            </button>
                                        </div>
                                    </form>

                                    {bulkEmailResult && (
                                        <div className="mt-5 rounded-lg border border-gray-200 bg-gray-50 p-4">
                                            <h4 className="font-semibold">
                                                Email Sending Report
                                            </h4>

                                            <div className="mt-3 grid gap-3 sm:grid-cols-3">
                                                <div>
                                                    <p className="text-sm text-gray-500">Total</p>
                                                    <p className="text-xl font-semibold">
                                                        {bulkEmailResult.total}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-sm text-gray-500">Sent</p>
                                                    <p className="text-xl font-semibold text-green-700">
                                                        {bulkEmailResult.sent}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-sm text-gray-500">Failed</p>
                                                    <p className="text-xl font-semibold text-red-600">
                                                        {bulkEmailResult.failed}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                {/* Subscriber Table */}
                                {subscriberLoading ? (
                                    <div className="rounded-lg border border-gray-200 p-8 text-center text-sm text-gray-500">
                                        Loading subscribers...
                                    </div>
                                ) : subscribers.length === 0 ? (
                                    <div className="rounded-lg border border-gray-200 p-8 text-center">
                                        <h3 className="font-semibold">
                                            No Subscribers Found
                                        </h3>

                                        <p className="mt-2 text-sm text-gray-500">
                                            Newsletter subscribers will appear here.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto rounded-lg border border-gray-200">
                                        <table className="w-full min-w-[600px] text-left text-sm">
                                            <thead className="border-b border-gray-200 bg-gray-50">
                                                <tr>
                                                    <th className="px-5 py-4">#</th>
                                                    <th className="px-5 py-4">Email Address</th>
                                                    <th className="px-5 py-4">Subscribed Date</th>
                                                </tr>
                                            </thead>

                                            <tbody className="divide-y divide-gray-100">
                                                {subscribers.map((subscriber, index) => (
                                                    <tr
                                                        key={subscriber._id}
                                                        className="hover:bg-gray-50"
                                                    >
                                                        <td className="px-5 py-4 text-gray-500">
                                                            {index + 1}
                                                        </td>

                                                        <td className="px-5 py-4 font-medium">
                                                            {subscriber.email}
                                                        </td>

                                                        <td className="px-5 py-4 text-gray-600">
                                                            {subscriber.createdAt
                                                                ? new Date(
                                                                    subscriber.createdAt
                                                                ).toLocaleString()
                                                                : "Unknown"}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>
                        )}
                        {tab === "discounts" && (
                            <section>
                                <h2 className="mb-5 text-xl font-semibold">
                                    Discount Management
                                </h2>

                                <form onSubmit={saveDiscount} className="mb-8 rounded-lg border border-gray-200 p-6">
                                    <h3 className="mb-5 text-lg font-semibold">
                                        {discountForm.id ? "Edit Discount" : "Create New Discount"}
                                    </h3>

                                    <div className="grid gap-5 sm:grid-cols-2">
                                        <label className="text-sm font-medium">
                                            Discount Name
                                            <input
                                                value={discountForm.name}
                                                onChange={(e) => setDiscountForm({
                                                    ...discountForm,
                                                    name: e.target.value
                                                })}
                                                required
                                                placeholder="e.g. Winter Sale"
                                                className={inputClass}
                                            />
                                        </label>

                                        <label className="text-sm font-medium">
                                            Discount Scope
                                            <select
                                                value={discountForm.scope}
                                                onChange={(e) => setDiscountForm({
                                                    ...discountForm,
                                                    scope: e.target.value,
                                                    category: ""
                                                })}
                                                className={inputClass}
                                            >
                                                <option value="all">All Products</option>
                                                <option value="category">Specific Category</option>
                                            </select>
                                        </label>

                                        {discountForm.scope === "category" && (
                                            <label className="text-sm font-medium">
                                                Category
                                                <select
                                                    value={discountForm.category}
                                                    onChange={(e) => setDiscountForm({
                                                        ...discountForm,
                                                        category: e.target.value
                                                    })}
                                                    required
                                                    className={inputClass}
                                                >
                                                    <option value="">Select Category</option>
                                                    {availableCategories.map((category) => (
                                                        <option key={category} value={category}>
                                                            {category}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                        )}

                                        <label className="text-sm font-medium">
                                            Discount Percentage
                                            <input
                                                type="number"
                                                min="1"
                                                max="90"
                                                value={discountForm.discountPercentage}
                                                onChange={(e) => setDiscountForm({
                                                    ...discountForm,
                                                    discountPercentage: e.target.value
                                                })}
                                                required
                                                className={inputClass}
                                            />
                                        </label>

                                        <label className="text-sm font-medium">
                                            Start Date
                                            <input
                                                type="date"
                                                value={discountForm.startDate}
                                                onChange={(e) => setDiscountForm({
                                                    ...discountForm,
                                                    startDate: e.target.value
                                                })}
                                                required
                                                className={inputClass}
                                            />
                                        </label>

                                        <label className="text-sm font-medium">
                                            End Date
                                            <input
                                                type="date"
                                                value={discountForm.endDate}
                                                onChange={(e) => setDiscountForm({
                                                    ...discountForm,
                                                    endDate: e.target.value
                                                })}
                                                required
                                                className={inputClass}
                                            />
                                        </label>
                                    </div>

                                    <div className="mt-5 flex flex-wrap gap-2">
                                        <button disabled={discountSaving} className={buttonClass}>
                                            {discountSaving ? "Saving..." : discountForm.id ? "Update Discount" : "Create Discount"}
                                        </button>

                                        {discountForm.id && (
                                            <button type="button" onClick={resetDiscountForm} className={secondaryButtonClass}>
                                                Cancel
                                            </button>
                                        )}
                                    </div>
                                </form>

                                <div className="rounded-lg border border-gray-200 p-6">
                                    <div className="mb-5 flex items-center justify-between gap-3">
                                        <h3 className="text-lg font-semibold">All Discounts</h3>
                                        <button onClick={() => loadDiscounts().catch(err => setError(err.message))} className={secondaryButtonClass}>
                                            Refresh
                                        </button>
                                    </div>

                                    {discounts.length === 0 ? (
                                        <p className="py-6 text-center text-sm text-gray-500">
                                            No discounts found.
                                        </p>
                                    ) : (
                                        <div className="space-y-3">
                                            {discounts.map((discount) => (
                                                <div key={discount._id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-gray-200 p-4">
                                                    <div>
                                                        <h4 className="font-semibold">{discount.name}</h4>
                                                        <p className="mt-1 text-sm text-gray-500">
                                                            {discount.scope === "all" ? "All Products" : discount.category}
                                                            {" • "}{discount.discountPercentage}% OFF
                                                        </p>
                                                        <p className="mt-1 text-xs text-gray-500">
                                                            {new Date(discount.startDate).toLocaleDateString()} – {new Date(discount.endDate).toLocaleDateString()}
                                                        </p>
                                                        <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-medium ${discount.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                                                            {discount.isActive ? "Active" : "Inactive"}
                                                        </span>
                                                    </div>

                                                    <div className="flex flex-wrap gap-2">
                                                        <button onClick={() => editDiscount(discount)} className={secondaryButtonClass}>Edit</button>
                                                        <button onClick={() => toggleDiscount(discount)} className={secondaryButtonClass}>
                                                            {discount.isActive ? "Deactivate" : "Activate"}
                                                        </button>
                                                        <button onClick={() => removeDiscount(discount)} className={deleteButtonClass}>Delete</button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </section>
                        )}
                        {tab === "coupons" && (
                            <section>
                                <h2 className="mb-5 text-xl font-semibold">Coupon Management</h2>

                                <form onSubmit={saveCoupon} className="mb-8 rounded-lg border border-gray-200 p-6">
                                    <h3 className="mb-5 text-lg font-semibold">
                                        {couponForm.id ? "Edit Coupon" : "Create New Coupon"}
                                    </h3>

                                    <div className="grid gap-5 sm:grid-cols-2">
                                        <label className="text-sm font-medium">
                                            Coupon Code
                                            <input
                                                value={couponForm.code}
                                                onChange={(e) => setCouponForm({
                                                    ...couponForm,
                                                    code: e.target.value.toUpperCase()
                                                })}
                                                required
                                                placeholder="e.g. SAVE20"
                                                className={inputClass}
                                            />
                                        </label>

                                        <label className="text-sm font-medium">
                                            Coupon Scope
                                            <select
                                                value={couponForm.scope}
                                                onChange={(e) => setCouponForm({
                                                    ...couponForm,
                                                    scope: e.target.value,
                                                    category: ""
                                                })}
                                                className={inputClass}
                                            >
                                                <option value="all">All Products</option>
                                                <option value="category">Specific Category</option>
                                            </select>
                                        </label>

                                        {couponForm.scope === "category" && (
                                            <label className="text-sm font-medium">
                                                Category
                                                <select
                                                    value={couponForm.category}
                                                    onChange={(e) => setCouponForm({
                                                        ...couponForm,
                                                        category: e.target.value
                                                    })}
                                                    required
                                                    className={inputClass}
                                                >
                                                    <option value="">Select Category</option>
                                                    {availableCategories.map((category) => (
                                                        <option key={category} value={category}>
                                                            {category}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                        )}

                                        <label className="text-sm font-medium">
                                            Discount Type
                                            <select
                                                value={couponForm.discountType}
                                                onChange={(e) => setCouponForm({
                                                    ...couponForm,
                                                    discountType: e.target.value
                                                })}
                                                className={inputClass}
                                            >
                                                <option value="percentage">Percentage (%)</option>
                                                <option value="fixed">Fixed Amount ($)</option>
                                            </select>
                                        </label>

                                        <label className="text-sm font-medium">
                                            Discount Value
                                            <input
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                                value={couponForm.discountValue}
                                                onChange={(e) => setCouponForm({
                                                    ...couponForm,
                                                    discountValue: e.target.value
                                                })}
                                                required
                                                className={inputClass}
                                            />
                                        </label>

                                        <label className="text-sm font-medium">
                                            Minimum Order Amount ($)
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={couponForm.minimumOrderAmount}
                                                onChange={(e) => setCouponForm({
                                                    ...couponForm,
                                                    minimumOrderAmount: e.target.value
                                                })}
                                                className={inputClass}
                                            />
                                        </label>

                                        <label className="text-sm font-medium">
                                            Maximum Discount ($)
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={couponForm.maximumDiscount}
                                                onChange={(e) => setCouponForm({
                                                    ...couponForm,
                                                    maximumDiscount: e.target.value
                                                })}
                                                placeholder="Leave empty for no limit"
                                                className={inputClass}
                                            />
                                        </label>

                                        <label className="text-sm font-medium">
                                            Usage Limit
                                            <input
                                                type="number"
                                                min="1"
                                                step="1"
                                                value={couponForm.usageLimit}
                                                onChange={(e) => setCouponForm({
                                                    ...couponForm,
                                                    usageLimit: e.target.value
                                                })}
                                                placeholder="Leave empty for unlimited"
                                                className={inputClass}
                                            />
                                        </label>

                                        <label className="text-sm font-medium">
                                            Start Date
                                            <input
                                                type="date"
                                                value={couponForm.startDate}
                                                onChange={(e) => setCouponForm({
                                                    ...couponForm,
                                                    startDate: e.target.value
                                                })}
                                                required
                                                className={inputClass}
                                            />
                                        </label>

                                        <label className="text-sm font-medium">
                                            End Date
                                            <input
                                                type="date"
                                                value={couponForm.endDate}
                                                onChange={(e) => setCouponForm({
                                                    ...couponForm,
                                                    endDate: e.target.value
                                                })}
                                                required
                                                className={inputClass}
                                            />
                                        </label>
                                    </div>

                                    <div className="mt-5 flex flex-wrap gap-2">
                                        <button disabled={couponSaving} className={buttonClass}>
                                            {couponSaving ? "Saving..." : couponForm.id ? "Update Coupon" : "Create Coupon"}
                                        </button>

                                        {couponForm.id && (
                                            <button type="button" onClick={resetCouponForm} className={secondaryButtonClass}>
                                                Cancel
                                            </button>
                                        )}
                                    </div>
                                </form>

                                <div className="rounded-lg border border-gray-200 p-6">
                                    <div className="mb-5 flex items-center justify-between gap-3">
                                        <h3 className="text-lg font-semibold">All Coupons</h3>
                                        <button onClick={() => loadCoupons().catch(err => setError(err.message))} className={secondaryButtonClass}>
                                            Refresh
                                        </button>
                                    </div>

                                    {coupons.length === 0 ? (
                                        <p className="py-6 text-center text-sm text-gray-500">
                                            No coupons found.
                                        </p>
                                    ) : (
                                        <div className="space-y-3">
                                            {coupons.map((coupon) => (
                                                <div key={coupon._id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-gray-200 p-4">
                                                    <div>
                                                        <h4 className="font-semibold">{coupon.code}</h4>
                                                        <p className="mt-1 text-sm text-gray-500">
                                                            {coupon.scope === "all" ? "All Products" : coupon.category}
                                                            {" • "}
                                                            {coupon.discountType === "percentage"
                                                                ? `${coupon.discountValue}% OFF`
                                                                : `$${coupon.discountValue} OFF`}
                                                        </p>
                                                        <p className="mt-1 text-xs text-gray-500">
                                                            Minimum: ${coupon.minimumOrderAmount || 0}
                                                            {" • "}
                                                            Used: {coupon.usedCount || 0}
                                                            {coupon.usageLimit ? ` / ${coupon.usageLimit}` : " / Unlimited"}
                                                        </p>
                                                        <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-medium ${coupon.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                                                            {coupon.isActive ? "Active" : "Inactive"}
                                                        </span>
                                                    </div>

                                                    <div className="flex flex-wrap gap-2">
                                                        <button onClick={() => editCoupon(coupon)} className={secondaryButtonClass}>Edit</button>
                                                        <button onClick={() => toggleCoupon(coupon)} className={secondaryButtonClass}>
                                                            {coupon.isActive ? "Deactivate" : "Activate"}
                                                        </button>
                                                        <button onClick={() => removeCoupon(coupon)} className={deleteButtonClass}>Delete</button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </section>
                        )}
                        {tab === "orders" && <OrderManagement />}
                        {tab === "products" && (
                            <section>
                                <h2 className="mb-6 text-xl font-semibold">
                                    All Products
                                </h2>

                                {products.length === 0 ? (
                                    <div className="rounded-lg border border-gray-200 p-8 text-center">
                                        No products found.
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto rounded-lg border border-gray-200">
                                        <table className="w-full min-w-[700px] text-left text-sm">
                                            <thead className="border-b bg-gray-50">
                                                <tr>
                                                    <th className="px-5 py-4">Product</th>
                                                    <th className="px-5 py-4">Category</th>
                                                    <th className="px-5 py-4">Price</th>
                                                    <th className="px-5 py-4">Available Stock</th>
                                                    <th className="px-5 py-4">Sold Quantity</th>
                                                </tr>
                                            </thead>

                                            <tbody className="divide-y">
                                                {products.map((product) => (
                                                    <tr key={product._id}>
                                                        <td className="px-5 py-4 font-medium">
                                                            {product.name}
                                                        </td>
                                                        <td className="px-5 py-4">
                                                            {product.category}
                                                        </td>
                                                        <td className="px-5 py-4">
                                                            {product.currency} {product.price}
                                                        </td>
                                                        <td className="px-5 py-4">
                                                            {product.stockQuantity ?? 0} pcs
                                                        </td>
                                                        <td className="px-5 py-4">
                                                            {product.soldQuantity ?? 0} pcs
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>
                        )}
                    </>
                ) : (
                    isModerator && !isAdmin && tab === "orders" ? (
                        <OrderManagement />
                    ) : (
                        <section>
                            <div className="rounded-lg border border-gray-200 p-6">
                                <h2 className="text-xl font-semibold">
                                    My Account
                                </h2>

                                <p className="mt-2 text-sm text-gray-500">
                                    Your dashboard features depend on your assigned role.
                                </p>

                                <p className="mt-3 text-sm">
                                    Email: {user?.email}
                                </p>

                                <p className="mt-1 text-sm">
                                    Role: {roleName}
                                </p>
                            </div>
                            {!(isModerator || isAdmin) && (
                                <section className="mt-6 rounded-xl border border-gray-200 bg-white p-6">
                                    <div className="flex flex-wrap items-center justify-between gap-4">
                                        <div>
                                            <p className="text-sm font-medium text-gray-500">
                                                FORMALFIT REWARDS
                                            </p>
                                            <h2 className="mt-2 text-2xl font-bold">
                                                {rewardLoading
                                                    ? "Loading..."
                                                    : `${rewardStatus.rewardPoints || 0} Points`}
                                            </h2>
                                            <p className="mt-2 text-sm text-gray-500">
                                                Earn 10 points with every successful purchase.
                                            </p>
                                        </div>

                                        <div className="rounded-lg bg-green-50 px-5 py-4 text-center">
                                            <p className="text-2xl font-bold text-green-700">10%</p>
                                            <p className="text-xs text-green-700">Discount</p>
                                        </div>
                                    </div>

                                    {!rewardLoading && rewardStatus.isSubscriber && (
                                        <>
                                            <div className="mt-5 h-3 overflow-hidden rounded-full bg-gray-200">
                                                <div
                                                    className="h-full rounded-full bg-green-600 transition-all"
                                                    style={{
                                                        width: `${Math.min(
                                                            ((rewardStatus.rewardPoints || 0) / 1000) * 100,
                                                            100
                                                        )}%`
                                                    }}
                                                />
                                            </div>

                                            <div className="mt-2 flex justify-between text-xs text-gray-500">
                                                <span>{rewardStatus.rewardPoints || 0} Points</span>
                                                <span>1000 Points</span>
                                            </div>

                                            <p className="mt-4 text-sm text-gray-600">
                                                {rewardStatus.canRedeem
                                                    ? "Congratulations! You can redeem 1000 points for a 10% discount on your next order."
                                                    : `Earn ${Math.max(
                                                        0,
                                                        1000 - (rewardStatus.rewardPoints || 0)
                                                    )} more points to unlock a 10% discount.`}
                                            </p>
                                        </>
                                    )}
                                </section>
                            )}
                            {!(isModerator || isAdmin) && (
                                <section className="mt-6">
                                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h2 className="text-xl font-semibold">
                                                My Orders
                                            </h2>
                                            <p className="mt-1 text-sm text-gray-500">
                                                View your order history and track your purchases.
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={loadMyOrders}
                                            disabled={myOrdersLoading}
                                            className={secondaryButtonClass}
                                        >
                                            {myOrdersLoading ? "Refreshing..." : "Refresh Orders"}
                                        </button>
                                    </div>

                                    {myOrdersLoading ? (
                                        <div className="rounded-lg border border-gray-200 p-8 text-center text-gray-500">
                                            Loading your orders...
                                        </div>
                                    ) : myOrders.length === 0 ? (
                                        <div className="rounded-lg border border-gray-200 p-10 text-center">
                                            <h3 className="text-lg font-semibold">
                                                No Orders Yet
                                            </h3>
                                            <p className="mt-2 text-sm text-gray-500">
                                                You haven't placed any orders yet.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="space-y-5">
                                            {myOrders.map((order) => {
                                                const status = order.orderStatus || "Pending";

                                                const statusClass =
                                                    status === "Delivered"
                                                        ? "bg-green-100 text-green-700"
                                                        : status === "Cancelled"
                                                            ? "bg-red-100 text-red-700"
                                                            : status === "Shipped"
                                                                ? "bg-blue-100 text-blue-700"
                                                                : status === "Processing"
                                                                    ? "bg-yellow-100 text-yellow-700"
                                                                    : "bg-gray-100 text-gray-700";

                                                return (
                                                    <div
                                                        key={order._id}
                                                        className="overflow-hidden rounded-lg border border-gray-300 bg-white"
                                                    >
                                                        {/* Order Header */}
                                                        <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-300 p-4">
                                                            <div>
                                                                <p className="font-semibold">
                                                                    Order #{order._id.slice(-8).toUpperCase()}
                                                                </p>

                                                                <p className="mt-1 text-xs text-gray-500">
                                                                    {order.createdAt
                                                                        ? new Date(order.createdAt).toLocaleString()
                                                                        : "Date unavailable"}
                                                                </p>
                                                            </div>

                                                            <span
                                                                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusClass}`}
                                                            >
                                                                {status}
                                                            </span>
                                                        </div>

                                                        {/* Order Products */}
                                                        <div className="divide-y divide-gray-100 p-4">
                                                            {(order.items || []).map((item, index) => (
                                                                <div
                                                                    key={item._id || index}
                                                                    className="flex flex-wrap items-center gap-4 py-3"
                                                                >
                                                                    <img
                                                                        src={
                                                                            item.image ||
                                                                            item.product?.image ||
                                                                            "/placeholder.png"
                                                                        }
                                                                        alt={item.name || item.product?.name || "Product"}
                                                                        className="h-20 w-20 rounded-md border border-gray-200 object-cover"
                                                                    />

                                                                    <div className="min-w-0 flex-1">
                                                                        <h4 className="font-medium">
                                                                            {item.name || item.product?.name || "Product"}
                                                                        </h4>

                                                                        <p className="mt-1 text-sm text-gray-500">
                                                                            Quantity: {item.quantity}
                                                                        </p>

                                                                        {item.size && (
                                                                            <p className="text-sm text-gray-500">
                                                                                Size: {item.size}
                                                                            </p>
                                                                        )}

                                                                        <p className="mt-1 text-sm font-medium">
                                                                            {item.currency || order.currency} {item.price}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>

                                                        {/* Order Footer */}
                                                        <div className="border-t border-gray-200 bg-gray-50 p-4">
                                                            <div className="flex flex-wrap justify-between gap-3">
                                                                <div>
                                                                    <p className="text-xs text-gray-500">
                                                                        Payment Method
                                                                    </p>
                                                                    <p className="mt-1 text-sm font-medium">
                                                                        {order.paymentMethod || "N/A"}
                                                                    </p>
                                                                </div>

                                                                <div>
                                                                    <p className="text-xs text-gray-500">
                                                                        Payment Status
                                                                    </p>
                                                                    <p className="mt-1 text-sm font-medium">
                                                                        {order.paymentStatus || "Pending"}
                                                                    </p>
                                                                </div>

                                                                <div className="text-right">
                                                                    <p className="text-xs text-gray-500">
                                                                        Total Amount
                                                                    </p>
                                                                    <p className="mt-1 text-lg font-bold">
                                                                        {order.currency} {order.totalAmount}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>
                            )}
                            {(isModerator || isAdmin) && (
                                <>
                                    <div className="mt-6 rounded-lg border border-gray-200 p-6">
                                        <h2 className="text-xl font-semibold">
                                            {editingProductId
                                                ? "Edit Product"
                                                : "Add New Product"}
                                        </h2>

                                        <p className="mt-2 text-sm text-gray-500">
                                            Enter the product details below.
                                        </p>

                                        <form
                                            onSubmit={saveProduct}
                                            className="mt-6 space-y-5"
                                        >
                                            <div className="grid gap-5 sm:grid-cols-2">
                                                <label className="block text-sm font-medium">
                                                    Product Name
                                                    <input
                                                        value={productForm.name}
                                                        onChange={(e) =>
                                                            setProductForm((previous) => ({
                                                                ...previous,
                                                                name: e.target.value
                                                            }))
                                                        }
                                                        placeholder="Enter product name"
                                                        required
                                                        className={inputClass}
                                                    />
                                                </label>

                                                <label className="block text-sm font-medium">
                                                    Category
                                                    <input
                                                        value={productForm.category}
                                                        onChange={(e) => {
                                                            const category = e.target.value;
                                                            const availableSizes = getAvailableSizes(category);

                                                            setProductForm((previous) => ({
                                                                ...previous,
                                                                category,
                                                                hasSizes: availableSizes.length > 0,
                                                                sizes: availableSizes.map((size) => ({
                                                                    size,
                                                                    stockQuantity: "0"
                                                                }))
                                                            }));
                                                        }}
                                                        placeholder="e.g. Shirts, Trousers, Suits, Shoes"
                                                        required
                                                        className={inputClass}
                                                    />
                                                </label>
                                            </div>

                                            <label className="block text-sm font-medium">
                                                Description
                                                <textarea
                                                    value={productForm.description}
                                                    onChange={(e) =>
                                                        setProductForm({
                                                            ...productForm,
                                                            description: e.target.value
                                                        })
                                                    }
                                                    rows={4}
                                                    required
                                                    className={inputClass}
                                                />
                                            </label>

                                            <div className="grid gap-5 sm:grid-cols-2">
                                                <label className="block text-sm font-medium">
                                                    Price
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={productForm.price}
                                                        onChange={(e) =>
                                                            setProductForm({
                                                                ...productForm,
                                                                price: e.target.value
                                                            })
                                                        }
                                                        required
                                                        className={inputClass}
                                                    />
                                                </label>

                                                <label className="block text-sm font-medium">
                                                    Currency
                                                    <select
                                                        value={productForm.currency}
                                                        onChange={(e) =>
                                                            setProductForm({
                                                                ...productForm,
                                                                currency: e.target.value
                                                            })
                                                        }
                                                        className={inputClass}
                                                    >
                                                        <option value="USD">
                                                            USD ($)
                                                        </option>
                                                        <option value="EUR">
                                                            EUR (€)
                                                        </option>
                                                        <option value="GBP">
                                                            GBP (£)
                                                        </option>
                                                        <option value="BDT">
                                                            BDT (৳)
                                                        </option>
                                                    </select>
                                                </label>
                                            </div>


                                            {productForm.hasSizes ? (
                                                <div className="space-y-3">
                                                    <p className="text-sm font-medium">Available Stock by Size</p>

                                                    {productForm.sizes.map((item, index) => (
                                                        <label key={item.size} className="block text-sm font-medium">
                                                            Size {item.size}
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="1"
                                                                value={item.stockQuantity}
                                                                onChange={(e) => {
                                                                    const updatedSizes = productForm.sizes.map((item, i) =>
                                                                        i === index
                                                                            ? { ...item, stockQuantity: e.target.value }
                                                                            : item
                                                                    );

                                                                    setProductForm({
                                                                        ...productForm,
                                                                        sizes: updatedSizes
                                                                    });


                                                                }}
                                                                placeholder={`Enter stock for ${item.size}`}
                                                                required
                                                                className={inputClass}
                                                            />
                                                        </label>
                                                    ))}

                                                    <p className="text-xs text-gray-500">
                                                        Total Stock: {
                                                            productForm.sizes.reduce(
                                                                (total, item) => total + (Number(item.stockQuantity) || 0),
                                                                0
                                                            )
                                                        }
                                                    </p>
                                                </div>
                                            ) : (
                                                <label className="block text-sm font-medium">
                                                    Stock Quantity
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="1"
                                                        value={productForm.stockQuantity}
                                                        onChange={(e) =>
                                                            setProductForm({
                                                                ...productForm,
                                                                stockQuantity: e.target.value
                                                            })
                                                        }
                                                        placeholder="Enter available quantity"
                                                        required
                                                        className={inputClass}
                                                    />
                                                    <span className="mt-1 block text-xs text-gray-500">
                                                        Enter the total number of available products.
                                                    </span>
                                                </label>
                                            )}

                                            <label className="block text-sm font-medium">
                                                Product Image URL
                                                <input
                                                    type="url"
                                                    value={productForm.image}
                                                    onChange={(e) =>
                                                        setProductForm({
                                                            ...productForm,
                                                            image: e.target.value
                                                        })
                                                    }
                                                    placeholder="https://example.com/product.jpg"
                                                    required
                                                    className={inputClass}
                                                />
                                            </label>

                                            {productForm.image && (
                                                <div>
                                                    <p className="mb-2 text-sm font-medium">
                                                        Image Preview
                                                    </p>

                                                    <img
                                                        src={productForm.image}
                                                        alt="Product preview"
                                                        className="h-40 w-40 rounded-md border border-gray-200 object-cover"
                                                        onError={(e) => {
                                                            e.currentTarget.style.display = "none";
                                                        }}
                                                        onLoad={(e) => {
                                                            e.currentTarget.style.display = "block";
                                                        }}
                                                    />
                                                </div>
                                            )}

                                            <div className="flex flex-wrap gap-2">
                                                <button
                                                    type="submit"
                                                    disabled={productSaving}
                                                    className={buttonClass}
                                                >
                                                    {productSaving
                                                        ? "Saving..."
                                                        : editingProductId
                                                            ? "Update Product"
                                                            : "Add Product"}
                                                </button>

                                                {editingProductId && (
                                                    <button
                                                        type="button"
                                                        onClick={cancelProductEdit}
                                                        className={secondaryButtonClass}
                                                    >
                                                        Cancel Edit
                                                    </button>
                                                )}
                                            </div>
                                        </form>
                                    </div>

                                    <div className="mt-6 rounded-lg border border-gray-200 p-6">
                                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                                            <div>
                                                <h2 className="text-xl font-semibold">
                                                    All Products
                                                </h2>

                                                <p className="mt-1 text-sm text-gray-500">
                                                    View, edit or delete products.
                                                </p>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    loadProducts().catch((err) =>
                                                        setError(err.message)
                                                    )
                                                }
                                                className={secondaryButtonClass}
                                            >
                                                Refresh Products
                                            </button>
                                        </div>

                                        <p className="mb-4 text-sm text-gray-500">
                                            Total Products: {products.length}
                                        </p>

                                        {products.length === 0 ? (
                                            <p className="py-8 text-center text-gray-500">
                                                No products found.
                                            </p>
                                        ) : (
                                            <div className="overflow-x-auto">
                                                <table className="w-full min-w-[950px] text-left text-sm">
                                                    <thead className="border-b border-gray-200 bg-gray-50">
                                                        <tr>
                                                            <th className="px-4 py-3">
                                                                Product
                                                            </th>
                                                            <th className="px-4 py-3">
                                                                Category
                                                            </th>
                                                            <th className="px-4 py-3">
                                                                Price
                                                            </th>
                                                            <th className="px-4 py-3">
                                                                Available Stock
                                                            </th>
                                                            <th className="px-4 py-3">
                                                                Sold Quantity
                                                            </th>
                                                            <th className="px-4 py-3">
                                                                Actions
                                                            </th>
                                                        </tr>
                                                    </thead>

                                                    <tbody className="divide-y divide-gray-100">
                                                        {products.map((product) => (
                                                            <tr key={product._id}>
                                                                <td className="px-4 py-3">
                                                                    <div className="flex items-center gap-3">
                                                                        <img
                                                                            src={product.image}
                                                                            alt={product.name}
                                                                            className="h-14 w-14 rounded object-cover"
                                                                        />

                                                                        <div>
                                                                            <p className="font-medium">
                                                                                {product.name}
                                                                            </p>

                                                                            <p className="mt-1 max-w-xs truncate text-xs text-gray-500">
                                                                                {product.description}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                </td>

                                                                <td className="px-4 py-3">
                                                                    {product.category}
                                                                </td>

                                                                <td className="whitespace-nowrap px-4 py-3">
                                                                    {product.currency === "BDT"
                                                                        ? "৳"
                                                                        : product.currency === "EUR"
                                                                            ? "€"
                                                                            : product.currency === "GBP"
                                                                                ? "£"
                                                                                : "$"}
                                                                    {product.price}
                                                                </td>


                                                                <td className="px-4 py-3">
                                                                    <div className="flex flex-col gap-3">

                                                                        {/* Total Stock */}
                                                                        <span className="font-semibold">
                                                                            {product.stockQuantity ?? 0} pcs Total
                                                                        </span>

                                                                        {/* Size Wise Stock */}
                                                                        {product.sizes?.length > 0 && (
                                                                            <div>
                                                                                <p className="mb-2 text-xs font-medium text-gray-500">
                                                                                    Available by Size
                                                                                </p>

                                                                                <div className="flex flex-wrap gap-1.5">
                                                                                    {product.sizes.map((item) => (
                                                                                        <span
                                                                                            key={item.size}
                                                                                            className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${item.stockQuantity === 0
                                                                                                ? "bg-red-100 text-red-700"
                                                                                                : item.stockQuantity <= 2
                                                                                                    ? "bg-yellow-100 text-yellow-700"
                                                                                                    : "bg-green-100 text-green-700"
                                                                                                }`}
                                                                                        >
                                                                                            {item.size}: {item.stockQuantity}
                                                                                        </span>
                                                                                    ))}
                                                                                </div>
                                                                            </div>
                                                                        )}

                                                                        {/* Stock Status */}
                                                                        <span
                                                                            className={`w-fit rounded-full px-2.5 py-1 text-xs font-medium ${(product.stockQuantity ?? 0) === 0
                                                                                ? "bg-red-100 text-red-700"
                                                                                : (product.stockQuantity ?? 0) <= 5
                                                                                    ? "bg-yellow-100 text-yellow-700"
                                                                                    : "bg-green-100 text-green-700"
                                                                                }`}
                                                                        >
                                                                            {(product.stockQuantity ?? 0) === 0
                                                                                ? "Out of Stock"
                                                                                : (product.stockQuantity ?? 0) <= 5
                                                                                    ? "Low Stock"
                                                                                    : "In Stock"}
                                                                        </span>

                                                                    </div>
                                                                </td>


                                                                <td className="px-4 py-3">
                                                                    {product.soldQuantity ?? 0} pcs
                                                                </td>

                                                                <td className="px-4 py-3">
                                                                    <div className="flex gap-2">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                editProduct(product)
                                                                            }
                                                                            className={secondaryButtonClass}
                                                                        >
                                                                            Edit
                                                                        </button>

                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                removeProduct(product)
                                                                            }
                                                                            className={deleteButtonClass}
                                                                        >
                                                                            Delete
                                                                        </button>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}

                            {!(isModerator || isAdmin) && (
                                <div className="mt-6 rounded-lg border border-gray-200 p-6">
                                    <p className="text-sm text-gray-600">
                                        No additional dashboard features are available for your current role.
                                    </p>
                                </div>
                            )}
                        </section>
                    ))}
                {editingUser && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

                        <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">

                            <div className="mb-6 flex items-center justify-between">
                                <div>
                                    <h2 className="text-xl font-bold">
                                        Edit User
                                    </h2>

                                    <p className="mt-1 text-sm text-gray-500">
                                        Update registered user information.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setEditingUser(null)}
                                    disabled={userEditSaving}
                                    className="text-2xl text-gray-500 hover:text-red-600"
                                >
                                    &times;
                                </button>
                            </div>

                            <form
                                onSubmit={updateUserInformation}
                                className="space-y-5"
                            >

                                <div>
                                    <label className="block text-sm font-medium">
                                        Full Name
                                    </label>

                                    <input
                                        type="text"
                                        value={editUserForm.name}
                                        onChange={(event) =>
                                            setEditUserForm((previous) => ({
                                                ...previous,
                                                name: event.target.value
                                            }))
                                        }
                                        placeholder="Enter full name"
                                        required
                                        className={inputClass}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium">
                                        Email Address
                                    </label>

                                    <input
                                        type="email"
                                        value={editUserForm.email}
                                        onChange={(event) =>
                                            setEditUserForm((previous) => ({
                                                ...previous,
                                                email: event.target.value
                                            }))
                                        }
                                        placeholder="Enter email address"
                                        required
                                        className={inputClass}
                                    />
                                </div>

                                <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">

                                    <button
                                        type="button"
                                        onClick={() => setEditingUser(null)}
                                        disabled={userEditSaving}
                                        className={secondaryButtonClass}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        disabled={userEditSaving}
                                        className={buttonClass}
                                    >
                                        {userEditSaving
                                            ? "Saving..."
                                            : "Save Changes"}
                                    </button>

                                </div>

                            </form>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Dashboard;