import hooks from "eslint-plugin-react-hooks";
import ts from "typescript-eslint";
export default [
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      ".output/**",
      ".tanstack/**",
      ".wrangler/**",
      "src/routeTree.gen.ts",
    ],
  },
  {
    plugins: { "react-hooks": hooks, "@typescript-eslint": ts.plugin },
    files: ["src/**/*.ts", "src/**/*.tsx"],
    languageOptions: {
      parser: ts.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      "no-dupe-else-if": "error",
      "no-duplicate-case": "error",
      "no-fallthrough": "error",
      "no-unsafe-finally": "error",
      "no-self-assign": "error",
      "no-async-promise-executor": "error",
      "no-constant-binary-expression": "error",
      "no-unreachable": "error",
    },
  },
];
