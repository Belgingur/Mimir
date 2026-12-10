import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "coverage/**",
      "node_modules/**",
      "public/data/**",
      "scales/**",
      "src/vendor/bel-meteogram/bel-meteogram.js",
    ],
  },
  tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // The app and its tests are published; folders that aren't (an edition's
    // own code, server code, release tooling) must stay out of their imports.
    files: ["src/**", "tests/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(\\.\\./)+(edition|server|export|internal-docs)(/|$)",
              message: "src/ and tests/ are published, so they can't import a private folder.",
            },
          ],
        },
      ],
    },
  },
);
