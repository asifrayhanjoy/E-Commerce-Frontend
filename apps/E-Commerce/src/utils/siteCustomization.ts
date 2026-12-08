import { getImageUrl } from "./shopImages";

export type SiteCustomization = {
  logoUrl: string;
  bannerUrl: string;
  topBannerImageUrl: string;
  topBannerHeadline: string;
  topBannerBadge: string;
  topBannerCtaLink: string;
  topBannerActive: boolean;
  welcomePopupTitle: string;
  welcomePopupOfferBadge: string;
  welcomePopupImageUrl: string;
  welcomePopupCtaLink: string;
  welcomePopupActive: boolean;
  showcaseImages: string[];
};

export const emptySiteCustomization: SiteCustomization = {
  logoUrl: "",
  bannerUrl: "",
  topBannerImageUrl: "",
  topBannerHeadline: "",
  topBannerBadge: "",
  topBannerCtaLink: "",
  topBannerActive: false,
  welcomePopupTitle: "",
  welcomePopupOfferBadge: "",
  welcomePopupImageUrl: "",
  welcomePopupCtaLink: "",
  welcomePopupActive: true,
  showcaseImages: [],
};

export const fetchSiteCustomization = async () => {
  const response = await fetch("/api/site/customization", {
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  const customization =
    data?.customization ?? data?.data ?? data ?? {};

  return {
    logoUrl: getImageUrl(
      customization.logoUrl,
      customization.logo,
      customization.siteLogo,
      customization.profilePhoto,
      customization.profilePhotoUrl,
      customization.profileImage,
      customization.profileImageUrl,
      customization.avatar,
      customization.avatarUrl,
      customization.image,
      customization.imageUrl
    ),
    bannerUrl: getImageUrl(
      customization.bannerUrl,
      customization.banner,
      customization.siteBanner,
      customization.coverPhoto,
      customization.coverPhotoUrl,
      customization.coverImage,
      customization.coverImageUrl,
      customization.coverBanner,
      customization.coverBannerUrl
    ),
    topBannerImageUrl: getImageUrl(customization.topBannerImageUrl),
    topBannerHeadline: String(customization.topBannerHeadline || ""),
    topBannerBadge: String(customization.topBannerBadge || ""),
    topBannerCtaLink: String(customization.topBannerCtaLink || ""),
    topBannerActive: customization.topBannerActive === true,
    welcomePopupTitle: String(customization.welcomePopupTitle || ""),
    welcomePopupOfferBadge: String(customization.welcomePopupOfferBadge || ""),
    welcomePopupImageUrl: getImageUrl(customization.welcomePopupImageUrl),
    welcomePopupCtaLink: String(customization.welcomePopupCtaLink || ""),
    welcomePopupActive: customization.welcomePopupActive !== false,
    showcaseImages: Array.isArray(customization.showcaseImages)
      ? customization.showcaseImages
          .filter((url: unknown): url is string =>
            typeof url === "string" && url.trim().length > 0
          )
          .slice(0, 3)
      : [],
  };
};
