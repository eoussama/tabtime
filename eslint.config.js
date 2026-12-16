import dx from "@eoussama/dx";



export default dx({
  svelte: true,
  ignores: [".output", ".wxt", ".stryker-tmp", "coverage", "playwright-report", "reports", "test-results"],
}, {
  // Tests trade strict typing and documentation for readability.
  files: ["test/**"],
  rules: {
    "ts/no-explicit-any": "off",
    "jsdoc/require-returns": "off",
    "jsdoc/require-param": "off",
    "jsdoc/require-param-description": "off",
    "no-console": "off",
  },
});
