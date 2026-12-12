"use client";

import {
  ArrowLeft,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "@/contexts/CartContext";
import useUser from "@/hooks/use.User";
import {
  PRODUCT_DETAILS_PATH,
  saveSelectedProductDetails,
} from "@/utils/productDetailsRoute";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/utils/axiosinstance";
import axios from "axios";
import type { CheckoutGateway } from "@/components/checkout/CheckoutPaymentForm";
import SmartRecoveryBanner from "@/components/checkout/SmartRecoveryBanner";

const PRODUCT_IMAGE_FALLBACK = "/product-placeholder.svg";

type ShippingAddress = {
  id?: string;
  _id?: string;
  label?: string;
  name?: string;
  street?: string;
  city?: string;
  zip?: string;
  country?: string;
  isDefault?: boolean;
};

type AddressForm = {
  label: string;
  name: string;
  street: string;
  city: string;
  zip: string;
  country: string;
};

const EMPTY_ADDRESS_FORM: AddressForm = {
  label: "Home",
  name: "",
  street: "",
  city: "",
  zip: "",
  country: "Bangladesh",
};

const DEFAULT_CHECKOUT_PAYMENT_METHOD: CheckoutGateway = "STRIPE_CARD";

const formatPrice = (value: number | string) => {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return `৳${value}`;
  }

  return `৳${new Intl.NumberFormat("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numericValue)}`;
};

const getProductPrice = (product: any) => {
  const price = Number(product?.sale_price ?? product?.price ?? 0);
  return Number.isFinite(price) ? price : 0;
};

const getAddressOptionLabel = (address: ShippingAddress) => {
  const addressTitle = [address.label, address.name].filter(Boolean).join(" - ");
  const addressDetails = [
    address.street,
    address.city,
    address.zip,
    address.country,
  ]
    .filter(Boolean)
    .join(", ");

  return [addressTitle || "Address", addressDetails].filter(Boolean).join(", ");
};

