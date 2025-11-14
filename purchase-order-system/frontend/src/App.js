import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

// Helper utilities
const formatDate = (dateString) =>
  new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);

// Derive a simple status from dates
const deriveStatus = (order) => {
  const today = new Date();
  const delivery = new Date(order.delivery_date);

  if (delivery < today) return 'Delivered';
  if (delivery.toDateString() === today.toDateString()) return 'Delivering';
  return 'Scheduled';
};

const statusStyles = {
  Delivered: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  Delivering: 'bg-blue-50 text-blue-700 ring-1 ring-blue-100',
  Scheduled: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
};

// Toast component
const Toast = ({ message, onClose }) => {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;

  return (
    <div className="fixed top-4 right-4 z-50">
      <div className="rounded-lg bg-gray-900 text-white px-4 py-3 shadow-lg flex items-center gap-2 text-sm">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold">
          ✓
        </span>
        <span>{message}</span>
      </div>
    </div>
  );
};

// Delete confirmation modal
const DeleteModal = ({ open, order, onCancel, onConfirm }) => {
  if (!open || !order) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center px-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-sm"
        onClick={onCancel}
      />
      {/* Dialog */}
      <div className="relative z-50 w-full max-w-md rounded-2xl bg-white p-6 shadow-xl transform transition-all">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Delete purchase order?
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              This action cannot be undone. The following order will be
              permanently deleted:
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm">
          <div className="font-medium text-gray-900">
            {order.item_name} (#{order.id})
          </div>
          <div className="mt-1 text-gray-600 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              Qty: <span className="font-medium">{order.quantity}</span>
            </span>
            <span>
              Total:{' '}
              <span className="font-semibold">
                {formatCurrency(order.total_price)}
              </span>
            </span>
          </div>
          <div className="mt-1 text-gray-500 text-xs">
            Order: {formatDate(order.order_date)} · Delivery:{' '}
            {formatDate(order.delivery_date)}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="inline-flex items-center justify-center rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1 transition-colors"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
};

// Slide-out detail panel
const DetailPanel = ({ order, open, onClose }) => {
  const panelRef = useRef(null);

  // ESC to close + body scroll lock
  useEffect(() => {
    if (!open) {
      document.body.classList.remove('overflow-hidden');
      return;
    }

    document.body.classList.add('overflow-hidden');

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.classList.remove('overflow-hidden');
    };
  }, [open, onClose]);

  if (!open || !order) return null;

  const status = deriveStatus(order);
  const statusClass = statusStyles[status];

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-30 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
      />
      {/* Panel */}
      <div
        ref={panelRef}
        className="fixed inset-y-0 right-0 z-40 w-full max-w-md bg-white shadow-2xl transform transition-transform duration-300 ease-out"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-sm font-medium text-gray-500">
              Purchase Order
            </h2>
            <p className="text-base font-semibold text-gray-900">
              {order.item_name}
            </p>
          </div>
          <button
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-gray-100 text-gray-500"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="h-full overflow-y-auto px-5 pb-6 pt-4 space-y-6">
          {/* Status */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Status
            </h3>
            <div className="mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium shadow-sm bg-white border border-gray-100">
              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusClass}`}>
                {status}
              </span>
              <span className="text-gray-500">
                Total: {formatCurrency(order.total_price)}
              </span>
            </div>
          </section>

          {/* Dates */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Timeline
            </h3>
            <dl className="mt-2 grid grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-3">
                <dt className="text-xs text-gray-500">Order Date</dt>
                <dd className="mt-1 font-medium text-gray-900">
                  {formatDate(order.order_date)}
                </dd>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-3">
                <dt className="text-xs text-gray-500">Delivery Date</dt>
                <dd className="mt-1 font-medium text-gray-900">
                  {formatDate(order.delivery_date)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Quantities */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Line Item
            </h3>
            <dl className="mt-2 grid grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl border border-gray-100 bg-white px-3 py-3">
                <dt className="text-xs text-gray-500">Quantity</dt>
                <dd className="mt-1 font-semibold text-gray-900">
                  {order.quantity}
                </dd>
              </div>
              <div className="rounded-xl border border-gray-100 bg-white px-3 py-3">
                <dt className="text-xs text-gray-500">Unit Price</dt>
                <dd className="mt-1 font-medium text-gray-900">
                  {formatCurrency(order.unit_price)}
                </dd>
              </div>
              <div className="rounded-xl border border-gray-100 bg-white px-3 py-3">
                <dt className="text-xs text-gray-500">Total</dt>
                <dd className="mt-1 font-semibold text-gray-900">
                  {formatCurrency(order.total_price)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Notes placeholder (since backend has no extra fields yet) */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Notes
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              No additional notes recorded for this order. You can extend the
              backend schema later to store description, vendor, shipping
              address, and internal comments.
            </p>
          </section>
        </div>
      </div>
    </>
  );
};

// Card with swipe-to-delete behavior
const PurchaseOrderCard = ({
  order,
  onClick,
  onSwipeToDelete,
}) => {
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef(null);
  const cardRef = useRef(null);

  const handlePointerDown = (e) => {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    startXRef.current = clientX;
    setIsDragging(true);
  };

  const handlePointerMove = (e) => {
    if (!isDragging || startXRef.current == null) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const deltaX = clientX - startXRef.current;
    // Only allow swipe left
    if (deltaX < 0) {
      setDragX(deltaX);
    }
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);

    const width = cardRef.current?.offsetWidth || 0;
    const threshold = width * 0.5; // 50% of card width
    if (Math.abs(dragX) > threshold) {
      // Trigger delete flow
      onSwipeToDelete(order);
    }
    // Reset position
    setDragX(0);
  };

  const status = deriveStatus(order);
  const statusClass = statusStyles[status];

  return (
    <div
      ref={cardRef}
      className="relative"
      onClick={(e) => {
        // avoid click when user is dragging
        if (!isDragging && Math.abs(dragX) < 10) {
          onClick(order);
        }
      }}
    >
      {/* Red background delete hint */}
      <div className="absolute inset-0 rounded-2xl bg-red-50 flex items-center justify-end pr-6 pointer-events-none">
        <div className="flex items-center gap-2 text-red-600">
          <span className="text-sm font-medium">Delete</span>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-100">
            🗑️
          </span>
        </div>
      </div>

      {/* Foreground card */}
      <div
        className="relative rounded-2xl bg-white shadow-sm ring-1 ring-transparent hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
        style={{
          transform: `translateX(${dragX}px)`,
          touchAction: 'pan-y',
        }}
        role="button"
        tabIndex={0}
        aria-label={`Purchase order ${order.id} for ${order.item_name}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick(order);
          }
        }}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onMouseLeave={() => {
          if (isDragging) {
            setIsDragging(false);
            setDragX(0);
          }
        }}
        onTouchStart={handlePointerDown}
        onTouchMove={handlePointerMove}
        onTouchEnd={handlePointerUp}
      >
        <div className="flex flex-col gap-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-gray-900 line-clamp-1">
                {order.item_name}
              </h3>
              <p className="mt-0.5 text-xs text-gray-500">
                Order #{order.id}
              </p>
            </div>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusClass}`}
            >
              {status}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="text-gray-500">Order</div>
              <div className="font-medium text-gray-900">
                {formatDate(order.order_date)}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-gray-500">Delivery</div>
              <div className="font-medium text-gray-900">
                {formatDate(order.delivery_date)}
              </div>
            </div>
            <div className="space-y-1 text-right">
              <div className="text-gray-500">Total</div>
              <div className="font-semibold text-gray-900">
                {formatCurrency(order.total_price)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-3 text-xs">
            <div className="text-gray-500">
              Qty{' '}
              <span className="font-medium text-gray-900">
                {order.quantity}
              </span>{' '}
              · Unit{' '}
              <span className="font-medium text-gray-900">
                {formatCurrency(order.unit_price)}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-blue-600 font-medium">
              <span>View details</span>
              <span>↗</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

function App() {
  const [orders, setOrders] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState(null);

  // Cursor-based pagination state
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  // Search + debounce
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Sort
  const [sortBy, setSortBy] = useState('id');
  const [sortDir, setSortDir] = useState('asc');

  // Keyboard navigation
  const [focusedIndex, setFocusedIndex] = useState(0);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    item_name: '',
    order_date: '',
    delivery_date: '',
    quantity: '',
    unit_price: '',
  });

  // Detail panel
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);

  // Delete flow
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Toast
  const [toastMessage, setToastMessage] = useState('');

  // Virtualization
  const scrollContainerRef = useRef(null);
  const [scrollTop, setScrollTop] = useState(0);
  const averageCardHeight = 160; // px, rough for virtualization window

  // Infinite scroll sentinel
  const sentinelRef = useRef(null);

  // Pagination refs to avoid effect loops
  const cursorRef = useRef(null);
  const hasMoreRef = useRef(true);
  const inFlightRef = useRef(false);

  // Fetch one page via cursor
  const fetchPage = useCallback(
    async (opts = { initial: false }) => {
      // Don’t start another request while one is running
      if (inFlightRef.current) return;

      if (!opts.initial && !hasMoreRef.current) return;

      inFlightRef.current = true;

      try {
        if (opts.initial) {
          setInitialLoading(true);
          setError(null);
        } else {
          setIsFetchingMore(true);
        }

        const params = {
          limit: 50,
          sort_by: sortBy,
          sort_dir: sortDir,
        };

        if (debouncedSearch) {
          params.search = debouncedSearch;
        }

        if (!opts.initial && cursorRef.current != null) {
          params.cursor = cursorRef.current;
        }

        const res = await axios.get(
          `${API_URL}/api/purchase-orders/cursor`,
          { params }
        );

        const { items, next_cursor, has_more } = res.data;

        setOrders((prev) =>
          opts.initial ? items : [...prev, ...items]
        );

        // Update refs (for logic)…
        cursorRef.current = next_cursor;
        hasMoreRef.current = has_more;
        // …and state (for UI)
        setCursor(next_cursor);
        setHasMore(has_more);
        setFocusedIndex(0);
      } catch (err) {
        console.error(err);
        setError('Failed to fetch purchase orders');
      } finally {
        inFlightRef.current = false;
        setInitialLoading(false);
        setIsFetchingMore(false);
      }
    },
    [debouncedSearch, sortBy, sortDir] // ❗ no cursor/hasMore here
  );

  // Initial load
  useEffect(() => {
    // When search/sort changes, reset pagination refs & state
    cursorRef.current = null;
    hasMoreRef.current = true;
    setCursor(null);
    setHasMore(true);

    fetchPage({ initial: true });
  }, [fetchPage, debouncedSearch, sortBy, sortDir, cursorRef, hasMoreRef]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Intersection observer for infinite scroll
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && !isFetchingMore && hasMore) {
          fetchPage({ initial: false });
        }
      },
      {
        root: scrollContainerRef.current,
        rootMargin: '200px',
        threshold: 0.1,
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [fetchPage, hasMore, isFetchingMore]);

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e) => {
      if (!orders.length) return;
      if (document.activeElement.tagName === 'INPUT' ||
        document.activeElement.tagName === 'TEXTAREA') {
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((idx) =>
          Math.min(idx + 1, orders.length - 1)
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((idx) => Math.max(idx - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const order = orders[focusedIndex];
        if (order) handleCardClick(order);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        const order = orders[focusedIndex];
        if (order) handleSwipeToDelete(order);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [orders, focusedIndex]);

  // Scroll handler for virtualization
  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    setScrollTop(scrollContainerRef.current.scrollTop);
  };

  // Compute visible virtual window
  const visibleCount = 30; // approximate number of cards to render
  const startIndex = Math.max(
    0,
    Math.floor(scrollTop / averageCardHeight) - 10
  );
  const endIndex = Math.min(
    orders.length,
    startIndex + visibleCount
  );
  const visibleOrders = orders.slice(startIndex, endIndex);

  // Form handlers
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/api/purchase-orders`, {
        ...formData,
        quantity: parseInt(formData.quantity, 10),
        unit_price: parseFloat(formData.unit_price),
      });
      setFormData({
        item_name: '',
        order_date: '',
        delivery_date: '',
        quantity: '',
        unit_price: '',
      });
      setShowForm(false);
      // Reload from scratch to keep cursor state accurate
      setCursor(null);
      setHasMore(true);
      fetchPage({ initial: true });
      setToastMessage('Purchase order created successfully');
    } catch (err) {
      console.error(err);
      setError('Failed to create purchase order');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    // optimistic remove
    const removed = deleteTarget;
    setOrders((prev) => prev.filter((o) => o.id !== removed.id));
    setDeleteModalOpen(false);
    setDeleteTarget(null);
    setToastMessage('Purchase order deleted');

    try {
      await axios.delete(
        `${API_URL}/api/purchase-orders/${removed.id}`
      );
      // success – nothing more to do
    } catch (err) {
      console.error(err);
      setError('Failed to delete purchase order (restored)');
      // rollback
      setOrders((prev) => [...prev, removed].sort((a, b) => a.id - b.id));
    }
  };

  const handleSwipeToDelete = (order) => {
    setDeleteTarget(order);
    setDeleteModalOpen(true);
  };

  const handleCardClick = (order) => {
    setSelectedOrder(order);
    setPanelOpen(true);
  };

  const handleClosePanel = () => {
    setPanelOpen(false);
    setSelectedOrder(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      {/* Toast */}
      <Toast
        message={toastMessage}
        onClose={() => setToastMessage('')}
      />

      {/* Delete modal */}
      <DeleteModal
        open={deleteModalOpen}
        order={deleteTarget}
        onCancel={() => {
          setDeleteModalOpen(false);
          setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
      />

      {/* Detail slide-out */}
      <DetailPanel
        order={selectedOrder}
        open={panelOpen}
        onClose={handleClosePanel}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 tracking-tight">
              Purchase Orders
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              High-performance order management with infinite scroll,
              swipe actions and detailed insights.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by item name…"
                className="w-48 md:w-64 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                aria-label="Search purchase orders by item name"
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-xs text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                aria-label="Sort purchase orders"
              >
                <option value="id">Newest</option>
                <option value="order_date">Order date</option>
                <option value="delivery_date">Delivery date</option>
                <option value="total_price">Total price</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                }
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 bg-white text-xs text-gray-600 hover:bg-gray-50"
                aria-label={`Sort direction ${sortDir === 'asc' ? 'ascending' : 'descending'}`}
              >
                {sortDir === 'asc' ? '⬆' : '⬇'}
              </button>
            </div>

            <button
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 transition-colors"
            >
              <span className="text-lg">＋</span>
              <span>{showForm ? 'Cancel' : 'New Purchase Order'}</span>
            </button>
          </div>
        </div>


        {/* Error banner */}
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Create form */}
        {showForm && (
          <div className="mb-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-100">
            <h2 className="text-base font-semibold text-gray-900">
              Create Purchase Order
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Fill in the details below to create a new purchase order.
            </p>
            <form
              onSubmit={handleSubmit}
              className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Item Name
                </label>
                <input
                  type="text"
                  name="item_name"
                  value={formData.item_name}
                  onChange={handleInputChange}
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Quantity
                </label>
                <input
                  type="number"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleInputChange}
                  required
                  min="1"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Unit Price
                </label>
                <input
                  type="number"
                  name="unit_price"
                  value={formData.unit_price}
                  onChange={handleInputChange}
                  required
                  step="0.01"
                  min="0"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Order Date
                </label>
                <input
                  type="date"
                  name="order_date"
                  value={formData.order_date}
                  onChange={handleInputChange}
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Delivery Date
                </label>
                <input
                  type="date"
                  name="delivery_date"
                  value={formData.delivery_date}
                  onChange={handleInputChange}
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div className="md:col-span-2 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
                >
                  Create Order
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Main list */}
        {initialLoading ? (
          <div
            ref={scrollContainerRef}
            className="relative rounded-2xl"
            style={{
              maxHeight: 'calc(100vh - 260px)',
              overflowY: 'auto',
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-4 animate-pulse"
                >
                  <div className="h-4 w-2/3 bg-gray-200 rounded mb-2" />
                  <div className="h-3 w-1/3 bg-gray-200 rounded mb-4" />
                  <div className="h-3 w-full bg-gray-200 rounded mb-2" />
                  <div className="h-3 w-5/6 bg-gray-200 rounded mb-2" />
                  <div className="h-3 w-3/4 bg-gray-200 rounded" />
                </div>
              ))}
            </div>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl bg-white px-6 py-12 text-center shadow-sm ring-1 ring-gray-100">
            <p className="text-gray-500">
              No purchase orders found. Create one to get started.
            </p>
          </div>
        ) : (
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="relative rounded-2xl bg-transparent"
            style={{
              maxHeight: 'calc(100vh - 260px)',
              overflowY: 'auto',
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
              {visibleOrders.map((order) => (
                <PurchaseOrderCard
                  key={order.id}
                  order={order}
                  onClick={handleCardClick}
                  onSwipeToDelete={handleSwipeToDelete}
                />
              ))}
            </div>

            {/* Infinite scroll loader / sentinel */}
            <div ref={sentinelRef} className="py-4 flex justify-center">
              {isFetchingMore ? (
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-gray-400 border-r-transparent" />
                  <span>Loading more orders...</span>
                </div>
              ) : !hasMore ? (
                <p className="text-xs text-gray-400">
                  You&apos;ve reached the end of the list.
                </p>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;