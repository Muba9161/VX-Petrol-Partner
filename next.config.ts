import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Keep generated agent docs out of the project root (project rule: generated .md lives in local-docs/).
  agentRules: false,
  experimental: { agentUpgrade: false },
};
export default nextConfig;
