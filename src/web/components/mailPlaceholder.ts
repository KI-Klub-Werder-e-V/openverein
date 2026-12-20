import { Node } from '@tiptap/react';

const pattern = /\{\{\s*[a-z_]+(?:\.[a-z0-9_]+)?\s*\}\}/g;

// Select, format and delete a field as one unit. The persisted HTML only needs its visible text.
export const MailPlaceholder = Node.create({
  name: 'mailPlaceholder', group: 'inline', inline: true, atom: true,
  addAttributes: () => ({ token: { default: '', rendered: false } }),
  parseHTML: () => [{ tag: 'span[data-mail-field]', getAttrs: (element) => ({ token: element.textContent ?? '' }) }],
  renderHTML: ({ node }) => ['span', { 'data-mail-field': '' }, String(node.attrs.token)],
  renderText: ({ node }) => String(node.attrs.token),
});

export function editorContent(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    const matches = [...node.data.matchAll(pattern)];
    if (!matches.length) continue;
    const fragment = document.createDocumentFragment();
    let offset = 0;
    for (const match of matches) {
      fragment.append(node.data.slice(offset, match.index));
      const field = document.createElement('span');
      field.dataset.mailField = '';
      field.textContent = match[0];
      fragment.append(field);
      offset = match.index + match[0].length;
    }
    fragment.append(node.data.slice(offset));
    node.replaceWith(fragment);
  }
  return template.innerHTML;
}
