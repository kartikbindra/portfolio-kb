import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { rooms, site } from '../addresses';
import kbLogo from '../assets/kbLogo.png';
import '../components/offHours/offHours.css';
import Creating from '../components/offHours/Creating';
import Listening from '../components/offHours/Listening';
import Reading from '../components/offHours/Reading';
import createLight from '../components/offHours/light';
import createPlayer from '../components/offHours/player';
import { Icon, saved, seeded, still } from '../components/offHours/shared';
import creatingData from '../data/offHours/creating.json';
import listeningData from '../data/offHours/listening.json';
import readingData from '../data/offHours/reading.json';

// The editor only exists on your own machine, under `npm start`. It is left out of the built site.
const Editor = process.env.NODE_ENV === 'development' ? lazy(() => import('../components/offHours/Editor')) : null;

const out = (href, text) => <a href={href} target="_blank" rel="noopener noreferrer">{text}</a>;
const ROOMS = [
  { id: 'reading', name: 'Reading', Room: Reading, credit: <>Book covers from {out('https://openlibrary.org', 'Open Library')}, art by their publishers. A few are drawn for this page. Page counts vary by edition.</> },
  { id: 'listening', name: 'Listening', Room: Listening, credit: <>Songs, cover art and playback from {out('https://open.spotify.com', 'Spotify')}.</> },
  { id: 'creating', name: 'Creating', Room: Creating, credit: <>All work by Kartik Bindra.</> },
];

const withIds = (data) => ({ ...data, items: data.items.map((item, i) => ({ id: String(i), ...item })) });
const SOURCE = { reading: withIds(readingData), listening: withIds(listeningData), creating: withIds(creatingData) };

/* ---------- the window light, behind everything ---------- */
const random = seeded(31);
const MOTES = Array.from({ length: 16 }, (_, i) => ({ left: `${42 + random() * 52}%`, top: `${random() * 70}%`, animationDelay: `${-i * 1.3}s`, animationDuration: `${14 + random() * 10}s` }));

const Scene = ({ night, index }) => {
  const canvas = useRef(null), light = useRef(null);
  useEffect(() => {
    light.current = createLight(canvas.current);
    light.current.sky(document.documentElement.dataset.offHours === 'night', true);
    return () => light.current.stop();
  }, []);
  useEffect(() => { light.current.sky(night); }, [night]);
  useEffect(() => { light.current.room(index); }, [index]);
  return <div className="scene" aria-hidden="true"><canvas className="light" ref={canvas} /><div className="motes">{MOTES.map((style, i) => <i key={i} style={style} />)}</div></div>;
};

/* ---------- a small player for when the turntable is out of sight ---------- */
const Dock = ({ player, hidden, onBack }) => {
  const { song, on, used } = useSyncExternalStore(player.subscribe, player.get);
  if (!song || !used) return null;
  return (
    <div className="dock" hidden={hidden} style={{ '--c': song.colour }}>
      <button type="button" className="dock-song" aria-label="Back to the record player" onClick={onBack}><i className="disc" /><span><b>{song.title}</b><small>{song.artist}</small></span></button>
      <button type="button" className="go small" aria-label={on ? 'Pause' : 'Play'} onClick={() => player.toggle()}><Icon name={on ? 'pause' : 'play'} /></button>
    </div>
  );
};

