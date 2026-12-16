import type { NextConfig } from "next";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  basePath,
  transpilePackages: [
    "@robotics/ai-companion",
    "@robotics/i18n",
    "@robotics/ai-copilot",
    "@robotics/shared-types",
    "@robotics/robotics-core",
    "@robotics/parts-catalog",
    "@robotics/component-compatibility",
    "@robotics/robot-builder",
    "@robotics/lab-sim",
    "@robotics/board-scripts",
    "@robotics/command-library",
    "@robotics/auth",
    "@robotics/simulation-orchestrator",
  ],
};

export default nextConfig;
