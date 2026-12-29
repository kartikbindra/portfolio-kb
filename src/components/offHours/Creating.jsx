import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Peek from './Peek';
import Wall from './Wall';
import { Icon, Tabs, hostName, media, still, vimeoId, web, youtubeId } from './shared';

export const KINDS = { video: 'Video', animation: 'Animation', brand: 'Brand', interface: 'Interface', logo: 'Logo' };
const TABS = [['All', () => true], ['Videos', 'video'], ['Animations', 'animation'], ['Brand', 'brand'], ['Interface', 'interface'], ['Logos', 'logo']]
  .map(([name, kind]) => [name, typeof kind === 'string' ? (p) => p.kind === kind : kind]);

const tallOf = (piece) => Math.min(+piece.ratio || 0.65, 2.1);   // height for a width of 1, so one long picture can't take over
const minutes = (seconds) => `${Math.floor(Math.round(seconds) / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;

// clips play without sound while they are on screen, and rest when they are not
const Clip = ({ piece }) => {
  const video = useRef(null);
  const [length, setLength] = useState('');
  useEffect(() => {
    const v = video.current;
    const eye = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !still.matches) { v.muted = true; v.play().catch(() => {}); } else v.pause();
    }, { threshold: 0.35 });
    eye.observe(v);
    return () => eye.disconnect();
  }, []);
  return (
    <>
      <video ref={video} src={media(piece.video)} poster={media(piece.image)} muted loop playsInline preload="metadata" tabIndex={-1} onLoadedMetadata={(e) => setLength(minutes(e.currentTarget.duration))} />
      <em>{length}</em>
    </>
  );
};

const Tile = ({ piece }) => {
  let badge = null;
  if (youtubeId(piece.link) || vimeoId(piece.link)) badge = <em><Icon name="play" /></em>;
  else if (/\.gif$/.test(piece.image)) badge = <em>GIF</em>;
  return (
    <span className="tile" style={{ background: piece.colour }}>
      {piece.video ? <Clip piece={piece} /> : <><img src={media(piece.image)} alt="" loading="lazy" draggable="false" />{badge}</>}
    </span>
  );
};

/* ---------- one piece, larger, with more like it ---------- */
const Media = ({ piece }) => {
  const youtube = youtubeId(piece.link), vimeo = vimeoId(piece.link), silent = piece.kind === 'animation';
  if (youtube || vimeo) {
    return <iframe src={youtube ? `https://www.youtube-nocookie.com/embed/${youtube}?rel=0` : `https://player.vimeo.com/video/${vimeo}`} title={piece.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen style={{ aspectRatio: `1 / ${piece.ratio || 0.5625}` }} />;
  }
  if (piece.video) return <video src={media(piece.video)} poster={media(piece.image)} controls loop playsInline autoPlay={!still.matches} muted={silent} />;
  return <img src={media(piece.image)} alt={piece.title} />;
};

const Piece = ({ piece, all, onOpen }) => {
  const link = web(piece.link), others = all.filter((p) => p !== piece);
  // the rest of the same project first, then the same kind of work
  const more = [...new Set([...others.filter((p) => link && p.link === piece.link), ...others.filter((p) => p.kind === piece.kind), ...others])].slice(0, 8);
  return (
    <div className="piece">
      <div className="pin">
        <div className="media"><Media key={piece.id} piece={piece} /></div>
        <div className="about">
          <p className="kick">{KINDS[piece.kind]}</p>
          <h2>{piece.title}</h2>
          <p className="who">{piece.about}</p>
          {link && <a className="action" href={link} target="_blank" rel="noopener noreferrer">{youtubeId(link) || vimeoId(link) ? 'Watch' : 'View'} on {hostName(link)}</a>}
        </div>
      </div>
      {more.length > 0 && (
        <>
          <h3>More to explore</h3>
          <div className="more">{more.map((p) => <button type="button" key={p.id} aria-label={p.title} style={{ aspectRatio: `1 / ${tallOf(p)}` }} onClick={() => onOpen(p)}><Tile piece={p} /></button>)}</div>
        </>
      )}
    </div>
  );
};

/* ---------- the room ---------- */
const LOOK = { min: 225, max: 8, gap: 16, tight: 10, height: (piece, w) => w * (piece ? tallOf(piece) : 0.75), foot: () => 46 };
const VIEW = {
  name: (p) => p.title,
  face: (p) => <Tile piece={p} />,
  caption: (p) => <b>{p.title}</b>,
  extra: (p) => web(p.link) && <a className="out" href={p.link} target="_blank" rel="noopener noreferrer">{hostName(p.link)}<Icon name="out" /></a>,
};

const Creating = ({ items, active, edit, player }) => {
  const [tab, setTab] = useState(0);
  const [shownId, setShownId] = useState(null);
  const [origin, setOrigin] = useState('');
  const shown = items.find((p) => p.id === shownId), shows = TABS[tab][1];
  useEffect(() => { if (!active) setShownId(null); }, [active]);

  const show = useCallback((piece) => {
    if (youtubeId(piece.link) || vimeoId(piece.link) || (piece.video && piece.kind !== 'animation')) player.stop();   // one thing with sound at a time
    setShownId(piece.id);
  }, [player]);
  const open = useCallback((piece, li) => {
    const r = li.getBoundingClientRect();   // it grows out of its place on the board
    setOrigin(`${Math.round(r.x + r.width / 2 - window.innerWidth / 2 + 530)}px ${Math.round(r.y + r.height / 2)}px`);
    show(piece);
  }, [show]);
  const step = (by) => {
    const on = items.filter(shows), at = on.indexOf(shown);
    show(on[at < 0 ? 0 : (at + by + on.length) % on.length]);
  };
  const style = useMemo(() => ({ transformOrigin: origin }), [origin]);

  return (
    <main className="creating" hidden={!active}>
      <h1 className="sr">Creating</h1>
      <section className="wall wide" aria-label="Videos, animations and design work">
        <Tabs tabs={TABS} items={items} value={tab} onChange={setTab} label="Filter work" className="chips" />
        <Wall items={items} shows={shows} view={VIEW} look={LOOK} onOpen={open} edit={edit} className="board" />
      </section>
      {active && shown && <Peek label="A closer look" className="is-piece" style={style} top={shown.id} onStep={step} onClose={() => setShownId(null)}><Piece piece={shown} all={items} onOpen={show} /></Peek>}
    </main>
  );
};

export default Creating;