const OffHours = () => {
  const { pathname } = useLocation(), navigate = useNavigate();
  const index = ROOMS.findIndex((r) => r.id === pathname.slice(rooms.length).split('/')[1]), room = ROOMS[index];
  const [night, setNight] = useState(() => saved.get('kb-sky') === 'night');
  const [player] = useState(createPlayer);
  const playing = useSyncExternalStore(player.subscribe, () => player.get().on);
  const [deckSeen, setDeckSeen] = useState(true);
  const visited = useRef(new Set());   // a room stays in place once opened, so music keeps playing in the others
  if (room) visited.current.add(room.id);

  useLayoutEffect(() => {
    document.documentElement.dataset.offHours = night ? 'night' : 'day';
    return () => { delete document.documentElement.dataset.offHours; };
  }, [night]);
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [index]);
  useEffect(() => {
    if (!room) return undefined;
    const before = document.title;
    document.title = `${room.name} | Kartik Bindra`;
    return () => { document.title = before; };
  }, [room]);

  /* ---------- editing, on your own machine only ---------- */
  const [content, setContent] = useState(SOURCE);
  const [savedContent, setSavedContent] = useState(SOURCE);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [said, setSaid] = useState('');
  const change = useCallback((id, next) => setContent((c) => ({ ...c, [id]: { ...c[id], ...(typeof next === 'function' ? next(c[id]) : next) } })), []);
  const edits = useMemo(() => {
    if (!editing) return {};
    const editor = (id, addLabel) => ({
      addLabel,
      say: setSaid,
      save: (items) => change(id, { items }),
      open: (item) => setForm({ room: id, item }),
      add: (section) => setForm({ room: id, section }),
      reshelve: (book, shelf) => ({ ...book, shelf }),
      rate: (book, rating) => change(id, ({ items }) => ({ items: items.map((b) => (b.id === book.id ? { ...b, rating } : b)) })),
    });
    return { reading: editor('reading', 'Add a book'), listening: editor('listening', 'Add a song'), creating: editor('creating', 'Add a piece') };
  }, [editing, change]);

  if (!room) return <Navigate to={`${rooms}/reading`} replace />;

  const toRecordPlayer = () => {
    if (room.id !== 'listening') navigate(`${rooms}/listening`);
    else window.scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
  };

  return (
    <div className={`off-hours ${playing ? 'playing' : ''} ${editing ? 'editing' : ''}`} data-sky={night ? 'night' : 'day'} style={{ '--room': index }}>
      <Scene night={night} index={index} />

      <header>
        <Link className="logo" to={`${site}/`}><img src={kbLogo} alt="Kartik Bindra, home" width="66" height="39" /></Link>
        <nav className="site" aria-label="Site">
          <Link to={`${site}/about`}>About</Link>
          <Link to={`${site}/projects`}>Projects</Link>
          <Link to={`${site}/publications`}>Publications</Link>
          <Link to={`${site}/blogs`}>Blogs</Link>
        </nav>
        <div className="tools">
          {Editor && <button type="button" className="tool edit" aria-pressed={editing} aria-label={editing ? 'Stop editing' : 'Edit this page'} title={editing ? 'Stop editing' : 'Edit this page'} onClick={() => setEditing(!editing)}><Icon name="edit" /></button>}
          <button type="button" className="tool" aria-label={night ? 'Light mode' : 'Dark mode'} title={night ? 'Light mode' : 'Dark mode'} onClick={() => { saved.set('kb-sky', night ? 'day' : 'night'); setNight(!night); }}><Icon name={night ? 'sun' : 'moon'} /></button>
        </div>
        <nav className="switch" aria-label="Off hours">
          <i aria-hidden="true" />
          {ROOMS.map((r) => <NavLink key={r.id} to={`${rooms}/${r.id}`}>{r.name}</NavLink>)}
        </nav>
      </header>

      {ROOMS.filter((r) => visited.current.has(r.id)).map(({ id, Room }) => (
        <Room key={id} {...content[id]} active={id === room.id} edit={edits[id]} player={player} onSeen={setDeckSeen} />
      ))}

      <footer>
        <p>Built with ♡ | © {new Date().getFullYear()} Kartik Bindra</p>
        <p>{room.credit}</p>
      </footer>

      <Dock player={player} hidden={editing || (room.id === 'listening' && deckSeen)} onBack={toRecordPlayer} />
      {Editor && editing && (
        <Suspense fallback={null}>
          <Editor room={room.id} content={content} saved={savedContent} setSaved={setSavedContent} form={form} setForm={setForm} change={change} onSay={setSaid} onClose={() => setEditing(false)} />
        </Suspense>
      )}
      <p className="sr" aria-live="polite">{said}</p>
    </div>
  );
};

export default OffHours;
