"use client";

import { MoveRight, ShieldCheck, Sparkles, Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  emptySiteCustomization,
  fetchSiteCustomization,
} from "@/utils/siteCustomization";

const DEFAULT_SHOWCASE_IMAGES = [
  "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=1400&q=85",
];
const LEGACY_DEFAULT_SHOWCASE_IMAGES = [
  "https://images.unsplash.com/photo-1441986300917-64674bd600d8",
  "https://images.unsplash.com/photo-1441984904996-e0b6ba687e04",
  "https://images.unsplash.com/photo-1472851294608-062f824d29cc",
];

const Hero = () => {
  const router = useRouter();
  const [activeSlide, setActiveSlide] = useState(0);
  const { data: homeData } = useQuery({
    queryKey: ["hero-home-products"],
    queryFn: async () => {
      const response = await fetch("/api/v1/products/get-home-products", { cache: "no-store" });
      return response.json().catch(() => ({}));
    },
    staleTime: 60_000,
  });
  const { data: customization = emptySiteCustomization } = useQuery({
    queryKey: ["site-customization"],
    queryFn: fetchSiteCustomization,
    staleTime: 60_000,
  });
  const slides = Array.isArray(homeData?.latestProducts)
    ? homeData.latestProducts
        .filter((product: any) =>
          Array.isArray(product?.images) &&
          product.images.some((image: any) => typeof image?.url === "string")
        )
        .slice(0, 5)
    : [];
  const savedShowcaseImages = customization.showcaseImages;
  const hasLegacyDefaultImages =
    savedShowcaseImages.length === 3 &&
    savedShowcaseImages.every(
      (image: string, index: number) =>
        image.split("?")[0] === LEGACY_DEFAULT_SHOWCASE_IMAGES[index]
    );
  const showcaseImages =
    savedShowcaseImages.length === 3 && !hasLegacyDefaultImages
      ? savedShowcaseImages
      : DEFAULT_SHOWCASE_IMAGES;

  useEffect(() => {
    setActiveSlide(0);
    if (showcaseImages.length < 2) return;
    const interval = window.setInterval(
      () => setActiveSlide((current) => (current + 1) % showcaseImages.length),
      5000
    );
    return () => window.clearInterval(interval);
  }, [showcaseImages.length]);

  return (
    <>
    <section className="relative isolate flex min-h-[500px] items-center overflow-hidden bg-[#0b0f19] py-9 text-white sm:min-h-[540px] lg:min-h-[580px]">
      <div
        aria-hidden="true"
        className="glow-pulse pointer-events-none absolute -left-36 top-0 size-[28rem] rounded-full bg-blue-600/20 blur-[100px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_48%,rgba(255,255,255,0.07),transparent_35%),linear-gradient(115deg,transparent_45%,rgba(255,255,255,0.035)_45.2%,transparent_45.6%)]"
      />

      <div className="relative mx-auto grid w-[92%] max-w-[1320px] grid-cols-1 items-center gap-8 md:grid-cols-2 lg:gap-12">
        <div className="fade-up relative z-10 py-3 md:py-6">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300 backdrop-blur">
            <span className="size-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_#34d399]" />
            ARJ GROUP · THE CONSIDERED MARKETPLACE
          </p>

          <h1 className="max-w-xl text-4xl font-semibold leading-[1.04] tracking-[-0.045em] text-white sm:text-5xl lg:text-6xl">
            Find the pieces
            <span className="mt-2 block bg-gradient-to-r from-blue-300 via-white to-emerald-300 bg-clip-text text-transparent">
              that make life feel exceptional.
            </span>
          </h1>

          <p className="mt-5 max-w-lg text-base leading-7 text-slate-300 sm:text-lg">
            Discover thoughtful essentials, distinctive collections, and
            independent sellers in one elevated marketplace.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => router.push("/products")}
              className="cta-shine group relative inline-flex min-h-12 items-center justify-center gap-3 overflow-hidden rounded-xl bg-sky-400 px-6 text-sm font-extrabold tracking-wide text-[#07111f] transition duration-300 hover:-translate-y-0.5 hover:bg-sky-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/40"
            >
              <span className="relative">Explore the collection</span>
              <MoveRight
                size={18}
                className="relative transition-transform duration-300 group-hover:translate-x-1"
              />
            </button>
            <button
              type="button"
              onClick={() => router.push("/shops")}
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/20 bg-white/[0.06] px-5 text-sm font-bold text-white transition duration-300 hover:border-white/40 hover:bg-white/10"
            >
              Meet the sellers
            </button>
          </div>

          <div className="mt-9 grid max-w-xl grid-cols-3 gap-3 border-t border-white/10 pt-5">
            {[
              { icon: Sparkles, label: "Curated finds" },
              { icon: Store, label: "Independent shops" },
              { icon: ShieldCheck, label: "Secure checkout" },
            ].map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-2 text-xs font-semibold text-slate-300"
              >
                <Icon className="size-4 shrink-0 text-emerald-300" />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative mx-auto h-[330px] w-full max-w-[560px] overflow-hidden rounded-[24px] border border-white/10 bg-white/[0.035] shadow-[0_24px_70px_rgba(0,0,0,.32)] md:h-[390px]">
          {showcaseImages.map((imageUrl: string, index: number) => {
            return (
              <button
                key={`${imageUrl}-${index}`}
                type="button"
                onClick={() => router.push("/products")}
                className={`absolute inset-0 overflow-hidden ${
                  activeSlide === index
                    ? "z-10 animate-[showcaseEnter_900ms_cubic-bezier(.16,1,.3,1)_both]"
                    : "pointer-events-none z-0 opacity-0 transition-all duration-700"
                }`}
                aria-label={`ARJ GROUP showcase image ${index + 1}`}
              >
                <img
                  src={imageUrl}
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = "/product-placeholder.svg";
                  }}
                  alt={`ARJ GROUP showcase ${index + 1}`}
                  loading={index === 0 ? "eager" : "lazy"}
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 to-transparent px-5 pb-5 pt-14 text-left">
                  <span className="block text-xs font-bold uppercase tracking-[0.18em] text-sky-300">ARJ COLLECTION</span>
                  <span className="mt-1 block truncate text-lg font-black text-white">Featured showcase {index + 1}</span>
                </span>
              </button>
            );
          })}
          {showcaseImages.length > 1 && (
            <div className="absolute bottom-3 right-4 z-20 flex gap-1.5">
              {showcaseImages.map((_: string, index: number) => (
                <button key={index} type="button" onClick={() => setActiveSlide(index)} aria-label={`Show slide ${index + 1}`} className={`h-1.5 rounded-full transition-all ${activeSlide === index ? "w-6 bg-sky-300" : "w-1.5 bg-white/50"}`} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
    <div className="overflow-hidden border-y border-sky-400/15 bg-[#0b1020] py-2.5" aria-label="Store announcements">
      <div className="marquee-track flex w-max items-center gap-10 whitespace-nowrap text-xs font-bold uppercase tracking-[0.12em] text-slate-300">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex items-center gap-10">
            {(slides.length ? slides : [{ title: "Marketplace highlights" }]).map((item: any, index: number) => (
              <span key={`${copy}-${item.id || item._id || item.slug || index}`} className="flex items-center gap-3">
                <span className="size-1.5 rounded-full bg-sky-300" />
                {item.title || "Marketplace highlights"}
              </span>
            ))}
            <span className="flex items-center gap-3"><span className="size-1.5 rounded-full bg-emerald-300" />Verified independent sellers</span>
            <span className="flex items-center gap-3"><span className="size-1.5 rounded-full bg-amber-300" />Secure checkout</span>
          </div>
        ))}
      </div>
    </div>
    </>
  );
};

export default Hero;