export default function CartPage() {
  const {
    cartItems,
    cartCount,
    cartTotal,
    isReady: isCartReady,
    updateCartQuantity,
    removeFromCart,
    clearCart,
  } = useCart();
  const { user, isLoading: isUserLoading } = useUser();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [couponCode, setCouponCode] = useState("");
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [isAddressFormOpen, setIsAddressFormOpen] = useState(false);
  const [addressForm, setAddressForm] = useState<AddressForm>(EMPTY_ADDRESS_FORM);
  const [storedCouponCode, setStoredCouponCode] = useState("");
  const [error, setError] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");
  const orderCartItems = cartItems.map(({ product, quantity }) => ({
    id: product.id || product._id || product.productId || product.slug,
    title: product.title || product.name,
    quantity,
    sale_price: Number(product.sale_price ?? product.price ?? 0),
    shopId:
      product.shopId ||
      product.Shop?.id ||
      product.Shop?._id ||
      product.shop?.id ||
      product.shop?._id,
    selectedOptions: {
      pricingPlanName: product.pricingPlanName,
      size: product.selectedSize,
    },
    discount_codes: (product as any).discount_codes || [],
  }));
  const clearAppliedCoupon = () => {
    setStoredCouponCode("");
    setCouponSuccess("");
    setError("");
  };

  const continueToCheckout = () => {
    if (!isCartReady) {
      setCheckoutError("Your cart is still loading. Please try again.");
      return;
    }
    if (addresses.length === 0 || !selectedAddressId) {
      setCheckoutError("Please set your delivery address to create an order!");
      return;
    }

    setCheckoutError("");
    const params = new URLSearchParams({
      address: selectedAddressId,
      method: DEFAULT_CHECKOUT_PAYMENT_METHOD,
    });
    if (storedCouponCode) {
      params.set("coupon", storedCouponCode);
    }
    router.push(`/checkout?${params.toString()}`);
  };

  const {
    data: addresses = [],
    isLoading: areAddressesLoading,
    isError: isAddressError,
  } = useQuery({
    queryKey: ["user-addresses"],
    enabled: Boolean(user),
    queryFn: async () => {
      const response = await axiosInstance.get("/api/v1/auth/addresses");

      return Array.isArray(response.data?.addresses)
        ? (response.data.addresses as ShippingAddress[])
        : [];
    },
    staleTime: 1000 * 60,
  });

  const createAddressMutation = useMutation({
    mutationFn: async (payload: AddressForm & { isDefault: boolean }) => {
      const response = await axiosInstance.post("/api/v1/auth/addresses", payload);
      return response.data?.address as ShippingAddress | undefined;
    },
    onSuccess: async (address) => {
      const addressId = address?.id || address?._id || "";
      if (address) {
        queryClient.setQueryData<ShippingAddress[]>(
          ["user-addresses"],
          (current = []) => [
            address,
            ...current.filter(
              (item) => (item.id || item._id) !== addressId
            ),
          ]
        );
      }
      if (addressId) setSelectedAddressId(addressId);
      setAddressForm(EMPTY_ADDRESS_FORM);
      setIsAddressFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["user-addresses"] });
    },
  });

  const couponCodeApplyHandler = async () => {
    setError("");
    setCouponSuccess("");

    if (!couponCode.trim()) {
      setError("Coupon code is required!");
      return;
    }

    try {
      const res = await axios.put("/api/order/verify-coupon", {
        couponCode: couponCode.trim(),
        cart: orderCartItems,
      });

      if (res.data.valid) {
        setStoredCouponCode(couponCode.trim());
        setCouponSuccess(
          "Coupon verified. The final discount will be recalculated securely at checkout."
        );
        setCouponCode("");
      } else {
        clearAppliedCoupon();
        setError(
          res.data.message || "Coupon not valid for any items in cart."
        );
      }
    } catch (error: any) {
      clearAppliedCoupon();
      setError(
        error?.response?.data?.message || "Could not verify this coupon."
      );
    }
  };

  useEffect(() => {
    if (addresses.length === 0) {
      setSelectedAddressId("");
      return;
    }

    const hasSelectedAddress = addresses.some(
      (address) => (address.id || address._id) === selectedAddressId
    );

    if (hasSelectedAddress) {
      return;
    }

    const defaultAddress = addresses.find((address) => address.isDefault);
    const firstAddress = defaultAddress || addresses[0];
    setSelectedAddressId(firstAddress.id || firstAddress._id || "");
  }, [addresses, selectedAddressId]);

  if (isUserLoading) {
    return (
      <main className="min-h-[70vh] bg-[#fafafa] px-4 py-10">
        <div className="mx-auto h-[320px] max-w-7xl animate-pulse rounded-[28px] bg-white" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-[70vh] bg-[#fafafa] px-4 py-10">
        <div className="mx-auto flex min-h-[320px] max-w-3xl items-center justify-center rounded-[28px] border border-dashed border-slate-300 bg-white px-6 text-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">
              Sign in to view your cart
            </h1>
            <p className="mt-2 text-sm font-medium text-slate-500">
              Cart products are saved for logged-in users.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex rounded bg-slate-950 px-4 py-2 text-sm font-semibold text-white"
            >
              Sign In
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fafafa] px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-[1280px]">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/"
            className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-950"
          >
            <ArrowLeft size={18} />
            Continue Shopping
          </Link>
          <h1 className="text-4xl font-bold tracking-tight text-slate-950">Your cart</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">
            {cartCount} item{cartCount === 1 ? "" : "s"} ready for checkout
          </p>
        </div>

        {cartItems.length > 0 && (
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-rose-400 hover:bg-rose-500/20 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            onClick={() => {
              clearAppliedCoupon();
              clearCart();
            }}
          >
            <Trash2 size={16} />
            Clear Cart
          </button>
        )}
      </div>

      {cartItems.length > 0 ? (
        <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section className="space-y-4">
            {cartItems.map(({ product, quantity }) => {
              const imageUrl =
                typeof product?.images?.[0]?.url === "string"
                  ? product.images[0].url.trim()
                  : "";
              const productTitle = product?.title || "";
              const productName =
                product?.Shop?.name ||
                product?.shop?.name ||
                product?.name ||
                product?.brand ||
                productTitle;
              const price = getProductPrice(product);

              return (
                <article
                  key={`${product.id || product.slug}:${product.selectedVariantKey || "default"}`}
                  className="grid gap-4 rounded-[24px] border border-slate-200/80 bg-white p-4 shadow-[0_16px_28px_-24px_rgba(15,23,42,0.45)] transition hover:border-blue-100 sm:grid-cols-[130px_1fr_auto] sm:p-5"
                >
                  <Link
                    href={PRODUCT_DETAILS_PATH}
                    onClick={() => saveSelectedProductDetails(product)}
                    className="h-[130px] overflow-hidden rounded-2xl bg-slate-50"
                  >
                    <img
                      src={imageUrl || PRODUCT_IMAGE_FALLBACK}
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = PRODUCT_IMAGE_FALLBACK;
                      }}
                      alt={productTitle}
                      width={130}
                      height={130}
                      className="h-full w-full object-cover object-top"
                    />
                  </Link>

                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-blue-700">
                      {productName}
                    </p>
                    <Link
                      href={PRODUCT_DETAILS_PATH}
                      onClick={() => saveSelectedProductDetails(product)}
                    >
                      <h2 className="mt-2 line-clamp-2 text-lg font-bold text-slate-950">
                        {productTitle}
                      </h2>
                    </Link>
                    {product.variantName && (
                      <p className="mt-1 text-xs font-semibold text-slate-500">
                        Option: {product.variantName}
                      </p>
                    )}
                    <p className="mt-3 text-sm font-semibold text-slate-500">
                      Unit price:{" "}
                      <span className="text-slate-950">
                        {formatPrice(price)}
                      </span>
                    </p>
                    <p className="mt-1 text-sm font-semibold text-emerald-600">
                      {Number(product?.stock ?? 0) > 0 ? "In Stock" : "Out of Stock"}
                    </p>
                  </div>

                  <div className="flex flex-col items-start justify-between gap-4 sm:items-end">
                    <button
                      type="button"
                      aria-label="Remove from cart"
                      className="rounded-full p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      onClick={() => {
                        clearAppliedCoupon();
                        removeFromCart(product);
                      }}
                    >
                      <Trash2 size={20} />
                    </button>

                    <div className="flex items-center overflow-hidden rounded-md bg-slate-100">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        className="flex h-10 w-11 items-center justify-center bg-slate-200 text-slate-900"
                        onClick={() => {
                          clearAppliedCoupon();
                          updateCartQuantity(product, quantity - 1);
                        }}
                      >
                        <Minus size={16} strokeWidth={3} />
                      </button>
                      <span className="flex h-10 w-12 items-center justify-center text-base font-bold text-slate-950">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        className="flex h-10 w-11 items-center justify-center bg-slate-200 text-slate-900"
                        onClick={() => {
                          clearAppliedCoupon();
                          updateCartQuantity(product, quantity + 1);
                        }}
                      >
                        <Plus size={16} strokeWidth={3} />
                      </button>
                    </div>

                    <p className="text-xl font-bold tabular-nums text-slate-950">
                      {formatPrice(price * quantity)}
                    </p>
                  </div>
                </article>
              );
            })}
          </section>

          <aside className="h-max rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-[0_20px_50px_-28px_rgba(15,23,42,0.22)] lg:sticky lg:top-32">
            <div className="flex items-center justify-between pb-7 text-xl font-bold text-slate-950">
              <span>Subtotal</span>
              <span>{formatPrice(cartTotal)}</span>
            </div>

            <div className="border-t border-slate-200 py-5">
              <label
                htmlFor="coupon-code"
                className="mb-3 block text-base font-bold text-slate-950"
              >
                Have a Coupon?
              </label>
              <div className="flex h-12 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <input
                  id="coupon-code"
                  type="text"
                  value={couponCode}
                  onChange={(event) => {
                    if (storedCouponCode) {
                      clearAppliedCoupon();
                    }
                    setCouponCode(event.target.value);
                  }}
                  placeholder="Enter coupon code"
                  className="min-w-0 flex-1 px-3 text-base font-medium text-slate-700 outline-none placeholder:text-slate-400"
                />
                <button
                  onClick={couponCodeApplyHandler}
                  type="button"
                  className="w-24 bg-[#0b0f19] text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  Apply
                </button>
              </div>
              {couponSuccess && (
                <p className="mt-2 text-sm font-medium text-emerald-400">
                  {couponSuccess}
                </p>
              )}
              {error && (
                <p className="mt-2 text-sm font-semibold text-red-600">
                  {error}
                </p>
              )}
            </div>

            <div className="border-t border-slate-200 py-5">
              <label
                htmlFor="shipping-address"
                className="mb-3 block text-base font-bold text-slate-950"
              >
                Select Shipping Address
              </label>
              {areAddressesLoading ? (
                <div className="flex h-12 w-full items-center rounded border border-slate-200 bg-white px-3 text-base font-semibold text-slate-500">
                  Loading addresses...
                </div>
              ) : isAddressError ? (
                <div className="flex h-12 w-full items-center rounded border border-red-200 bg-red-50 px-3 text-sm font-semibold text-red-600">
                  Could not load shipping addresses.
                </div>
              ) : addresses.length > 0 ? (
                <select
                  id="shipping-address"
                  className="h-12 w-full rounded border border-slate-300 bg-white px-3 text-base font-semibold text-slate-800 outline-none focus:border-blue-500"
                  value={selectedAddressId}
                  onChange={(event) => setSelectedAddressId(event.target.value)}
                >
                  {addresses.map((address, index) => {
                    const addressId = address.id || address._id || "";

                    return (
                      <option key={addressId || index} value={addressId}>
                        {getAddressOptionLabel(address)}
                      </option>
                    );
                  })}
                </select>
              ) : (
                <p className="rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm font-semibold text-amber-200">
                  No saved address found. Add one here to continue.
                </p>
              )}
              <button
                type="button"
                onClick={() => setIsAddressFormOpen((isOpen) => !isOpen)}
                className="mt-3 inline-flex min-h-10 items-center justify-center rounded-lg border border-sky-400/40 bg-sky-400/10 px-4 text-sm font-bold text-sky-700 transition hover:bg-sky-400/20"
              >
                {isAddressFormOpen ? "Cancel" : "Add Shipping Address"}
              </button>
              {isAddressFormOpen && (
                <form
                  className="mt-4 space-y-3 rounded-xl border border-slate-200 p-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    createAddressMutation.mutate({
                      ...addressForm,
                      isDefault: addresses.length === 0,
                    });
                  }}
                >
                  <label className="block text-xs font-bold text-slate-600">
                    Address label
                    <select
                      value={addressForm.label}
                      onChange={(event) =>
                        setAddressForm((current) => ({
                          ...current,
                          label: event.target.value,
                        }))
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    >
                      <option value="Home">Home</option>
                      <option value="Office">Office</option>
                    </select>
                  </label>
                  {([
                    ["name", "Recipient name"],
                    ["street", "Street address"],
                    ["city", "City"],
                    ["zip", "ZIP / postal code"],
                    ["country", "Country"],
                  ] as const).map(([field, label]) => (
                    <label key={field} className="block text-xs font-bold text-slate-600">
                      {label}
                      <input
                        required
                        value={addressForm[field]}
                        onChange={(event) =>
                          setAddressForm((current) => ({
                            ...current,
                            [field]: event.target.value,
                          }))
                        }
                        autoComplete={
                          field === "name"
                            ? "name"
                            : field === "street"
                              ? "street-address"
                              : field === "city"
                                ? "address-level2"
                                : field === "zip"
                                  ? "postal-code"
                                  : "country-name"
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-medium"
                      />
                    </label>
                  ))}
                  {createAddressMutation.isError && (
                    <p role="alert" className="text-sm font-semibold text-rose-600">
                      {axios.isAxiosError(createAddressMutation.error)
                        ? createAddressMutation.error.response?.data?.message ||
                          "Could not save this address."
                        : "Could not save this address."}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={createAddressMutation.isPending}
                    className="h-11 w-full rounded-lg bg-sky-500 text-sm font-extrabold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {createAddressMutation.isPending
                      ? "Saving address..."
                      : "Save and Select Address"}
                  </button>
                </form>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 py-7 text-xl font-bold text-slate-950">
              <span>Total</span>
              <span>{formatPrice(cartTotal)}</span>
            </div>

            {checkoutError && (
              <p className="mb-3 text-sm font-semibold text-red-600">
                {checkoutError}
              </p>
            )}

            <button
              type="button"
              onClick={continueToCheckout}
              disabled={
                !isCartReady ||
                areAddressesLoading ||
                createAddressMutation.isPending
              }
              className="h-14 w-full rounded-2xl bg-[#0b0f19] text-base font-bold text-white transition hover:-translate-y-0.5 hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {!isCartReady || areAddressesLoading ? "Loading checkout..." : "Proceed to Checkout"}
            </button>
          </aside>
        </div>
      ) : (
        <div className="flex min-h-[320px] items-center justify-center rounded-[28px] border border-dashed border-slate-300 bg-white px-6 text-center">
          <div>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-700">
              <ShoppingBag size={26} />
            </div>
            <h2 className="mt-4 text-xl font-semibold text-slate-950">
              Your cart is empty
            </h2>
            <p className="mt-2 text-sm font-medium text-slate-500">
              Click the shopping bag icon on a product to add it here.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex rounded bg-slate-950 px-4 py-2 text-sm font-semibold text-white"
            >
              Browse Products
            </Link>
          </div>
        </div>
      )}
      </div>
      {/* Smart Recovery Banner */}
      <SmartRecoveryBanner />
    </main>
  );
}
