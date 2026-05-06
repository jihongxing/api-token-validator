module.exports = {
  root: true,
  env: {
    es2022: true,
    jest: true,
    node: true
  },
  extends: ['eslint:recommended'],
  parserOptions: {
    ecmaVersion: 'latest'
  },
  ignorePatterns: ['coverage/', 'dist/', 'node_modules/'],
  rules: {
    'no-console': 'off'
  }
};
