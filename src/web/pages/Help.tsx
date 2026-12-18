import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NavLink, useParams, useSearchParams } from 'react-router';
import { PageHead } from '../components/PageHead.tsx';
import { useTitle } from '../lib/useTitle.ts';

interface Section { number: string | null; title: string; anchor: string }
interface Chapter { number: number; title: string; html: string; sections: Section[] }

/** Chapter titles name every topic of the chapter; the tabs only have room for the first. */
const short = (title: string) => title.split(/[:,]/)[0]!.trim();

/** The chapters are static files next to the app, written while the web client is built. */
const load = async <T,>(name: string): Promise<T> => {
  const res = await fetch(`/anleitung/${name}`);
  if (!res.ok) throw new Error('Die Anleitung ist nicht verfügbar.');
  return res.json() as Promise<T>;
};

/** The manual from docs/anleitung, with the section of the page you came from already open. */
export function Help() {
  const { kapitel } = useParams();
  const [params] = useSearchParams();
  const number = Number(kapitel);
  const index = useQuery({ queryKey: ['anleitung'], queryFn: () => load<{ number: number; title: string }[]>('index.json'), staleTime: Infinity });
  const chapter = useQuery({
    queryKey: ['anleitung', number],
    queryFn: () => load<Chapter>(`${number}.json`),
    enabled: Number.isInteger(number) && number > 0,
    staleTime: Infinity,
  });
  useTitle(chapter.data ? `Hilfe · ${chapter.data.title}` : 'Hilfe');
  // A chapter that does not exist (or a non-number in the address) gets a message, not an endless skeleton.
  const unknown = !!kapitel && (!Number.isInteger(number) || number < 1 || (index.isSuccess && !index.data.some((c) => c.number === number)));
  const body = useRef<HTMLDivElement>(null);
  const zu = params.get('zu');

  // Jump to the section once its chapter is on the page.
  useEffect(() => {
    if (!chapter.data || !zu) return;
    // The section number sits on an empty anchor inside its heading; scroll to the heading itself.
    const hit = body.current?.querySelector(`[id="${CSS.escape(zu)}"]`);
    const target = hit?.closest('h1, h2, h3, h4') ?? hit;
    if (!(target instanceof HTMLElement)) return;
    target.scrollIntoView({ block: 'start' });
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }, [chapter.data, zu]);

  return (
    <div className="page help">
      <PageHead
        title="Hilfe"
        intro="Die Anleitung zu OpenVerein, Kapitel für Kapitel. Der Knopf „Hilfe“ auf einer Seite führt immer in den Abschnitt zu dieser Seite."
      />
      <nav className="subnav subnav-wrap" aria-label="Kapitel">
        <NavLink to="/hilfe" end>Übersicht</NavLink>
        {index.data?.map((c) => <NavLink key={c.number} to={`/hilfe/${c.number}`}>{c.number}. {short(c.title)}</NavLink>)}
      </nav>

      {index.isError && <div className="alert alert-error" role="alert">Die Anleitung ist nicht verfügbar. Sie wird beim Bauen der App erzeugt.</div>}

      {!kapitel && (
        <ul className="help-toc">
          {index.data?.map((c) => (
            <li key={c.number}>
              <NavLink to={`/hilfe/${c.number}`}>{c.number}. {c.title}</NavLink>
            </li>
          ))}
        </ul>
      )}

      {kapitel && unknown && (
        <div className="alert alert-error" role="alert">
          Dieses Kapitel gibt es nicht. <NavLink to="/hilfe">Zur Übersicht</NavLink>
        </div>
      )}
      {kapitel && !unknown && chapter.isError && (
        <div className="alert alert-error" role="alert">Dieses Kapitel konnte nicht geladen werden.</div>
      )}
      {kapitel && !unknown && chapter.isPending && !chapter.isError && <div className="skeleton" style={{ width: '60%' }} />}
      {kapitel && !unknown && chapter.data && (
        <div className="help-layout">
          <nav className="help-sections" aria-label="Abschnitte">
            <h2>{chapter.data.number}. {chapter.data.title}</h2>
            <ol>
              {chapter.data.sections.map((s) => (
                <li key={s.anchor}><a href={`#${s.anchor}`}>{s.number ? `${s.number} ` : ''}{s.title}</a></li>
              ))}
            </ol>
          </nav>
          {/* The chapters come from docs/anleitung in this repository and are turned into HTML while
              building; nothing a user can write reaches them, and tags in the text stay visible. */}
          <article className="help-body" ref={body} dangerouslySetInnerHTML={{ __html: chapter.data.html }} />
        </div>
      )}
    </div>
  );
}
