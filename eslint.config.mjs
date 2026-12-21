import nextConfig from "eslint-config-next";

const config = [
  {
    ignores: [".next/**", "out/**", ".wrangler/**", "node_modules/**"],
  },
  ...nextConfig,
];

export default config;
