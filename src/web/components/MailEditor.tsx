import { useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { editorContent, MailPlaceholder } from './mailPlaceholder.ts';
import { PLACEHOLDERS, textToHtml } from '../../shared/mail.ts';

export interface MailContent { body: string; bodyHtml?: string | null }
interface Props {
  initial: MailContent;
  id: string;
  onChange: (content: MailContent) => void;
  placeholders?: string[];
}

export default function MailEditor({ initial, id, onChange, placeholders = Object.keys(PLACEHOLDERS) }: Props) {
  const [link, setLink] = useState<string | null>(null);
  const [startingHtml] = useState(() => editorContent(initial.bodyHtml ?? textToHtml(initial.body)));
  const editor = useEditor({
    extensions: [MailPlaceholder, StarterKit.configure({
      heading: { levels: [2, 3] }, code: false, codeBlock: false, strike: false, blockquote: false,
      link: { openOnClick: false, autolink: false, linkOnPaste: false, defaultProtocol: 'https' },
    })],
    content: startingHtml,
    editorProps: { attributes: { id, role: 'textbox', 'aria-label': 'Text', 'aria-multiline': 'true', class: 'textarea mail-edit' } },
    shouldRerenderOnTransaction: true,
    onUpdate: ({ editor: current }) => onChange({ body: current.getText(), bodyHtml: current.isEmpty ? null : current.getHTML() }),
  });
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
    <EditorContent editor={editor} />
  </div>;
}
