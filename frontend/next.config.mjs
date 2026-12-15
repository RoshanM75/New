const upstream = (
  process.env.BATIK_API_ORIGIN ||
  "http://127.0.0.1:" + (process.env.BATIK_API_PORT || "8000")
).replace(/\/$/, "");
export default {
  poweredByHeader: false,
  reactStrictMode: true,
  // A collection can contain twelve 3 MiB originals plus its multipart envelope.
  experimental: { proxyClientMaxBodySize: "38mb" },
  async rewrites() {
    return [{ source: "/api/:path*", destination: upstream + "/api/:path*" }];
  },
};
