/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Hosts (other than localhost) allowed to reach dev-only assets and endpoints
  allowedDevOrigins: ['9pillars.co.in'],
  typescript: {
    // Allows type checking via npm run typecheck with dedicated memory instead of stalling dev server
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
