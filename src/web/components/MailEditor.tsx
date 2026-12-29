import { useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { editorContent, MailPlaceholder } from './mailPlaceholder.ts';
import { CONDITIONS, PLACEHOLDERS, textToHtml, type ConditionKey } from '../../shared/mail.ts';

export interface MailContent { body: string; bodyHtml?: string | null }
interface Props {
  initial: MailContent;
  id: string;
  onChange: (content: MailContent) => void;
  onGrowth?: (pixels: number) => void;
  placeholders?: string[];
}

/** A condition with both parts, each marker in its own paragraph: delete the "else" part if nothing should show instead. */
const conditionBlock = (key: ConditionKey) => `<p>{{#wenn ${key}}}</p><p>Text, wenn es zutrifft.</p><p>{{#sonst}}</p><p>Text, wenn es nicht zutrifft.</p><p>{{/wenn}}</p>`;

export default function MailEditor({ initial, id, onChange, onGrowth, placeholders = Object.keys(PLACEHOLDERS) }: Props) {
  const [link, setLink] = useState<string | null>(null);
  const [startingHtml] = useState(() => editorContent(initial.bodyHtml ?? initial.body.split(/\r?\n/).map(textToHtml).join('')));
  const editor = useEditor({
    extensions: [MailPlaceholder, StarterKit.configure({
      heading: { levels: [2, 3] }, code: false, codeBlock: false, strike: false, blockquote: false,
      link: { openOnClick: false, autolink: false, linkOnPaste: false, defaultProtocol: 'https' },
    })],
    content: startingHtml,
    editorProps: { attributes: { id, role: 'textbox', 'aria-label': 'Text', 'aria-multiline': 'true', class: 'textarea mail-edit' } },
    shouldRerenderOnTransaction: true,
    onUpdate: ({ editor: current }) => {
      // Enter creates adjacent paragraphs in Tiptap. Each boundary is one visible
      // line break, including both boundaries around an intentionally empty line.
      const bodyHtml = current.isEmpty ? null : current.getHTML().replaceAll('</p><p>', '<br>');
      onChange({ body: current.getText({ blockSeparator: '\n' }), bodyHtml });
    },
  });
  useEffect(() => {
    if (!editor || !onGrowth) return;
    const field = editor.view.dom;
    const observer = new ResizeObserver(() => {
      const minimum = parseFloat(getComputedStyle(field).minHeight);
      onGrowth(Math.max(0, field.offsetHeight - minimum));
    });
    observer.observe(field, { box: 'border-box' });
    return () => observer.disconnect();
  }, [editor, onGrowth]);

  if (!editor) return null;
  const actions = [
    { label: 'Fett', mark: 'bold', run: () => editor.chain().focus().toggleBold().run() },
    { label: 'Kursiv', mark: 'italic', run: () => editor.chain().focus().toggleItalic().run() },
    { label: 'Unterstrichen', mark: 'underline', run: () => editor.chain().focus().toggleUnderline().run() },
    { label: 'Überschrift', mark: 'heading', run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: 'Aufzählung', mark: 'bulletList', run: () => editor.chain().focus().toggleBulletList().run() },
    { label: 'Nummerierung', mark: 'orderedList', run: () => editor.chain().focus().toggleOrderedList().run() },
  ];
  const validLink = link !== null && /^(https?:\/\/|mailto:)/i.test(link) && URL.canParse(link);
  return <div>
    <div className="mail-tools" role="group" aria-label="Text formatieren">
      {actions.map((a) => <button key={a.mark} className="btn btn-ghost" type="button" aria-pressed={editor.isActive(a.mark)} onClick={a.run}>{a.label}</button>)}
      <button type="button" className="btn btn-ghost" onClick={() => setLink(editor.getAttributes('link').href ?? '')}>Link</button>
      <button type="button" className="btn btn-ghost" onClick={() => editor.chain().focus().setHorizontalRule().run()}>Trennlinie</button>
      <button type="button" className="btn btn-ghost" onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}>Formatierung entfernen</button>
      <select className="select" aria-label="Bedingung einfügen" value="" onChange={(e) => editor.chain().focus().insertContent(conditionBlock(e.target.value as ConditionKey)).run()}>
        <option value="">Bedingung einfügen …</option>
        {(Object.keys(CONDITIONS) as ConditionKey[]).map((key) => <option key={key} value={key}>{CONDITIONS[key]}</option>)}
      </select>
      <select className="select" aria-label="Platzhalter einfügen" value="" onChange={(e) => editor.chain().focus().insertContent({ type: 'mailPlaceholder', attrs: { token: '{{' + e.target.value + '}}' } }).run()}>
        <option value="">Platzhalter einfügen …</option>
        {placeholders.map((key) => <option key={key} value={key}>{'{{' + key + '}}'}</option>)}
      </select>
    </div>
    {link !== null && <div className="mail-tools">
      <input className="input" aria-label="Linkziel" placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
      <button type="button" className="btn" disabled={!validLink} onClick={() => {
        const chain = editor.chain().focus().extendMarkRange('link');
        if (editor.state.selection.empty && !editor.isActive('link')) chain.insertContent({ type: 'text', text: link, marks: [{ type: 'link', attrs: { href: link } }] }).run();
        else chain.setLink({ href: link }).run();
        setLink(null);
      }}>Link übernehmen</button>
      <button type="button" className="btn btn-ghost" onClick={() => setLink(null)}>Abbrechen</button>
    </div>}
    <p className="meta">{'Bedingung: Der Text bis „{{#sonst}}“ erscheint nur, wenn es für die Person zutrifft, der Text danach sonst. „{{#sonst}}“ ist freiwillig.'}</p>
    <EditorContent editor={editor} />
  </div>;
}
