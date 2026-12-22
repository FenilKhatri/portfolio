import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // screenshots of sites are full of small text, which 75 would smudge
  images: { qualities: [75, 90] },
};

export default nextConfig;
