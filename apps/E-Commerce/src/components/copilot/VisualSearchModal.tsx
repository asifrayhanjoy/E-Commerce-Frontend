"use client";

import { useState, useCallback, useRef, useEffect, FormEvent } from "react";
import {
  X,
  Image as ImageIcon,
  Camera,
  Upload,
  Loader2,
  CheckCircle,
  ShoppingBag,
  Tag,
  Target,
  Sparkles
} from "lucide-react";
import Link from "next/link";

type VisualSearchProduct = {
  id: string;
  title: string;
  slug: string;
  price: number;
  regularPrice?: number;
  stock: number;
  inStock: boolean;
  rating: number;
  reviewCount: number;
  imageUrl: string | null;
  shopName: string;
  similarityScore: number;
  matchExplanations: string[];
  visualMatchDetails: {
    colorMatch?: number;
    categoryMatch?: number;
    styleMatch?: number;
  };
};

type VisualSearchModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onAddToCart?: (productId: string, quantity: number) => void;
};

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export default function VisualSearchModal({ isOpen, onClose, onAddToCart }: VisualSearchModalProps) {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [results, setResults] = useState<VisualSearchProduct[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [queryId, setQueryId] = useState("");
  const [activeTab, setActiveTab] = useState<"upload" | "url">("upload");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState(20);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragActiveRef = useRef(false);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      dragActiveRef.current = true;
    } else if (e.type === "dragleave") {
      dragActiveRef.current = false;
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragActiveRef.current = false;

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (ACCEPTED_IMAGE_TYPES.includes(file.type) && file.size <= MAX_FILE_SIZE) {
        setImageFile(file);
        setImagePreview(URL.createObjectURL(file));
        setError("");
      } else {
        setError(file.size > MAX_FILE_SIZE
          ? "File size exceeds 10MB limit"
          : "Please upload a valid image file (JPEG, PNG, WebP, GIF)");
      }
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (ACCEPTED_IMAGE_TYPES.includes(file.type) && file.size <= MAX_FILE_SIZE) {
        setImageFile(file);
        setImagePreview(URL.createObjectURL(file));
        setError("");
      } else {
        setError(file.size > MAX_FILE_SIZE
          ? "File size exceeds 10MB limit"
          : "Please upload a valid image file (JPEG, PNG, WebP, GIF)");
      }
      e.target.value = "";
    }
  };

  const handleUrlSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const url = imageUrl.trim();
    if (!url) {
      setError("Please enter an image URL");
      return;
    }
    try {
      new URL(url); // Validate URL
      await performVisualSearch(url);
    } catch {
      setError("Please enter a valid URL");
    }
  };

  const handleUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!imageFile) {
      setError("Please select an image first");
      return;
    }
    await performVisualSearch(imageFile);
  };

  const performVisualSearch = async (input: File | string) => {
    setIsLoading(true);
    setError("");
    setResults([]);

    try {
      const formData = new FormData();

      if (input instanceof File) {
        formData.append("image", input);
      } else {
        formData.append("imageUrl", input);
      }

      if (budgetMin) formData.append("budgetMin", budgetMin);
      if (budgetMax) formData.append("budgetMax", budgetMax);
      if (category) formData.append("category", category);
      formData.append("limit", limit.toString());

      const response = await fetch("/api/v1/search/visual", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Visual search failed");
      }

      setResults(data.data.products || []);
      setQueryId(data.data.queryId || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Visual search failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddToCart = (productId: string) => {
    if (onAddToCart) {
      onAddToCart(productId, 1);
    }
  };

  const getSimilarityColor = (score: number) => {
    if (score >= 0.85) return "text-emerald-400 bg-emerald-400/20 border-emerald-400/30";
    if (score >= 0.7) return "text-sky-400 bg-sky-400/20 border-sky-400/30";
    if (score >= 0.5) return "text-amber-400 bg-amber-400/20 border-amber-400/30";
    return "text-slate-400 bg-slate-400/20 border-slate-400/30";
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(price);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="visual-search-title">
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl border border-slate-200/30 bg-white shadow-[0_25px_80px_rgba(0,0,0,0.4)]">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-slate-200/30 px-6 py-4 bg-gradient-to-r from-slate-50 to-white">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-[0_4px_16px_rgba(34,211,238,0.4)]">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 id="visual-search-title" className="text-lg font-bold text-slate-900">Visual Search</h2>
              <p className="text-sm text-slate-500">Find products by uploading an image or pasting an image URL</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            aria-label="Close visual search"
          >
            <X size={20} />
          </button>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {!isLoading && results.length === 0 && (
            <>
              {/* Input Section */}
              <div className="space-y-6">
                {/* Tabs */}
                <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab("upload")}
                    className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-all ${
                      activeTab === "upload"
                        ? "bg-white text-sky-600 shadow-sm"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    <Upload size={18} />
                    <span>Upload Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("url")}
                    className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-all ${
                      activeTab === "url"
                        ? "bg-white text-sky-600 shadow-sm"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    <ImageIcon size={18} />
                    <span>Image URL</span>
                  </button>
                </div>

                {/* Upload Tab */}
                {activeTab === "upload" && (
                  <form onSubmit={handleUploadSubmit} className="space-y-4">
                    {/* Drop Zone */}
                    <div
                      className={`relative rounded-2xl border-2 border-dashed transition-all ${
                        dragActiveRef.current
                          ? "border-sky-400 bg-sky-50"
                          : "border-slate-200 hover:border-sky-300"
                      }`}
                      onDragEnter={handleDrag}
                      onDragLeave={handleDrag}
                      onDragOver={handleDrag}
                      onDrop={handleDrop}
                    >
                      <label htmlFor="visual-search-file" className="flex flex-col items-center justify-center p-8 cursor-pointer">
                        <div className="flex flex-col items-center gap-3">
                          <div className="grid size-16 place-items-center rounded-full bg-sky-100 text-sky-600">
                            <Camera size={28} />
                          </div>
                          <div className="text-center">
                            <p className="text-base font-medium text-slate-700">
                              Drag & drop an image here, or click to browse
                            </p>
                            <p className="mt-1 text-sm text-slate-500">
                              JPEG, PNG, WebP, GIF · Up to 10MB
                            </p>
                          </div>
                        </div>
                        <input
                          id="visual-search-file"
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handleFileSelect}
                          className="hidden"
                          ref={fileInputRef}
                        />
                      </label>
                    </div>

                    {/* Preview */}
                    {imagePreview && (
                      <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                        <img
                          src={imagePreview}
                          alt="Preview"
                          className="w-full h-auto max-h-64 object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setImageFile(null);
                            setImagePreview(null);
                            if (imagePreview.startsWith("blob:")) {
                              URL.revokeObjectURL(imagePreview);
                            }
                          }}
                          className="absolute top-2 right-2 rounded-full bg-black/50 p-1 text-white hover:bg-black/70 transition-colors"
                          aria-label="Remove image"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    )}

                    {/* Filters */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                      <h3 className="font-semibold text-slate-900">Filters (Optional)</h3>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="budget-min" className="block text-sm font-medium text-slate-700 mb-1">
                            Min Price ($)
                          </label>
                          <input
                            id="budget-min"
                            type="number"
                            min="0"
                            step="0.01"
                            value={budgetMin}
                            onChange={(e) => setBudgetMin(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="budget-max" className="block text-sm font-medium text-slate-700 mb-1">
                            Max Price ($)
                          </label>
                          <input
                            id="budget-max"
                            type="number"
                            min="0"
                            step="0.01"
                            value={budgetMax}
                            onChange={(e) => setBudgetMax(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="category" className="block text-sm font-medium text-slate-700 mb-1">
                            Category
                          </label>
                          <select
                            id="category"
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 outline-none"
                          >
                            <option value="">All Categories</option>
                            <option value="electronics">Electronics</option>
                            <option value="clothing">Clothing</option>
                            <option value="shoes">Shoes</option>
                            <option value="home">Home & Garden</option>
                            <option value="beauty">Beauty</option>
                            <option value="sports">Sports</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="limit" className="block text-sm font-medium text-slate-700 mb-1">
                            Max Results
                          </label>
                          <select
                            id="limit"
                            value={limit}
                            onChange={(e) => setLimit(Number(e.target.value))}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 outline-none"
                          >
                            <option value="10">10</option>
                            <option value="20">20</option>
                            <option value="30">30</option>
                            <option value="50">50</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={!imageFile || isLoading}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-3 text-base font-semibold text-white shadow-[0_4px_16px_rgba(34,211,238,0.4)] transition-all duration-200 hover:from-sky-400 hover:to-blue-500 hover:shadow-[0_6px_20px_rgba(34,211,238,0.55)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:from-sky-500 disabled:hover:to-blue-600"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 size={20} className="animate-spin" />
                          <span>Searching...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={20} />
                          <span>Search Similar Products</span>
                        </>
                      )}
                    </button>
                  </form>
                )}

                {/* URL Tab */}
                {activeTab === "url" && (
                  <form onSubmit={handleUrlSubmit} className="space-y-4">
                    <div>
                      <label htmlFor="image-url" className="block text-sm font-medium text-slate-700 mb-1">
                        Image URL
                      </label>
                      <input
                        id="image-url"
                        type="url"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="https://example.com/image.jpg"
                        className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 outline-none"
                      />
                    </div>

                    {/* Filters (same as upload tab) */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                      <h3 className="font-semibold text-slate-900">Filters (Optional)</h3>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="url-budget-min" className="block text-sm font-medium text-slate-700 mb-1">
                            Min Price ($)
                          </label>
                          <input
                            id="url-budget-min"
                            type="number"
                            min="0"
                            step="0.01"
                            value={budgetMin}
                            onChange={(e) => setBudgetMin(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="url-budget-max" className="block text-sm font-medium text-slate-700 mb-1">
                            Max Price ($)
                          </label>
                          <input
                            id="url-budget-max"
                            type="number"
                            min="0"
                            step="0.01"
                            value={budgetMax}
                            onChange={(e) => setBudgetMax(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="url-category" className="block text-sm font-medium text-slate-700 mb-1">
                            Category
                          </label>
                          <select
                            id="url-category"
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 outline-none"
                          >
                            <option value="">All Categories</option>
                            <option value="electronics">Electronics</option>
                            <option value="clothing">Clothing</option>
                            <option value="shoes">Shoes</option>
                            <option value="home">Home & Garden</option>
                            <option value="beauty">Beauty</option>
                            <option value="sports">Sports</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="url-limit" className="block text-sm font-medium text-slate-700 mb-1">
                            Max Results
                          </label>
                          <select
                            id="url-limit"
                            value={limit}
                            onChange={(e) => setLimit(Number(e.target.value))}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 outline-none"
                          >
                            <option value="10">10</option>
                            <option value="20">20</option>
                            <option value="30">30</option>
                            <option value="50">50</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={!imageUrl.trim() || isLoading}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-3 text-base font-semibold text-white shadow-[0_4px_16px_rgba(34,211,238,0.4)] transition-all duration-200 hover:from-sky-400 hover:to-blue-500 hover:shadow-[0_6px_20px_rgba(34,211,238,0.55)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:from-sky-500 disabled:hover:to-blue-600"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 size={20} className="animate-spin" />
                          <span>Searching...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={20} />
                          <span>Search Similar Products</span>
                        </>
                      )}
                    </button>
                  </form>
                )}

                {/* Error */}
                {error && (
                  <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                    {error}
                  </div>
                )}
              </div>
              </>
            )}

            {/* Results Section */}
            {results.length > 0 && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">Found {results.length} similar products</h3>
                    <p className="text-sm text-slate-500">
                      {queryId && `Query ID: ${queryId.slice(0, 8)}...`} · Sorted by visual similarity
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setResults([]);
                      setImageFile(null);
                      setImagePreview(null);
                      setImageUrl("");
                    }}
                    className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                  >
                    New Search
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {results.map((product) => (
                    <Link
                      key={product.id}
                      href={`/product/${encodeURIComponent(product.slug)}`}
                      className="group relative flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden transition-all duration-200 hover:border-sky-300 hover:shadow-lg"
                    >
                      {/* Similarity Badge */}
                      <div className="absolute top-2 left-2 z-10 flex items-center gap-1 rounded-full bg-white/90 backdrop-blur-sm px-2.5 py-1 text-xs font-bold border shadow-sm">
                        <Target size={10} className={getSimilarityColor(product.similarityScore)} />
                        <span className={getSimilarityColor(product.similarityScore).replace("border-", "").replace("bg-", "text-")}>
                          {Math.round(product.similarityScore * 100)}%
                        </span>
                      </div>

                      {/* Wishlist/Quick Actions */}
                      <div className="absolute top-2 right-2 z-10 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            handleAddToCart(product.id);
                          }}
                          className="grid size-9 place-items-center rounded-full bg-white/90 backdrop-blur-sm text-slate-600 shadow-sm hover:bg-sky-500 hover:text-white transition-all"
                          aria-label="Add to cart"
                        >
                          <ShoppingBag size={18} />
                        </button>
                      </div>

                      {/* Image */}
                      <div className="relative aspect-square bg-slate-50 overflow-hidden">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.title}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-slate-300">
                            <ImageIcon size={32} />
                          </div>
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex flex-1 flex-col p-4">
                        <span className="mb-2 text-xs font-medium text-sky-600">{product.shopName}</span>
                        <h4 className="mb-2 line-clamp-2 text-sm font-semibold text-slate-900 group-hover:text-sky-600 transition-colors">
                          {product.title}
                        </h4>

                        {/* Match Explanations */}
                        {product.matchExplanations.length > 0 && (
                          <div className="mb-3 flex flex-wrap gap-1.5">
                            {product.matchExplanations.slice(0, 2).map((explanation, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-700"
                              >
                                <CheckCircle size={9} />
                                {explanation}
                              </span>
                            ))}
                            {product.matchExplanations.length > 2 && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                +{product.matchExplanations.length - 2} more
                              </span>
                            )}
                          </div>
                        )}

                        {/* Visual Match Details */}
                        {product.visualMatchDetails && (
                          <div className="mb-3 flex items-center gap-3 text-[10px] text-slate-500">
                            {product.visualMatchDetails.colorMatch !== undefined && (
                              <span className="flex items-center gap-1">
                                <Tag size={10} />
                                Color: {Math.round(product.visualMatchDetails.colorMatch * 100)}%
                              </span>
                            )}
                            {product.visualMatchDetails.categoryMatch !== undefined && (
                              <span className="flex items-center gap-1">
                                <Target size={10} />
                                Category: {Math.round(product.visualMatchDetails.categoryMatch * 100)}%
                              </span>
                            )}
                            {product.visualMatchDetails.styleMatch !== undefined && (
                              <span className="flex items-center gap-1">
                                <Sparkles size={10} />
                                Style: {Math.round(product.visualMatchDetails.styleMatch * 100)}%
                              </span>
                            )}
                          </div>
                        )}

                        <div className="mt-auto flex items-center justify-between">
                          <div className="flex items-baseline gap-2">
                            <span className="font-bold text-slate-900">{formatPrice(product.price)}</span>
                            {product.regularPrice && product.regularPrice > product.price && (
                              <span className="text-sm line-through text-slate-400">{formatPrice(product.regularPrice)}</span>
                            )}
                          </div>
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            product.inStock ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                          }`}>
                            {product.inStock ? "In Stock" : "Out of Stock"}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>

                {results.length === 0 && !isLoading && (
                  <div className="py-12 text-center">
                    <ImageIcon size={48} className="mx-auto text-slate-300" />
                    <h3 className="mt-4 text-lg font-semibold text-slate-900">No similar products found</h3>
                    <p className="mt-2 text-slate-500">Try adjusting your filters or uploading a different image</p>
                  </div>
                )}
              </div>
            )}
        </div>
      </div>
    </div>
  );
}