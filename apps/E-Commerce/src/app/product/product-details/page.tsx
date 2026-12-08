"use client";

import {
  ArrowLeft,
  Check,
  ChevronDown,
  CircleHelp,
  Heart,
  MapPin,
  MessageSquare,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type SyntheticEvent,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import ProductCard from "@/components/ProductCard/page";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/contexts/WishlistContext";
import useUser from "@/hooks/use.User";
import axiosInstance from "@/utils/axiosinstance";
import { getAuthModalUrl } from "@/utils/authModalUrl";
import { loadSelectedProductDetails } from "@/utils/productDetailsRoute";
import {
  emptySiteCustomization,
  fetchSiteCustomization,
} from "@/utils/siteCustomization";

const PRODUCT_IMAGE_FALLBACK = "/product-placeholder.svg";

type ProductFeature = {
  title: string;
  description: string;
};

type PricingPlan = {
  name: string;
  durationOrSpec: string;
  price: number;
  regularPrice: number | null;
  inStock: boolean;
};

type ProductStep = ProductFeature & { stepNumber: number };
type ProductFaq = { question: string; answer: string };

const formatPrice = (value: number | string) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return `৳${value}`;

  return `৳${new Intl.NumberFormat("en-BD", {
    maximumFractionDigits: 0,
  }).format(numericValue)}`;
};

const stripHtml = (value?: string) =>
  typeof value === "string"
    ? value
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/\s+/g, " ")
        .trim()
    : "";

const toStringList = (value: unknown) => {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/[,\n]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
};

const normalizeFeatureList = (value: unknown): ProductFeature[] =>
  Array.isArray(value)
    ? value
        .map((item: any) => ({
          title: typeof item?.title === "string" ? item.title.trim() : "",
          description:
            typeof item?.description === "string"
              ? item.description.trim()
              : "",
        }))
        .filter((item: ProductFeature) => item.title && item.description)
    : [];

const normalizePlans = (value: unknown): PricingPlan[] =>
  Array.isArray(value)
    ? value
        .map((plan: any) => ({
          name: typeof plan?.name === "string" ? plan.name.trim() : "",
          durationOrSpec:
            typeof plan?.durationOrSpec === "string"
              ? plan.durationOrSpec.trim()
              : "",
          price: Number(plan?.price),
          regularPrice:
            plan?.regularPrice === null || plan?.regularPrice === undefined
              ? null
              : Number(plan.regularPrice),
          inStock: plan?.inStock !== false,
        }))
        .filter(
          (plan: PricingPlan) =>
            plan.name && Number.isFinite(plan.price) && plan.price >= 0
        )
    : [];

const normalizeSteps = (value: unknown): ProductStep[] =>
  Array.isArray(value)
    ? value
        .map((step: any, index: number) => ({
          stepNumber:
            Number.isInteger(Number(step?.stepNumber)) &&
            Number(step?.stepNumber) > 0
              ? Number(step.stepNumber)
              : index + 1,
          title: typeof step?.title === "string" ? step.title.trim() : "",
          description:
            typeof step?.description === "string"
              ? step.description.trim()
              : "",
        }))
        .filter((step: ProductStep) => step.title && step.description)
        .sort((first: ProductStep, second: ProductStep) =>
          first.stepNumber - second.stepNumber
        )
    : [];

const normalizeFaqs = (value: unknown): ProductFaq[] =>
  Array.isArray(value)
    ? value
        .map((faq: any) => ({
          question:
            typeof faq?.question === "string" ? faq.question.trim() : "",
          answer: typeof faq?.answer === "string" ? faq.answer.trim() : "",
        }))
        .filter((faq: ProductFaq) => faq.question && faq.answer)
    : [];

const normalizeSpecifications = (value: unknown) => {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      parsed = value.split(/\r?\n/).map((line) => {
        const [name, ...parts] = line.split(":");
        return { name: name?.trim(), value: parts.join(":").trim() };
      });
    }
  }

  if (Array.isArray(parsed)) {
    return parsed
      .map((item: any) => ({
        name: String(item?.name || item?.label || "").trim(),
        value: String(item?.value ?? "").trim(),
      }))
      .filter((item: { name: string; value: string }) => item.name && item.value);
  }

  if (parsed && typeof parsed === "object") {
    return Object.entries(parsed as Record<string, unknown>)
      .map(([name, item]) => ({ name: name.trim(), value: String(item ?? "").trim() }))
      .filter((item) => item.name && item.value);
  }
  return [];
};

const imageErrorFallback = (event: SyntheticEvent<HTMLImageElement>) => {
  if (event.currentTarget.src.endsWith(PRODUCT_IMAGE_FALLBACK)) return;
  event.currentTarget.src = PRODUCT_IMAGE_FALLBACK;
};

const sectionLinks = [
  ["what-you-get", "What You Get"],
  ["pricing", "Pricing"],
  ["how-it-works", "How It Works"],
  ["details", "Details"],
  ["guarantees", "Guarantees"],
  ["faqs", "FAQ"],
  ["reviews", "Reviews"],
];

