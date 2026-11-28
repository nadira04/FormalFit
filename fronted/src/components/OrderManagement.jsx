
import React, { useCallback, useEffect, useState } from "react";

const API_URL = (
    import.meta.env.VITE_API_URL || "https://formalfit.onrender.com"
).replace(/\/$/, "");

const statusOptions = [
    "Pending",
    "Processing",
    "Shipped",
    "Delivered",
    "Cancelled"
];

const formatDate = (date) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleString("en-BD", {
        dateStyle: "medium",
        timeStyle: "short"
    });
};

const getStatusColor = (status) => {
    const colors = {
        Pending: "bg-yellow-100 text-yellow-700",
        Processing: "bg-blue-100 text-blue-700",
        Shipped: "bg-purple-100 text-purple-700",
        Delivered: "bg-green-100 text-green-700",
        Cancelled: "bg-red-100 text-red-700",
        Paid: "bg-green-100 text-green-700",
        Failed: "bg-red-100 text-red-700",
        Refunded: "bg-gray-100 text-gray-700"
    };

    return colors[status] || "bg-gray-100 text-gray-700";
};

const OrderManagement = () => {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [updatingId, setUpdatingId] = useState(null);

    const token = localStorage.getItem("token");

    const loadOrders = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(`${API_URL}/api/orders`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to load orders");
            }

            setOrders(Array.isArray(data) ? data : data.orders || []);
        } catch (err) {
            setError(err.message || "Something went wrong");
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    // Update order status
    const updateOrderStatus = async (orderId, orderStatus) => {
        try {
            setUpdatingId(orderId);
            setError("");

            const response = await fetch(
                `${API_URL}/api/orders/${orderId}/status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        status: orderStatus
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to update order status"
                );
            }

            await loadOrders();
            alert("Order status updated successfully!");
        } catch (err) {
            setError(err.message);
        } finally {
            setUpdatingId(null);
        }
    };

    // Update COD payment status
    const updatePaymentStatus = async (orderId, paymentStatus) => {
        try {
            setUpdatingId(orderId);
            setError("");

            const response = await fetch(
                `${API_URL}/api/orders/${orderId}/payment`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ paymentStatus })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to update payment status"
                );
            }

            await loadOrders();
            alert("Payment status updated successfully!");
        } catch (err) {
            setError(err.message);
        } finally {
            setUpdatingId(null);
        }
    };

    if (loading) {
        return (
            <div className="py-16 text-center text-gray-600">
                Loading orders...
            </div>
        );
    }

    return (
        <section className="space-y-6">

            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-semibold text-gray-900">
                        Order Management
                    </h2>
                    <p className="mt-1 text-sm text-gray-700">
                        View and manage customer orders.
                    </p>
                </div>

                <button
                    onClick={loadOrders}
                    className="rounded-lg border border-gray-400 px-4 py-2 text-sm font-medium hover:bg-gray-100"
                >
                    Refresh Orders
                </button>
            </div>

            {/* Error */}
            {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* Order Statistics */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-gray-300 bg-white p-5 shadow-sm">
                    <p className="text-sm text-gray-700">Total Orders</p>
                    <h3 className="mt-2 text-2xl font-bold text-gray-900">
                        {orders.length}
                    </h3>
                </div>

                <div className="rounded-xl border border-gray-300 bg-white p-5 shadow-sm">
                    <p className="text-sm text-gray-700">Pending Orders</p>
                    <h3 className="mt-2 text-2xl font-bold text-gray-900">
                        {orders.filter(
                            order => order.orderStatus === "Pending"
                        ).length}
                    </h3>
                </div>

                <div className="rounded-xl border border-gray-300 bg-white p-5 shadow-sm">
                    <p className="text-sm text-gray-700">Delivered Orders</p>
                    <h3 className="mt-2 text-2xl font-bold text-gray-900">
                        {orders.filter(
                            order => order.orderStatus === "Delivered"
                        ).length}
                    </h3>
                </div>
            </div>

            {/* Orders List */}
            {orders.length === 0 ? (
                <div className="rounded-xl border bg-white py-16 text-center">
                    <h3 className="text-lg font-semibold text-gray-800">
                        No Orders Found
                    </h3>
                    <p className="mt-2 text-sm text-gray-600">
                        Customer orders will appear here.
                    </p>
                </div>
            ) : (
                <div className="space-y-6">
                    {orders.map(order => (
                        <div
                            key={order._id}
                            className="overflow-hidden rounded-xl border border-gray-400 bg-white shadow-md"
                        >

                            {/* Order ID Header */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-400 bg-gray-200 p-5">
                                <div>
                                    <p className="text-xs font-semibold text-gray-800">
                                        ORDER ID
                                    </p>

                                    <p className="mt-1 break-all font-semibold text-gray-950">
                                        #{order._id}
                                    </p>

                                    <p className="mt-1 text-xs text-gray-700">
                                        {formatDate(order.createdAt)}
                                    </p>
                                </div>

                                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusColor(order.orderStatus)}`}>
                                    {order.orderStatus}
                                </span>
                            </div>

                            {/* Customer and Payment Information */}
                            <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-2">

                                {/* Customer Information */}
                                <div>
                                    <h3 className="mb-3 font-semibold text-gray-900">
                                        Customer Information
                                    </h3>

                                    <div className="space-y-2 text-sm text-gray-700">
                                        <p>
                                            <strong>Name:</strong>{" "}
                                            {order.delivery?.fullName || "N/A"}
                                        </p>

                                        <p>
                                            <strong>Email:</strong>{" "}
                                            {order.delivery?.email || "N/A"}
                                        </p>

                                        <p>
                                            <strong>Phone:</strong>{" "}
                                            {order.delivery?.phone || "N/A"}
                                        </p>

                                        <p>
                                            <strong>Address:</strong>{" "}
                                            {[
                                                order.delivery?.address,
                                                order.delivery?.city,
                                                order.delivery?.postalCode,
                                                order.delivery?.country
                                            ].filter(Boolean).join(", ") || "N/A"}
                                        </p>
                                    </div>
                                </div>

                                {/* Payment Information */}
                                <div>
                                    <h3 className="mb-3 font-semibold text-gray-900">
                                        Payment Information
                                    </h3>

                                    <div className="space-y-2 text-sm text-gray-700">
                                        <p>
                                            <strong>Method:</strong>{" "}
                                            {order.paymentMethod}
                                        </p>

                                        <p>
                                            <strong>Payment Status:</strong>{" "}
                                            <span className={`rounded-full px-2 py-1 text-xs font-semibold ${getStatusColor(order.paymentStatus)}`}>
                                                {order.paymentStatus}
                                            </span>
                                        </p>

                                        <p>
                                            <strong>Total:</strong>{" "}
                                            {order.currency}{" "}
                                            {Number(order.totalAmount || 0).toFixed(2)}
                                        </p>

                                        {order.paymentMethod === "COD" &&
                                            order.paymentStatus === "Pending" && (
                                                <div className="pt-2">
                                                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                                                        Update COD Payment
                                                    </label>

                                                    <select
                                                        disabled={updatingId === order._id}
                                                        defaultValue=""
                                                        onChange={e => {
                                                            const value = e.target.value;

                                                            if (value) {
                                                                updatePaymentStatus(
                                                                    order._id,
                                                                    value
                                                                );
                                                                e.target.value = "";
                                                            }
                                                        }}
                                                        className="w-full rounded-lg border border-gray-400 bg-white px-3 py-2 text-sm text-gray-800"
                                                    >
                                                        <option value="" disabled>
                                                            Select payment status
                                                        </option>

                                                        <option value="Paid">
                                                            Paid
                                                        </option>

                                                        <option value="Failed">
                                                            Failed
                                                        </option>
                                                    </select>
                                                </div>
                                            )}
                                    </div>
                                </div>
                            </div>

                            {/* Ordered Products */}
                            <div className="border-t border-gray-300 p-5">
                                <h3 className="mb-3 font-semibold text-gray-900">
                                    Ordered Products
                                </h3>

                                <div className="space-y-3">
                                    {(order.items || []).map((item, index) => (
                                        <div
                                            key={item._id || index}
                                            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-100 p-3"
                                        >
                                            <div className="flex items-center gap-3">
                                                {item.image && (
                                                    <img
                                                        src={item.image}
                                                        alt={item.name}
                                                        className="h-14 w-14 rounded-lg object-cover"
                                                    />
                                                )}

                                                <div>
                                                    <p className="font-medium text-gray-900">
                                                        {item.name}
                                                    </p>

                                                    <p className="text-xs text-gray-700">
                                                        {item.size
                                                            ? `Size: ${item.size} | `
                                                            : ""}
                                                        Quantity: {item.quantity}
                                                    </p>
                                                </div>
                                            </div>

                                            <p className="font-semibold text-gray-900">
                                                {item.currency}{" "}
                                                {(
                                                    Number(item.price || 0) *
                                                    Number(item.quantity || 0)
                                                ).toFixed(2)}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Update Order Status */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-400 bg-gray-200 p-5">
                                <div>
                                    <label className="mb-2 block text-xs font-semibold text-gray-800">
                                        Update Order Status
                                    </label>

                                    <select
                                        value={order.orderStatus}
                                        disabled={
                                            updatingId === order._id ||
                                            order.orderStatus === "Cancelled"
                                        }
                                        onChange={e =>
                                            updateOrderStatus(
                                                order._id,
                                                e.target.value
                                            )
                                        }
                                        className="rounded-lg border border-gray-500 bg-white px-3 py-2 text-sm font-medium text-gray-900 focus:border-gray-800 focus:outline-none focus:ring-1 focus:ring-gray-500"
                                    >
                                        {statusOptions.map(status => (
                                            <option
                                                key={status}
                                                value={status}
                                            >
                                                {status}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {updatingId === order._id && (
                                    <p className="text-sm font-medium text-gray-800">
                                        Updating...
                                    </p>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
};

export default OrderManagement;
