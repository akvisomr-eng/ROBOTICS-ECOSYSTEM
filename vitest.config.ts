import { defineConfig } from "vitest/config";
import path from "node:path";

const r = (p: string) => path.resolve(__dirname, p);

export default defineConfig({
  resolve: {
    alias: {
      "@robotics/shared-types": r("packages/shared-types/src/index.ts"),
      "@robotics/robotics-core": r("packages/robotics-core/src/index.ts"),
      "@robotics/parts-catalog": r("packages/parts-catalog/src/index.ts"),
      "@robotics/component-compatibility": r("packages/component-compatibility/src/index.ts"),
      "@robotics/robot-builder": r("packages/robot-builder/src/index.ts"),
      "@robotics/command-library": r("packages/command-library/src/index.ts"),
      "@robotics/telemetry-engine": r("packages/telemetry-engine/src/index.ts"),
      "@robotics/safety-engine": r("packages/safety-engine/src/index.ts"),
      "@robotics/auth": r("packages/auth/src/index.tsx"),
      "@robotics/entitlements": r("packages/entitlements/src/index.ts"),
      "@robotics/simulation-orchestrator": r("packages/simulation-orchestrator/src/index.ts"),
      "@robotics/ai-copilot": r("packages/ai-copilot/src/index.ts"),
      "@robotics/i18n/client": r("packages/i18n/src/client.tsx"),
      "@robotics/ai-companion": r("packages/ai-companion/src/index.ts"),
      "@robotics/lab-sim": r("packages/lab-sim/src/index.ts"),
      "@robotics/i18n": r("packages/i18n/src/index.ts"),
    },
  },
  test: {
    include: ["packages/*/tests/**/*.test.ts", "supabase/functions/**/*.test.ts"],
    environment: "node",
  },
});
