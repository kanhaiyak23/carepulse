import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    coverage: {
      include: ["lib/**", "middleware.ts", "app/api/payment/create-order/**", "app/api/payment/verify/**"],
      exclude: ["lib/appwrite.config.ts"],
    },
  },
});