export default function ProductDetailsPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading: isUserLoading } = useUser();
  const { addToCart, getCartQuantity } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const [selectedReference, setSelectedReference] = useState<{
    productId?: string;
    slug?: string;
  } | null>(null);
  const [referenceReady, setReferenceReady] = useState(false);
  const [activeImage, setActiveImage] = useState("");
  const [selectedPlanIndex, setSelectedPlanIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [isTopAdDismissed, setIsTopAdDismissed] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [editingReviewId, setEditingReviewId] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [chatError, setChatError] = useState("");

  useEffect(() => {
    setSelectedReference(loadSelectedProductDetails());
    setReferenceReady(true);
  }, []);

  const {
    data: product,
    isLoading: isProductLoading,
    isError,
    refetch: refetchProduct,
  } = useQuery({
    queryKey: [
      "product-details",
      selectedReference?.productId,
      selectedReference?.slug,
    ],
    enabled:
      referenceReady &&
      Boolean(selectedReference?.productId || selectedReference?.slug),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedReference?.productId) {
        params.set("productId", selectedReference.productId);
      } else if (selectedReference?.slug) {
        params.set("slug", selectedReference.slug);
      } else {
        throw new Error("A product reference is required.");
      }

      const response = await axiosInstance.get(
        `/api/v1/products/product-details?${params.toString()}`
      );
      return response.data.product;
    },
    staleTime: 1000 * 60 * 2,
    retry: false,
  });

  const productId = String(product?.id || product?._id || "");
  const {
    data: databaseReviews = [],
    isLoading: areReviewsLoading,
  } = useQuery({
    queryKey: ["product-reviews", productId],
    enabled: Boolean(productId),
    queryFn: async () => {
      const response = await axiosInstance.get(
        `/api/v1/products/${encodeURIComponent(productId)}/reviews`
      );
      return Array.isArray(response.data?.reviews) ? response.data.reviews : [];
    },
    staleTime: 30_000,
  });

  const { data: suggestedProducts = [] } = useQuery({
    queryKey: ["product-details-suggestions", productId, product?.category],
    enabled: Boolean(productId),
    queryFn: async () => {
      const response = await axiosInstance.get(
        "/api/v1/products/get-all-products?page=1&limit=12"
      );
      const products = Array.isArray(response.data?.products)
        ? response.data.products
        : [];
      return products
        .filter((item: any) => String(item?.id || item?._id) !== productId)
        .sort((first: any, second: any) => {
          if (first?.category === product?.category) return -1;
          if (second?.category === product?.category) return 1;
          return 0;
        })
        .slice(0, 4);
    },
    staleTime: 1000 * 60 * 2,
  });

  const { data: customization = emptySiteCustomization } = useQuery({
    queryKey: ["site-customization"],
    queryFn: fetchSiteCustomization,
    staleTime: 1000 * 60 * 5,
  });

  const productImages = useMemo<string[]>(() => {
    const images = (Array.isArray(product?.images) ? product.images : [])
      .map((image: { url?: unknown }) =>
        typeof image?.url === "string" ? image.url.trim() : ""
      )
      .filter(Boolean)
      .slice(0, 5);
    return images.length ? images : [PRODUCT_IMAGE_FALLBACK];
  }, [product]);

  useEffect(() => {
    setActiveImage(productImages[0] || PRODUCT_IMAGE_FALLBACK);
    setSelectedPlanIndex(0);
    setSelectedSize("");
    setQuantity(1);
    setOpenFaqIndex(0);
    setIsTopAdDismissed(false);
  }, [productId, productImages]);

  const highlights = toStringList(product?.highlights);
  const whatYouGet = normalizeFeatureList(product?.whatYouGet);
  const features: ProductFeature[] =
    whatYouGet.length > 0
      ? whatYouGet
      : highlights.length > 0
        ? highlights.map((item) => ({
            title: "Product highlight",
            description: item,
          }))
        : [
            {
              title: "Carefully selected",
              description: "Product information is provided by the selling shop.",
            },
            {
              title: "Seller-backed support",
              description: "Contact the shop for help before or after ordering.",
            },
          ];
  const stock = Number(product?.stock ?? 0);
  const baseSalePrice = Number(product?.sale_price ?? product?.price ?? 0);
  const baseRegularPrice = Number(product?.regular_price ?? 0);
  const plans = normalizePlans(product?.pricingPlans);
  const pricingPlans: PricingPlan[] =
    plans.length > 0
      ? plans
      : [
          {
            name: "Standard",
            durationOrSpec: "",
            price: baseSalePrice,
            regularPrice: baseRegularPrice || null,
            inStock: stock > 0,
          },
        ];
  const selectedPlan =
    pricingPlans[selectedPlanIndex] || pricingPlans[0];
  const selectedPrice = selectedPlan?.price ?? baseSalePrice;
  const selectedRegularPrice =
    selectedPlan?.regularPrice ?? baseRegularPrice;
  const availableSizes = toStringList(product?.sizes);
  const suitableFor = toStringList(product?.suitableFor);
  const notSuitableFor = toStringList(product?.notSuitableFor);
  const howItWorks = normalizeSteps(product?.howItWorks);
  const steps =
    howItWorks.length > 0
      ? howItWorks
      : [
          {
            stepNumber: 1,
            title: "Choose your option",
            description: "Review the available package and product details.",
          },
          {
            stepNumber: 2,
            title: "Confirm delivery",
            description: "Select your delivery address and preferred payment method.",
          },
          {
            stepNumber: 3,
            title: "Receive your order",
            description: "The seller will prepare your order for delivery.",
          },
        ];
  const specifications = normalizeSpecifications(product?.custom_specifications);
  const faqs =
    normalizeFaqs(product?.faqs).length > 0
      ? normalizeFaqs(product?.faqs)
      : [
          {
            question: "How long does delivery take?",
            answer:
              toStringList(product?.deliveryOptions)[0] ||
              "Delivery timing is confirmed by the seller after your order.",
          },
          {
            question: "What warranty is included?",
            answer: product?.warranty || "Please contact the seller for warranty details.",
          },
          {
            question: "Can I return this product?",
            answer: product?.returnPolicy || "Please contact the seller for return-policy details.",
          },
        ];
  const productReviews = Array.isArray(databaseReviews) && databaseReviews.length
    ? databaseReviews
    : Array.isArray(product?.reviews)
      ? product.reviews
      : [];
  const shop = product?.Shop || product?.shop;
  const shopName = typeof shop?.name === "string" ? shop.name.trim() : "";
  const shopId = String(shop?.id || shop?._id || "");
  const sellerBanner =
    shop?.topBannerActive === true
      ? {
          imageUrl: shop.topBannerImageUrl || "",
          headline: shop.topBannerHeadline || "",
          badge: shop.topBannerBadge || "",
          ctaLink: shop.topBannerCtaLink || "",
        }
      : null;
  const adminBanner = customization.topBannerActive
    ? {
        imageUrl: customization.topBannerImageUrl,
        headline: customization.topBannerHeadline,
        badge: customization.topBannerBadge,
        ctaLink: customization.topBannerCtaLink,
      }
    : null;
  const topBanner = sellerBanner || adminBanner;
  const cartProduct = product
    ? {
        ...product,
        sale_price: selectedPrice,
        price: selectedPrice,
        regular_price: selectedRegularPrice,
        selectedVariantKey: `${selectedPlanIndex}:${selectedSize || "default"}`,
        pricingPlanName: plans.length > 0 ? selectedPlan?.name || "" : "",
        selectedSize,
        variantName: [
          selectedPlan?.name,
          selectedSize ? `Size ${selectedSize}` : "",
        ]
          .filter(Boolean)
          .join(" / "),
        durationOrSpec: selectedPlan?.durationOrSpec || "",
      }
    : null;
  const cartQuantity = cartProduct ? getCartQuantity(cartProduct) : 0;
  const isWishlisted = product ? isInWishlist(product) : false;
  const productTitle = String(product?.title || "Product details");
  const productSummary =
    stripHtml(product?.short_description) ||
    stripHtml(product?.detailed_description) ||
    `Explore ${productTitle} from ${shopName || "ARJ GROUP"}.`;
  const categoryLabel = String(product?.category || product?.brand || "Product");
  const productColorOptions = toStringList(product?.colors);
  const chatProductId = product?.id || product?._id;

  const startChatMutation = useMutation({
    mutationFn: async () => {
      const response = await axiosInstance.post("/api/v1/chats/conversations", {
        productId: chatProductId,
      });
      return response.data.conversation;
    },
    onSuccess: (conversation) => {
      setChatError("");
      router.push(`/inbox?conversationId=${conversation.id}`);
    },
    onError: (error: any) => {
      setChatError(
        error?.response?.data?.message || "Unable to start this conversation."
      );
    },
  });

  const handleAddToCart = () => {
    if (isUserLoading || !cartProduct) return false;
    if (!user) {
      router.push(getAuthModalUrl(pathname));
      return false;
    }
    if (!selectedPlan?.inStock || stock <= 0) return false;
    addToCart(cartProduct, quantity);
    return true;
  };

  const handleWishlistClick = () => {
    if (isUserLoading || !product) return;
    if (!user) {
      router.push(getAuthModalUrl(pathname));
      return;
    }
    toggleWishlist(product);
  };

  const handleChatNow = () => {
    if (isUserLoading) return;
    if (!user) {
      router.push(getAuthModalUrl(pathname));
      return;
    }
    if (!chatProductId) {
      setChatError("Seller information is missing for this product.");
      return;
    }
    startChatMutation.mutate();
  };

  const submitReview = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!user || !productId) {
      router.push(getAuthModalUrl(pathname));
      return;
    }
    if (!reviewComment.trim()) {
      setReviewError("Please add a review comment.");
      return;
    }

    setReviewError("");
    try {
      if (editingReviewId) {
        await axiosInstance.patch(
          `/api/v1/products/reviews/${encodeURIComponent(editingReviewId)}`,
          { rating: reviewRating, comment: reviewComment.trim() }
        );
      } else {
        await axiosInstance.post(
          `/api/v1/products/${encodeURIComponent(productId)}/reviews`,
          { rating: reviewRating, comment: reviewComment.trim() }
        );
      }
      setReviewComment("");
      setReviewRating(5);
      setEditingReviewId("");
      await queryClient.invalidateQueries({
        queryKey: ["product-reviews", productId],
      });
      await queryClient.invalidateQueries({ queryKey: ["product-details"] });
    } catch (error: any) {
      setReviewError(
        error?.response?.data?.message || "Unable to save your review."
      );
    }
  };

  const deleteReview = async (reviewId: string) => {
    setReviewError("");
    try {
      await axiosInstance.delete(
        `/api/v1/products/reviews/${encodeURIComponent(reviewId)}`
      );
      await queryClient.invalidateQueries({
        queryKey: ["product-reviews", productId],
      });
      await queryClient.invalidateQueries({ queryKey: ["product-details"] });
    } catch (error: any) {
      setReviewError(
        error?.response?.data?.message || "Unable to delete your review."
      );
    }
  };

  if (!referenceReady || isProductLoading) {
    return (
      <main className="min-h-screen bg-[#070a10] px-4 py-10">
        <div className="mx-auto h-[520px] max-w-7xl animate-pulse rounded-3xl bg-white/5" />
      </main>
    );
  }

  if (isError || !product) {
    const hasReference = Boolean(
      selectedReference?.productId || selectedReference?.slug
    );
    return (
      <main className="grid min-h-[65vh] place-items-center bg-[#070a10] px-5 text-center text-white">
        <div>
          <h1 className="text-2xl font-black">
            {isError
              ? "Product details unavailable"
              : hasReference
                ? "Product not found"
                : "Choose a product to view details"}
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {isError
              ? "We couldn’t load this product. Please try again."
              : "Browse the catalog and select a product to see its details."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {isError && (
              <button
                type="button"
                onClick={() => void refetchProduct()}
                className="rounded-xl bg-sky-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-sky-300"
              >
                Try again
              </button>
            )}
            <Link
              href="/products"
              className="rounded-xl border border-white/15 px-4 py-2 text-sm font-bold text-white hover:bg-white/10"
            >
              Browse products
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#070a10] pb-16 text-slate-100">
      {topBanner && !isTopAdDismissed && (
        <aside className="relative mx-auto mt-4 flex min-h-14 w-[94%] max-w-7xl items-center justify-between gap-4 overflow-hidden rounded-xl border border-sky-300/20 bg-[#101827] px-4 py-3 shadow-lg sm:px-5">
          {topBanner.imageUrl && (
            <img
              src={topBanner.imageUrl}
              alt=""
              onError={imageErrorFallback}
              className="absolute inset-0 h-full w-full object-cover opacity-25"
            />
          )}
          <div className="relative min-w-0">
            {topBanner.badge && (
              <span className="mr-3 inline-flex rounded-full bg-sky-300/15 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-sky-200">
                {topBanner.badge}
              </span>
            )}
            <span className="text-sm font-extrabold text-white">
              {topBanner.headline || "Discover more from ARJ GROUP"}
            </span>
            {topBanner.ctaLink && (
              <Link
                href={topBanner.ctaLink}
                className="ml-3 hidden text-xs font-black text-sky-200 underline underline-offset-4 sm:inline"
              >
                Explore
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsTopAdDismissed(true)}
            aria-label="Dismiss promotion"
            className="relative grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <X size={18} />
          </button>
        </aside>
      )}

      <section className="mx-auto w-[94%] max-w-7xl py-6 lg:py-9">
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-5">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <Link href="/" className="hover:text-sky-200">Home</Link>
              <span>/</span>
              <Link href="/products" className="hover:text-sky-200">Products</Link>
              <span>/</span>
              <span className="max-w-[45vw] truncate text-slate-200">{productTitle}</span>
            </nav>

            <section className="grid gap-6 rounded-3xl border border-white/10 bg-[#0d1421] p-4 shadow-[0_30px_90px_rgba(0,0,0,.24)] sm:p-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)]">
              <div className="min-w-0">
                <div className="grid gap-3 sm:grid-cols-[76px_minmax(0,1fr)]">
                  <div className="order-2 flex gap-2 overflow-x-auto sm:order-1 sm:max-h-[480px] sm:flex-col sm:overflow-y-auto sm:overflow-x-hidden">
                    {productImages.slice(0, 5).map((image: string, index: number) => (
                      <button
                        key={`${image}-${index}`}
                        type="button"
                        onClick={() => setActiveImage(image)}
                        aria-label={`View product image ${index + 1}`}
                        className={`grid size-[68px] shrink-0 place-items-center overflow-hidden rounded-xl border bg-[#111b2b] p-1.5 transition ${
                          activeImage === image
                            ? "border-sky-300 ring-2 ring-sky-300/20"
                            : "border-white/10 hover:border-white/30"
                        }`}
                      >
                        <img
                          src={image}
                          onError={imageErrorFallback}
                          alt={`${productTitle} view ${index + 1}`}
                          className="h-full w-full object-contain"
                        />
                      </button>
                    ))}
                  </div>
                  <div className="order-1 grid min-h-[320px] place-items-center overflow-hidden rounded-2xl border border-white/5 bg-[radial-gradient(ellipse_at_50%_42%,#1d293b_0%,#101827_48%,#0b111c_100%)] p-6 sm:order-2 sm:min-h-[480px]">
                    <img
                      src={activeImage || PRODUCT_IMAGE_FALLBACK}
                      onError={imageErrorFallback}
                      alt={productTitle}
                      className="max-h-[440px] w-full object-contain drop-shadow-[0_24px_45px_rgba(0,0,0,.45)]"
                    />
                  </div>
                </div>
              </div>

              <div className="min-w-0 py-1 sm:py-3">
                <span className="inline-flex rounded-full border border-sky-300/20 bg-sky-300/10 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-sky-200">
                  {categoryLabel}
                </span>
                <h1 className="mt-4 text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl">
                  {productTitle}
                </h1>
                <p className="mt-4 text-sm leading-7 text-slate-300">
                  {productSummary}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-bold text-slate-300">
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <Star size={15} fill="currentColor" />
                    {Number(product?.ratings || 0).toFixed(1)}
                  </span>
                  <span>{productReviews.length} customer reviews</span>
                  {product?.brand && (
                    <span className="border-l border-white/15 pl-3">
                      Brand: <span className="text-sky-200">{product.brand}</span>
                    </span>
                  )}
                </div>
                {highlights.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {highlights.slice(0, 8).map((highlight, index) => (
                      <span
                        key={`${highlight}-${index}`}
                        className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300"
                      >
                        {highlight}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <nav
              aria-label="Product sections"
              className="sticky top-2 z-20 flex gap-2 overflow-x-auto rounded-2xl border border-white/10 bg-[#0d1421]/95 p-2 shadow-xl backdrop-blur"
            >
              {sectionLinks.map(([id, label]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className="shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold text-slate-300 transition hover:bg-sky-300/10 hover:text-sky-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                >
                  {label}
                </a>
              ))}
            </nav>

            <section id="what-you-get" className="scroll-mt-24 overflow-hidden rounded-3xl border border-white/10 bg-[#0d1421]">
              <div className="h-1 bg-gradient-to-r from-sky-300 via-cyan-400 to-transparent" />
              <div className="p-5 sm:p-7">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-sky-200">Included</p>
                <h2 className="mt-2 text-2xl font-black text-white">What You Get</h2>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {features.map((feature, index) => (
                    <article key={`${feature.title}-${index}`} className="rounded-2xl border border-white/10 bg-[#111b2b] p-4">
                      <h3 className="flex items-center gap-2 font-extrabold text-white">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-400/10 text-emerald-300">
                          <Check size={16} />
                        </span>
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-slate-400">{feature.description}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <section id="pricing" className="scroll-mt-24 overflow-hidden rounded-3xl border border-white/10 bg-[#0d1421]">
              <div className="h-1 bg-gradient-to-r from-amber-300 via-orange-400 to-transparent" />
              <div className="p-5 sm:p-7">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-200">Compare options</p>
                <h2 className="mt-2 text-2xl font-black text-white">Pricing & Variant Breakdown</h2>
                <div className="mt-5 overflow-x-auto rounded-2xl border border-white/10">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead className="bg-white/[0.04] text-xs uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Option</th>
                        <th className="px-4 py-3">Specification</th>
                        <th className="px-4 py-3">Price</th>
                        <th className="px-4 py-3">Availability</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {pricingPlans.map((plan, index) => (
                        <tr key={`${plan.name}-${index}`} className={index === selectedPlanIndex ? "bg-sky-300/[0.06]" : ""}>
                          <td className="px-4 py-4 font-bold text-white">{plan.name}</td>
                          <td className="px-4 py-4 text-slate-300">{plan.durationOrSpec || "Standard option"}</td>
                          <td className="px-4 py-4 font-black text-sky-200">{formatPrice(plan.price)}</td>
                          <td className="px-4 py-4 text-sm font-bold">
                            {plan.inStock && stock > 0
                              ? <span className="text-emerald-300">Available</span>
                              : <span className="text-rose-300">Unavailable</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <section id="how-it-works" className="scroll-mt-24 overflow-hidden rounded-3xl border border-white/10 bg-[#0d1421]">
              <div className="h-1 bg-gradient-to-r from-violet-300 via-indigo-400 to-transparent" />
              <div className="p-5 sm:p-7">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-violet-200">Simple process</p>
                <h2 className="mt-2 text-2xl font-black text-white">How It Works</h2>
                <div className="mt-5 grid gap-3 md:grid-cols-3">
                  {steps.map((step) => (
                    <article key={`${step.stepNumber}-${step.title}`} className="rounded-2xl border border-white/10 bg-[#111b2b] p-5">
                      <span className="text-3xl font-black tabular-nums text-violet-300/70">
                        {String(step.stepNumber).padStart(2, "0")}
                      </span>
                      <h3 className="mt-3 font-extrabold text-white">{step.title}</h3>
                      <p className="mt-2 text-sm leading-6 text-slate-400">{step.description}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <section id="details" className="scroll-mt-24 overflow-hidden rounded-3xl border border-white/10 bg-[#0d1421]">
              <div className="h-1 bg-gradient-to-r from-cyan-300 via-blue-400 to-transparent" />
              <div className="p-5 sm:p-7">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-200">Product information</p>
                <h2 className="mt-2 text-2xl font-black text-white">Details & Specifications</h2>
                <div
                  className="product-details-content mt-4 max-w-none text-sm leading-7 text-slate-300"
                  dangerouslySetInnerHTML={{
                    __html:
                      product?.detailed_description ||
                      `<p>${productSummary}</p>`,
                  }}
                />
                {specifications.length > 0 && (
                  <div className="mt-6 overflow-hidden rounded-2xl border border-white/10">
                    <h3 className="bg-white/[0.04] px-4 py-3 font-extrabold text-white">Technical Specifications</h3>
                    <dl className="divide-y divide-white/10">
                      {specifications.map((specification, index) => (
                        <div key={`${specification.name}-${index}`} className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,0.7fr)_minmax(0,1fr)] sm:gap-6">
                          <dt className="text-sm font-bold text-slate-400">{specification.name}</dt>
                          <dd className="text-sm font-semibold text-slate-200">{specification.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
                <div className="mt-6 grid gap-3 md:grid-cols-2">
                  <article className="rounded-2xl border border-emerald-300/15 bg-emerald-300/[0.04] p-5">
                    <h3 className="font-extrabold text-emerald-200">✓ Suitable For</h3>
                    <ul className="mt-3 space-y-2 text-sm text-slate-300">
                      {(suitableFor.length
                        ? suitableFor
                        : [`Shoppers interested in ${categoryLabel.toLowerCase()}`, "Customers who have reviewed the specifications above"]
                      ).map((item, index) => (
                        <li key={`${item}-${index}`} className="flex gap-2">
                          <Check size={16} className="mt-0.5 shrink-0 text-emerald-300" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </article>
                  <article className="rounded-2xl border border-rose-300/15 bg-rose-300/[0.04] p-5">
                    <h3 className="font-extrabold text-rose-200">✕ Not Suitable For</h3>
                    <ul className="mt-3 space-y-2 text-sm text-slate-300">
                      {(notSuitableFor.length
                        ? notSuitableFor
                        : ["Customers who need a different model or specification"]
                      ).map((item, index) => (
                        <li key={`${item}-${index}`} className="flex gap-2">
                          <X size={16} className="mt-0.5 shrink-0 text-rose-300" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </article>
                </div>
              </div>
            </section>

            <section id="guarantees" className="scroll-mt-24 overflow-hidden rounded-3xl border border-white/10 bg-[#0d1421]">
              <div className="h-1 bg-gradient-to-r from-emerald-300 via-teal-400 to-transparent" />
              <div className="p-5 sm:p-7">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-200">Shop with confidence</p>
                <h2 className="mt-2 text-2xl font-black text-white">Guarantee & Trust</h2>
                <div className="mt-5 grid gap-3 md:grid-cols-3">
                  <article className="rounded-2xl border border-white/10 bg-[#111b2b] p-4">
                    <Truck className="text-sky-200" size={23} />
                    <h3 className="mt-3 font-extrabold text-white">Delivery</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-400">{toStringList(product?.deliveryOptions).join(" · ") || "Delivery details confirmed by the seller."}</p>
                  </article>
                  <article className="rounded-2xl border border-white/10 bg-[#111b2b] p-4">
                    <ShieldCheck className="text-emerald-200" size={23} />
                    <h3 className="mt-3 font-extrabold text-white">Warranty & Support</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-400">{product?.warranty || "Contact the seller for support details."}</p>
                  </article>
                  <article className="rounded-2xl border border-white/10 bg-[#111b2b] p-4">
                    <PackageCheck className="text-amber-200" size={23} />
                    <h3 className="mt-3 font-extrabold text-white">Return Policy</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-400">{product?.returnPolicy || "Contact the seller for return-policy details."}</p>
                  </article>
                </div>
              </div>
            </section>

            <section id="faqs" className="scroll-mt-24 overflow-hidden rounded-3xl border border-white/10 bg-[#0d1421]">
              <div className="h-1 bg-gradient-to-r from-fuchsia-300 via-pink-400 to-transparent" />
              <div className="p-5 sm:p-7">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-fuchsia-200">Need to know</p>
                <h2 className="mt-2 text-2xl font-black text-white">Frequently Asked Questions</h2>
                <div className="mt-5 divide-y divide-white/10">
                  {faqs.map((faq, index) => (
                    <article key={`${faq.question}-${index}`} className="py-1">
                      <button
                        type="button"
                        aria-expanded={openFaqIndex === index}
                        onClick={() => setOpenFaqIndex(openFaqIndex === index ? null : index)}
                        className="flex w-full items-center justify-between gap-4 py-4 text-left font-bold text-white"
                      >
                        <span className="flex items-center gap-3"><CircleHelp size={18} className="shrink-0 text-fuchsia-200" />{faq.question}</span>
                        <ChevronDown size={18} className={`shrink-0 transition ${openFaqIndex === index ? "rotate-180" : ""}`} />
                      </button>
                      {openFaqIndex === index && (
                        <p className="pb-4 pl-8 text-sm leading-6 text-slate-400">{faq.answer}</p>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <section id="reviews" className="scroll-mt-24 overflow-hidden rounded-3xl border border-white/10 bg-[#0d1421]">
              <div className="h-1 bg-gradient-to-r from-amber-300 via-yellow-400 to-transparent" />
              <div className="p-5 sm:p-7">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-200">From our customers</p>
                    <h2 className="mt-2 text-2xl font-black text-white">Customer Ratings & Reviews</h2>
                  </div>
                  <span className="text-sm font-bold text-slate-400">
                    {productReviews.length} review{productReviews.length === 1 ? "" : "s"}
                  </span>
                </div>
                {user ? (
                  <form onSubmit={submitReview} className="mt-5 rounded-2xl border border-white/10 bg-[#111b2b] p-4">
                    <h3 className="font-extrabold text-white">{editingReviewId ? "Edit your review" : "Write a review"}</h3>
                    <div className="mt-3 flex items-center gap-1" aria-label="Choose rating">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`${star} stars`}
                          onClick={() => setReviewRating(star)}
                          className={`rounded p-1 transition ${star <= reviewRating ? "text-amber-300" : "text-slate-600 hover:text-amber-200"}`}
                        >
                          <Star size={21} fill={star <= reviewRating ? "currentColor" : "none"} />
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={reviewComment}
                      onChange={(event) => setReviewComment(event.target.value)}
                      rows={4}
                      maxLength={2000}
                      placeholder="Share your experience with this product"
                      className="mt-3 w-full rounded-xl border border-white/10 bg-[#0a101a] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-300"
                    />
                    {reviewError && <p role="alert" className="mt-2 text-sm font-semibold text-rose-300">{reviewError}</p>}
                    <div className="mt-3 flex gap-2">
                      <button type="submit" className="rounded-xl bg-sky-300 px-4 py-2.5 text-sm font-black text-slate-950 transition hover:bg-sky-200">
                        {editingReviewId ? "Save changes" : "Submit review"}
                      </button>
                      {editingReviewId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReviewId("");
                            setReviewComment("");
                            setReviewRating(5);
                          }}
                          className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-bold text-slate-300 hover:bg-white/5"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => router.push(getAuthModalUrl(pathname))}
                    className="mt-5 rounded-xl border border-sky-300/30 bg-sky-300/10 px-4 py-3 text-sm font-bold text-sky-100 transition hover:bg-sky-300/15"
                  >
                    Sign in to rate and review
                  </button>
                )}
                {reviewError && !user && <p role="alert" className="mt-3 text-sm font-semibold text-rose-300">{reviewError}</p>}
                <div className="mt-6 divide-y divide-white/10">
                  {areReviewsLoading ? (
                    <p className="py-5 text-sm text-slate-400">Loading reviews…</p>
                  ) : productReviews.length > 0 ? (
                    productReviews.map((review: any, index: number) => {
                      const reviewId = String(review?.id || review?._id || "");
                      const reviewUserId = String(review?.user?.id || review?.userId || "");
                      const currentUserId = String(user?.id || user?._id || "");
                      const isReviewOwner = Boolean(currentUserId && currentUserId === reviewUserId);
                      return (
                        <article key={reviewId || index} className="py-5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="flex flex-wrap items-center gap-2 font-extrabold text-white">
                                {review?.user?.name || review?.userName || "Customer"}
                                {review?.verifiedPurchase === true && (
                                  <span className="rounded-full bg-emerald-300/10 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-emerald-200">
                                    Verified purchase
                                  </span>
                                )}
                              </p>
                              <div className="mt-1 flex items-center gap-1 text-amber-300" aria-label={`${review?.rating || 0} out of 5 stars`}>
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star key={star} size={14} fill={star <= Number(review?.rating || 0) ? "currentColor" : "none"} />
                                ))}
                                <span className="ml-1 text-xs font-bold text-slate-400">{Number(review?.rating || 0)} / 5</span>
                              </div>
                            </div>
                            {review?.createdAt && (
                              <time className="text-xs text-slate-500">
                                {new Date(review.createdAt).toLocaleDateString("en-BD")}
                              </time>
                            )}
                          </div>
                          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">{review?.comment || review?.review || ""}</p>
                          {isReviewOwner && reviewId && (
                            <div className="mt-3 flex gap-4">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingReviewId(reviewId);
                                  setReviewRating(Number(review?.rating || 5));
                                  setReviewComment(String(review?.comment || review?.review || ""));
                                  setReviewError("");
                                }}
                                className="text-xs font-extrabold text-sky-200 hover:text-sky-100"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteReview(reviewId)}
                                className="text-xs font-extrabold text-rose-300 hover:text-rose-200"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </article>
                      );
                    })
                  ) : (
                    <p className="py-6 text-sm text-slate-400">No reviews yet. Be the first to share your experience.</p>
                  )}
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-3xl border border-sky-200/20 bg-[linear-gradient(120deg,#132238,#102e3e_55%,#16213a)] p-6 sm:p-8">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-sky-200">Ready when you are</p>
              <h2 className="mt-2 text-2xl font-black text-white">Make this one yours.</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">Choose your preferred option and place your order with confidence.</p>
              <button
                type="button"
                onClick={() => {
                  if (handleAddToCart()) router.push("/cart");
                }}
                disabled={!selectedPlan?.inStock || stock <= 0}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-300/10 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShoppingBag size={18} />
                Buy Now
              </button>
            </section>

            {suggestedProducts.length > 0 && (
              <section className="pt-3">
                <div className="mb-4 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-sky-200">Curated for you</p>
                    <h2 className="mt-2 text-2xl font-black text-white">Related Products</h2>
                  </div>
                  <Link href="/products" className="text-xs font-bold text-sky-200 hover:text-white">View all</Link>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
                  {suggestedProducts.map((suggestedProduct: any) => (
                    <ProductCard
                      key={suggestedProduct.id || suggestedProduct.slug}
                      product={suggestedProduct}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>

          <aside className="h-fit space-y-4 xl:sticky xl:top-6">
            <section className="overflow-hidden rounded-3xl border border-white/10 bg-[#0d1421] shadow-[0_28px_90px_rgba(0,0,0,.3)]">
              <div className="h-1 bg-gradient-to-r from-sky-300 via-blue-400 to-transparent" />
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Price</p>
                    <p className="mt-1 text-3xl font-black tabular-nums text-white">{formatPrice(selectedPrice)}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                    onClick={handleWishlistClick}
                    className={`grid size-11 shrink-0 place-items-center rounded-full border transition ${
                      isWishlisted
                        ? "border-rose-300/40 bg-rose-300/10 text-rose-200"
                        : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-rose-300/40 hover:text-rose-200"
                    }`}
                  >
                    <Heart size={20} fill={isWishlisted ? "currentColor" : "none"} />
                  </button>
                </div>
                {selectedRegularPrice > selectedPrice && (
                  <div className="mt-1 flex items-center gap-2 text-sm font-bold text-slate-500">
                    <span className="line-through">{formatPrice(selectedRegularPrice)}</span>
                    <span className="rounded-full bg-emerald-300/10 px-2 py-1 text-[10px] font-black text-emerald-200">
                      Save {Math.round(((selectedRegularPrice - selectedPrice) / selectedRegularPrice) * 100)}%
                    </span>
                  </div>
                )}

                {pricingPlans.length > 1 && (
                  <fieldset className="mt-5">
                    <legend className="text-xs font-black uppercase tracking-wider text-slate-300">Choose an option</legend>
                    <div className="mt-2 space-y-2">
                      {pricingPlans.map((plan, index) => (
                        <label
                          key={`${plan.name}-${index}`}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                            selectedPlanIndex === index
                              ? "border-sky-300/60 bg-sky-300/[0.08]"
                              : "border-white/10 bg-white/[0.025] hover:border-white/25"
                          } ${!plan.inStock ? "opacity-50" : ""}`}
                        >
                          <input
                            type="radio"
                            name="pricing-plan"
                            checked={selectedPlanIndex === index}
                            disabled={!plan.inStock}
                            onChange={() => setSelectedPlanIndex(index)}
                            className="mt-1 accent-sky-300"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2 text-sm font-extrabold text-white">
                              {plan.name}
                              <span className="text-sky-200">{formatPrice(plan.price)}</span>
                            </span>
                            {plan.durationOrSpec && <span className="mt-1 block text-xs text-slate-400">{plan.durationOrSpec}</span>}
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}

                {availableSizes.length > 0 && (
                  <fieldset className="mt-5">
                    <legend className="text-xs font-black uppercase tracking-wider text-slate-300">Size / Package</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {availableSizes.map((size) => (
                        <button
                          key={size}
                          type="button"
                          aria-pressed={selectedSize === size}
                          onClick={() => setSelectedSize(selectedSize === size ? "" : size)}
                          className={`min-w-12 rounded-lg border px-3 py-2 text-xs font-extrabold transition ${
                            selectedSize === size
                              ? "border-sky-300 bg-sky-300 text-slate-950"
                              : "border-white/15 bg-white/[0.03] text-slate-200 hover:border-sky-300/50"
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}

                {productColorOptions.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <span className="font-bold">Colors:</span>
                    {productColorOptions.map((color) => (
                      <span key={color} className="rounded-full border border-white/10 px-2.5 py-1">{color}</span>
                    ))}
                  </div>
                )}

                <div className="mt-5 flex items-center justify-between gap-4">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-300">Quantity</span>
                  <div className="flex h-10 items-center overflow-hidden rounded-xl border border-white/10 bg-[#111b2b]">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                      className="grid h-full w-10 place-items-center text-slate-200 hover:bg-white/10 disabled:opacity-40"
                    >
                      <Minus size={15} />
                    </button>
                    <span className="grid h-full w-10 place-items-center text-sm font-black text-white">{quantity}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={quantity >= Math.max(1, stock)}
                      onClick={() => setQuantity((current) => Math.min(Math.max(1, stock), current + 1))}
                      className="grid h-full w-10 place-items-center text-slate-200 hover:bg-white/10 disabled:opacity-40"
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
                <p className={`mt-3 text-xs font-extrabold ${stock > 0 && selectedPlan?.inStock ? stock <= 5 ? "text-amber-200" : "text-emerald-300" : "text-rose-300"}`}>
                  {stock > 0 && selectedPlan?.inStock
                    ? stock <= 5
                      ? `Only ${stock} left — order soon`
                      : `In stock (${stock})`
                    : "Currently unavailable"}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    if (handleAddToCart()) router.push("/cart");
                  }}
                  disabled={!selectedPlan?.inStock || stock <= 0}
                  className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-300 px-4 text-sm font-black text-slate-950 shadow-lg shadow-amber-300/10 transition hover:-translate-y-0.5 hover:bg-amber-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/25 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ShoppingBag size={18} />
                  Buy Now
                </button>
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!selectedPlan?.inStock || stock <= 0}
                  className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-sky-300/40 bg-sky-300/10 px-4 text-sm font-extrabold text-sky-100 transition hover:bg-sky-300 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/25 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ShoppingBag size={18} />
                  {cartQuantity > 0 ? `Added to Cart (${cartQuantity})` : "Add to Cart"}
                </button>

                <div className="mt-5 grid grid-cols-2 gap-2 border-t border-white/10 pt-4 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {["Stripe", "Bank", "bKash", "Nagad"].map((method) => (
                    <span key={method} className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-center text-slate-200">{method}</span>
                  ))}
                </div>
              </div>
            </section>

            {(shopName || shopId) && (
              <section className="rounded-3xl border border-white/10 bg-[#0d1421] p-5">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Sold by</p>
                <h2 className="mt-2 text-lg font-black text-white">{shopName || "ARJ GROUP Seller"}</h2>
                <div className="mt-4 grid gap-2 text-xs font-semibold text-slate-300">
                  {shop?.address && <p className="flex items-start gap-2"><MapPin size={15} className="mt-0.5 shrink-0 text-sky-200" />{shop.address}</p>}
                  <p className="flex items-center gap-2"><ShieldCheck size={15} className="text-emerald-200" />Seller support available</p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {shopId && (
                    <Link
                      href={`/shops/${encodeURIComponent(shopId)}`}
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/15 px-3 text-xs font-extrabold text-white transition hover:bg-white/10"
                    >
                      <Store size={15} /> Store
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleChatNow}
                    disabled={startChatMutation.isPending}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-sky-300 px-3 text-xs font-black text-slate-950 transition hover:bg-sky-200 disabled:opacity-60"
                  >
                    <MessageSquare size={15} />
                    {startChatMutation.isPending ? "Opening…" : "Chat"}
                  </button>
                </div>
                {chatError && <p role="alert" className="mt-3 text-xs font-semibold text-rose-300">{chatError}</p>}
              </section>
            )}

            <section className="rounded-3xl border border-white/10 bg-[#0d1421] p-5">
              <h2 className="text-xs font-black uppercase tracking-[0.18em] text-slate-300">Delivery & Returns</h2>
              <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-slate-400">
                <Truck size={17} className="mt-1 shrink-0 text-sky-200" />
                {toStringList(product?.deliveryOptions)[0] || "Delivery options confirmed at checkout."}
              </p>
              <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-slate-400">
                <PackageCheck size={17} className="mt-1 shrink-0 text-amber-200" />
                {product?.returnPolicy || "Ask the seller about returns."}
              </p>
              <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-slate-400">
                <ShieldCheck size={17} className="mt-1 shrink-0 text-emerald-200" />
                {product?.warranty || "Warranty details available from the seller."}
              </p>
            </section>
          </aside>
        </div>
        <Link href="/products" className="mt-8 inline-flex items-center gap-2 text-sm font-bold text-slate-400 hover:text-white">
          <ArrowLeft size={17} /> Back to products
        </Link>
      </section>
    </main>
  );
}
