const upstream = (
  process.env.BATIK_API_ORIGIN || "http://127.0.0.1:8000"
).replace(/\/$/, "");
export default {
  poweredByHeader: false,
  reactStrictMode: true,
  async rewrites() {
    return [{ source: "/api/:path*", destination: upstream + "/api/:path*" }];
  },
};
