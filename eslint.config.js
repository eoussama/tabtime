import dx from "@eoussama/dx";



export default dx({
  svelte: true,
  ignores: [".output", ".wxt"],
  rules: {
    // Tests run on the built-in node:test runner.
    "test/no-import-node-test": "off",
  },
});
