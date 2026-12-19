// @ts-check
/**
 * Arrow functions whose expression body does not fit on the `=>` line must use a block body with an
 * explicit `return`. Prettier breaks the line after `=>` exactly when the arrow exceeds `printWidth`,
 * so "the body starts on a later line than `=>`" is the test. Short arrows stay concise.
 *
 * Bad:
 *   const f = (a: unknown, b: unknown): number =>
 *     longFunctionName(f(a), f(b));
 * Good:
 *   const f = (a: unknown, b: unknown): number => {
 *     return longFunctionName(f(a), f(b));
 *   };
 */

/** @type {import('eslint').Rule.RuleModule} */
const arrowBodyMultiline = {
  meta: {
    type: 'layout',
    fixable: 'code',
    schema: [],
    docs: {
      description:
        'Require a block body with an explicit return when an arrow body starts on a new line',
    },
    messages: {
      useBlock:
        'This arrow function does not fit on one line: use a block body with an explicit return.',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode;
    return {
      ArrowFunctionExpression(node) {
        const body = node.body;
        if (body.type === 'BlockStatement') return;

        const arrow = sourceCode.getTokenBefore(body, {
          filter: (token) => token.type === 'Punctuator' && token.value === '=>',
        });
        const first = arrow && sourceCode.getTokenAfter(arrow);
        if (!arrow || !first || first.loc.start.line === arrow.loc.end.line) return;

        context.report({
          node: body,
          messageId: 'useBlock',
          fix(fixer) {
            // Leave arrows with comments between `=>` and the body to a human.
            if (sourceCode.getCommentsAfter(arrow).length > 0) return null;
            if (!body.range) return null;

            // Skip the parentheses around the body, e.g. `=> ({ a })`.
            let end = body.range[1];
            let last = sourceCode.getLastToken(body);
            for (
              let token = first;
              token.range[0] < body.range[0] && token.value === '(';
              token = /** @type {NonNullable<typeof token>} */ (sourceCode.getTokenAfter(token))
            ) {
              const closing = last && sourceCode.getTokenAfter(last);
              if (!closing || closing.value !== ')') return null;
              last = closing;
              end = closing.range[1];
            }

            return fixer.replaceTextRange(
              [first.range[0], end],
              `{\nreturn ${sourceCode.getText(body)};\n}`,
            );
          },
        });
      },
    };
  },
};

/** @type {import('eslint').ESLint.Plugin} */
export default {
  meta: { name: 'wq' },
  rules: { 'arrow-body-multiline': arrowBodyMultiline },
};
