import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    "@robotics/shared-types",
    "@robotics/robotics-core",
    "@robotics/parts-catalog",
    "@robotics/component-compatibility",
    "@robotics/robot-builder",
    "@robotics/command-library",
  ],
};

export default nextConfig;
