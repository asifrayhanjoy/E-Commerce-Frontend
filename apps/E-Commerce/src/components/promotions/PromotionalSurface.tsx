"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import {
  emptySiteCustomization,
  fetchSiteCustomization,
} from "@/utils/siteCustomization";
import {
  markOwnershipPopupSeen,
  wasOwnershipPopupSeen,
} from "@/utils/ownershipPopup";

type ShopBanner = {
  topBannerImageUrl?: string;
  topBannerHeadline?: string;
  topBannerBadge?: string;
  topBannerCtaLink?: string;
  topBannerActive?: boolean;
};

const sellerAppUrl =
  process.env.NEXT_PUBLIC_SELLER_APP_URL || "http://localhost:6002";
const sellerRegistrationUrl = `${sellerAppUrl.replace(/\/+$/, "")}/register`;

export default function PromotionalSurface() {
  const pathname = usePathname();
  const router = useRouter();
  const [ownershipPopupOpen, setOwnershipPopupOpen] = useState(false);
  const [shopBanner, setShopBanner] = useState<ShopBanner | null>(null);
  const { data: customization = emptySiteCustomization } = useQuery({
    queryKey: ["site-customization"],
    queryFn: fetchSiteCustomization,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (wasOwnershipPopupSeen()) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      markOwnershipPopupSeen();
      setOwnershipPopupOpen(true);
    }, 5000);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    const shopMatch = pathname.match(/^\/(?:shop|shops)\/([^/?]+)/);
    if (!shopMatch) {
      setShopBanner(null);
      return;
    }

    let active = true;
    fetch("/api/v1/products/get-filtered-shops?page=1&limit=100")
      .then((response) => response.json())
      .then((result) => {
        if (!active) return;
        const shops = result?.shops || result?.data?.shops || [];
        const shop = shops.find(
          (item: any) => (item.id || item._id) === shopMatch[1]
        );
        setShopBanner(shop || null);
      })
      .catch(() => setShopBanner(null));

    return () => {
      active = false;
    };
  }, [pathname]);

  const dismissOwnershipPopup = () => {
    markOwnershipPopupSeen();
    setOwnershipPopupOpen(false);
  };

  const isShopOrProductView =
    /^\/(?:shop|shops|product)\//.test(pathname);
  const activeShopBanner =
    isShopOrProductView && shopBanner?.topBannerActive ? shopBanner : null;
  const globalBanner = isShopOrProductView
    ? null
    : customization.topBannerActive
      ? customization
      : null;
  const banner = activeShopBanner || globalBanner;

  const openBanner = () => {
    if (banner?.topBannerCtaLink) {
      router.push(banner.topBannerCtaLink);
    }
  };

  return (
    <>
      {banner && (
        <button
          type="button"
          onClick={openBanner}
          className="relative block min-h-16 w-full overflow-hidden bg-[#111827] text-left text-white"
          aria-label={banner.topBannerHeadline || "Promotional offer"}
        >
          {banner.topBannerImageUrl ? (
            <img
              src={banner.topBannerImageUrl}
              alt=""
              loading="eager"
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-[linear-gradient(90deg,#0f172a,#1d4ed8,#0891b2)]" />
          )}
          <div aria-hidden="true" className="particle-drift absolute inset-0" />
          <div className="relative mx-auto flex min-h-16 max-w-[1320px] items-center justify-center gap-3 px-5 py-3 text-center">
            {banner.topBannerBadge && (
              <span className="rounded-full border border-white/20 bg-black/25 px-3 py-1 text-[10px] font-black uppercase tracking-[0.16em]">
                {banner.topBannerBadge}
              </span>
            )}
            <strong className="text-sm font-black sm:text-base">
              {banner.topBannerHeadline || "Discover today’s best offers"}
            </strong>
          </div>
        </button>
      )}

      {ownershipPopupOpen && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/70 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Promotional offer">
          <div className="promotion-popup-enter relative w-full max-w-[620px] overflow-hidden rounded-[26px] border border-white/15 bg-[#111827] shadow-[0_30px_100px_rgba(0,0,0,.55)]">
            <button type="button" onClick={dismissOwnershipPopup} aria-label="Close promotion" className="absolute right-4 top-4 z-20 grid size-10 place-items-center rounded-full bg-black/55 text-white transition hover:rotate-90 hover:bg-black/80">
              <X size={20} />
            </button>
            {customization.welcomePopupImageUrl ? (
              <img src={customization.welcomePopupImageUrl} alt="" loading="eager" className="h-[260px] w-full object-cover" />
            ) : (
              <div className="relative h-[260px] overflow-hidden bg-[linear-gradient(135deg,#ff6b35,#f7c59f)]">
                <div aria-hidden="true" className="particle-drift absolute inset-0" />
                <div className="absolute inset-0 grid place-items-center text-center text-slate-950">
                  <div>
                    <p className="text-xs font-black tracking-[0.28em]">ARJ GROUP</p>
                    <p className="mt-3 text-4xl font-black">SELLER</p>
                    <p className="text-5xl font-black leading-none">PARTNER</p>
                  </div>
                </div>
              </div>
            )}
            <div className="p-6 text-center">
              <span className="inline-flex rounded-full bg-sky-400 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-slate-950">
                Seller ownership & partner program
              </span>
              <h2 className="mt-3 text-2xl font-black text-white">
                Own Your Digital Storefront on ARJ GROUP
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-300">
                Build your brand, reach new customers, and grow with our seller community.
              </p>
              <a
                href={sellerRegistrationUrl}
                onClick={dismissOwnershipPopup}
                className="mt-5 inline-flex rounded-xl bg-sky-400 px-6 py-3 text-sm font-black text-slate-950 transition hover:-translate-y-0.5 hover:bg-sky-300"
              >
                Become A Seller
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
