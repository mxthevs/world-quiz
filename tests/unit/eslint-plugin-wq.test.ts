import { RuleTester } from 'eslint';
import { describe, it } from 'vitest';
import tseslint from 'typescript-eslint';
import wq from '../../tools/eslint-plugin-wq.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const rule = wq.rules!['arrow-body-multiline']!;
const tester = new RuleTester({ languageOptions: { parser: tseslint.parser } });

tester.run('wq/arrow-body-multiline', rule, {
  valid: [
    'const f = (a) => a + 1;',
    'const f = (a) => {\n  return a + 1;\n};',
    // A parenthesized body that opens on the `=>` line (JSX, object literals) is fine.
    'const f = () => (\n  { a: 1 }\n);',
  ],
  // The fixer keeps the whitespace after `=>`; Prettier then joins `=>` and `{`.
  invalid: [
    {
      code: 'const f = (a: number): number =>\n  longFunctionName(a, a);',
      output: 'const f = (a: number): number =>\n  {\nreturn longFunctionName(a, a);\n};',
      errors: [{ messageId: 'useBlock' }],
    },
    {
      code: 'const f = () =>\n  ({ a: 1 });',
      output: 'const f = () =>\n  {\nreturn { a: 1 };\n};',
      errors: [{ messageId: 'useBlock' }],
    },
    {
      // Comments between `=>` and the body are left to a human.
      code: 'const f = () => // why\n  g();',
      output: null,
      errors: [{ messageId: 'useBlock' }],
    },
  ],
});
