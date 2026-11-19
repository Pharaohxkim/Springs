/**
 * springs/prefer-action-button
 *
 * Warn when a raw <Button onClick> with a mutation-y variant appears
 * inside a domain. Domains should use <ActionButton permission="...">
 * for anything that mutates.
 *
 * Heuristic:
 *   - <Button onClick> without a `variant` attribute → flagged (defaults to primary)
 *   - <Button variant="primary" onClick> → flagged
 *   - <Button variant="destructive" onClick> → flagged
 *   - ghost / secondary variants → not flagged (cancel, navigate, open modal)
 *
 * Domains can suppress with:
 *   // eslint-disable-next-line springs/prefer-action-button -- <reason>
 *
 * Aids convention, not security. The server's has_permission() is the boundary.
 */

const preferActionButton = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Prefer <ActionButton permission="..."> over raw <Button onClick> for mutating actions in domain code',
    },
    schema: [],
    messages: {
      preferAction:
        'Use <ActionButton permission="..."> for actions that mutate. ' +
        'Use <Button> only for navigation or non-mutating UI. ' +
        'If this is genuinely not a mutation, add ' +
        '// eslint-disable-next-line springs/prefer-action-button -- <reason> ' +
        'above this line.',
    },
  },

  create(context) {
    const filename = context.filename ?? context.getFilename?.() ?? '';
    // Only apply inside domain folders.
    if (!/[/\\]src[/\\]domains[/\\]/.test(filename)) {
      return {};
    }

    return {
      JSXOpeningElement(node) {
        if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'Button') return;

        const hasOnClick = node.attributes.some(
          (attr) => attr.type === 'JSXAttribute' && attr.name.name === 'onClick',
        );
        if (!hasOnClick) return;

        const variantAttr = node.attributes.find(
          (attr) => attr.type === 'JSXAttribute' && attr.name.name === 'variant',
        );
        const variant =
          variantAttr && variantAttr.value && variantAttr.value.type === 'Literal'
            ? variantAttr.value.value
            : 'primary';

        if (variant !== 'primary' && variant !== 'destructive') return;

        context.report({ node, messageId: 'preferAction' });
      },
    };
  },
};

export default preferActionButton;