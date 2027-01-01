import js from "@eslint/js";
import globals from "globals";

export default [
  // 发布产物是 esbuild + maplibre-gl 的打包结果，第三方压缩代码不参与 ESLint
  { ignores: ["node_modules/", "custom_components/**/frontend/*.js"] },
  js.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { ...globals.browser },
    },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
];
