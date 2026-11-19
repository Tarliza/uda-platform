import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Unified Digital Alliance", short_name: "UDA",
    description: "Uniting Talent. Building Futures.", start_url: "/", display: "standalone",
    background_color: "#ffffff", theme_color: "#10253D",
    icons: [192, 512].map(size => ({
      src: `/brand/uda-icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose: "any",
    })),
  };
}
