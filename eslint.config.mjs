
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,

  // Ignore generated files and historical project backups.
  globalIgnores([
    ".next/**",
    ".next-build-error-backup/**",
    "out/**",
    "build/**",
    "backup/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
