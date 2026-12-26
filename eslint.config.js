import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

// PII guard: a phone number passed straight into console.* (as an argument or a
// template-literal slot). Wrapped forms — redactPhoneNumber(x), x.slice(-4) —
// are not direct children, so they pass.
const PHONE_ID = "/^(phone|phoneNumber|waId|wa_id)$/";
const PHONE_MESSAGE = 'Phone numbers are PII — log redactPhoneNumber(x) (or x.slice(-4)), never the raw value.';
const rawPhoneInLog = [' >', ' > TemplateLiteral >'].flatMap((slot) => [
  `CallExpression[callee.object.name='console']${slot} Identifier[name=${PHONE_ID}]`,
  `CallExpression[callee.object.name='console']${slot} MemberExpression[property.name=${PHONE_ID}]`,
  `CallExpression[callee.object.name='console']${slot} MemberExpression[property.name='from'][object.name=/[mM](essage|sg)$/]`,
]).map((selector) => ({ selector, message: PHONE_MESSAGE }));

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'tests/**/*.ts'],
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'quotes': ['error', 'single'],
      'semi': ['error', 'always'],
      'indent': ['error', 2],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-syntax': ['error', ...rawPhoneInLog],
    },
  },
  {
    ignores: ['dist/', 'node_modules/', 'prisma/'],
  },
);
