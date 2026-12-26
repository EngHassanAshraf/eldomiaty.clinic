import type { NextConfig } from "next";
import { SITE_HOST, SITE_WWW_HOST } from "./src/lib/site";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: SITE_HOST },
      { protocol: "https", hostname: SITE_WWW_HOST },
    ],
  },
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  webpack: (config) => {
    config.resolve.fallback = {
      ...(config.resolve.fallback || {}),
      crypto: require.resolve('crypto-browserify'),
      stream: require.resolve('stream-browserify'),
    };
    return config;
  },
};

export default nextConfig;
