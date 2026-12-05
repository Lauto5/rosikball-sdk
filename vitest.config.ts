import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const resolvePath = (path: string): string =>
  fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@domain\/(.*)$/, replacement: `${resolvePath("./src/domain")}/$1` },
      {
        find: /^@application\/(.*)$/,
        replacement: `${resolvePath("./src/application")}/$1`,
      },
      {
        find: /^@infrastructure\/(.*)$/,
        replacement: `${resolvePath("./src/infrastructure")}/$1`,
      },
      {
        find: /^@presentation\/(.*)$/,
        replacement: `${resolvePath("./src/presentation")}/$1`,
      },
    ],
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
