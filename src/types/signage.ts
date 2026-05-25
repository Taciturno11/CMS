export type MediaType = "image" | "video";

export type MediaItem = {
  id: string;
  type: MediaType;
  src: string;
  name: string;
};

export type MenuItem = {
  tag: string;
  title: string;
  description: string;
  price: string;
};

export type SignageState = {
  meta: {
    liveUpdatedAt: number;
  };
  brand: {
    eyebrow: string;
    title: string;
  };
  settings: {
    rotationSeconds: number;
    showHero: boolean;
    showMenu: boolean;
    showVideo: boolean;
    showGallery: boolean;
    mediaItems: MediaItem[];
    galleryImages?: string[];
  };
  hero: {
    kicker: string;
    title: string;
    subtitle: string;
    offerBadge: string;
    price: string;
    note: string;
    imageSrc: string;
    imageAlt: string;
  };
  menu: {
    kicker: string;
    title: string;
    subtitle: string;
    items: MenuItem[];
    bannerLabel: string;
    bannerText: string;
    bannerHighlight: string;
  };
  video: {
    kicker: string;
    title: string;
    description: string;
    src: string;
  };
};

export type SaveTone = "neutral" | "success" | "warning" | "dark";
