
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
                throw new Error(
                    data.message || "Failed to load orders"
                );
            }

            setOrders(data.orders || []);
        } catch (err) {
            setError(err.message || "Something went wrong");
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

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
                    body: JSON.stringify({ orderStatus })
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
            <div className="py-16 text-center text-gray-500">
                Loading orders...
            </div>
        );
    }

    return (
        <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-semibold text-gray-900">
                        Order Management
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        View and manage customer orders.
                    </p>
                </div>

                <button
                    onClick={loadOrders}
                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50"
                >
                    Refresh Orders
                </button>
            </div>

            {error && (
                <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border bg-white p-5">
                    <p className="text-sm text-gray-500">Total Orders</p>
                    <h3 className="mt-2 text-2xl font-bold">
                        {orders.length}
                    </h3>
                </div>

                <div className="rounded-xl border bg-white p-5">
                    <p className="text-sm text-gray-500">Pending Orders</p>
                    <h3 className="mt-2 text-2xl font-bold">
                        {orders.filter(
                            order => order.orderStatus === "Pending"
                        ).length}
                    </h3>
                </div>

                <div className="rounded-xl border bg-white p-5">
                    <p className="text-sm text-gray-500">Delivered Orders</p>
                    <h3 className="mt-2 text-2xl font-bold">
                        {orders.filter(
                            order => order.orderStatus === "Delivered"
                        ).length}
                    </h3>
                </div>
            </div>

            {orders.length === 0 ? (
                <div className="rounded-xl border bg-white py-16 text-center">
                    <h3 className="text-lg font-semibold text-gray-700">
                        No Orders Found
                    </h3>
                    <p className="mt-2 text-sm text-gray-500">
                        Customer orders will appear here.
                    </p>
                </div>
            ) : (
                <div className="space-y-5">
                    {orders.map(order => (
                        <div
                            key={order._id}
                            className="overflow-hidden rounded-xl border bg-white shadow-sm"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-gray-50 p-5">
                                <div>
                                    <p className="text-xs text-gray-500">
                                        ORDER ID
                                    </p>
                                    <p className="mt-1 break-all font-semibold">
                                        #{order._id}
                                    </p>
                                    <p className="mt-1 text-xs text-gray-500">
                                        {formatDate(order.createdAt)}
                                    </p>
                                </div>

                                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusColor(order.orderStatus)}`}>
                                    {order.orderStatus}
                                </span>
                            </div>

                            <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-2">
                                <div>
                                    <h3 className="mb-3 font-semibold">
                                        Customer Information
                                    </h3>

                                    <div className="space-y-2 text-sm text-gray-600">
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

                                <div>
                                    <h3 className="mb-3 font-semibold">
                                        Payment Information
                                    </h3>

                                    <div className="space-y-2 text-sm text-gray-600">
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
                                                    <label className="mb-1 block text-xs font-medium text-gray-500">
                                                        Update COD Payment
                                                    </label>

                                                    <select
                                                        disabled={updatingId === order._id}
                                                        defaultValue=""
                                                        onChange={e => {
                                                            if (e.target.value) {
                                                                updatePaymentStatus(
                                                                    order._id,
                                                                    e.target.value
                                                                );
                                                                e.target.value = "";
                                                            }
                                                        }}
                                                        className="w-full rounded-lg border px-3 py-2 text-sm"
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

                            <div className="border-t p-5">
                                <h3 className="mb-3 font-semibold">
                                    Ordered Products
                                </h3>

                                <div className="space-y-3">
                                    {(order.items || []).map((item, index) => (
                                        <div
                                            key={item._id || index}
                                            className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gray-50 p-3"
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
                                                    <p className="font-medium text-gray-800">
                                                        {item.name}
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        {item.size
                                                            ? `Size: ${item.size} | `
                                                            : ""}
                                                        Quantity: {item.quantity}
                                                    </p>
                                                </div>
                                            </div>

                                            <p className="font-semibold">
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

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-gray-50 p-5">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-gray-500">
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
                                        className="rounded-lg border bg-white px-3 py-2 text-sm"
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
                                    <p className="text-sm text-gray-500">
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
