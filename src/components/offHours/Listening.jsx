import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Turntable from './Turntable';
import Wall from './Wall';
import { Icon, Tabs, media, saved, still, web } from './shared';

const TABS = [['All', () => true], ['Most played', (s) => s.top], ['Liked', (s) => !s.top]];
const PACKS = [['record', 'Records'], ['cd', 'CDs']];

const LOOK = { min: 150, max: 6, gap: 44, height: (song, w) => w * 0.87, foot: () => 74 };
const VIEW = {
  name: (s) => `Play ${s.title} by ${s.artist}`,
  face: (s) => <span className="pack" style={{ '--c': s.colour }}><i className="disc" /><span className="case">{s.cover && <img src={media(s.cover)} alt="" loading="lazy" draggable="false" />}</span></span>,
  caption: (s) => <><b>{s.title}</b>{s.artist}</>,
};

// the record leaves its sleeve and lands on the turntable, or on the small player when the turntable is out of sight
const fly = (li, song, deck) => {
  if (still.matches || !li) return;
  const root = li.closest('.off-hours'), sleeve = li.querySelector('.disc'), from = sleeve.getBoundingClientRect(), table = deck.getBoundingClientRect();
  const to = table.bottom > 60 ? table : root.querySelector('.dock .disc')?.getBoundingClientRect();
  if (!to?.width) return;
  const x = from.left + from.width / 2, y = from.top + from.height / 2, size = sleeve.offsetWidth;
  const disc = document.createElement('i'), scale = to.width / size, dx = to.left + to.width / 2 - x, dy = to.top + to.height / 2 - y;
  disc.className = 'disc flying';
  disc.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
  disc.style.setProperty('--c', song.colour);
  root.append(disc);
  const flight = disc.animate([
    { transform: 'none' },
    { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 60}px) scale(${1 + (scale - 1) * 0.5})`, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 0.9 },
  ], { duration: 850, easing: 'cubic-bezier(.4,0,.2,1)' });
  flight.onfinish = flight.oncancel = () => disc.remove();
};

const NowPlaying = ({ player, embed, deck, onSeen }) => {
  const { song, on, pos, dur, mode, note } = useSyncExternalStore(player.subscribe, player.get);
  const now = useRef(null);
  useEffect(() => {
    const eye = new IntersectionObserver(([entry]) => onSeen(entry.isIntersecting), { rootMargin: '-70px 0px 0px' });
    eye.observe(now.current);
    return () => eye.disconnect();
  }, [onSeen]);

  return (
    <section className="intro listen">
      <div className="lead">
        <h1 className="sr">Listening</h1>
        <div className="now" ref={now}>
          <h2 className="song">{song?.title}</h2>
          <p className="artist">{song?.artist}</p>
          <div className="keys">
            <button type="button" className="tool" aria-label="Previous song" onClick={() => player.step(-1)}><Icon name="previous" /></button>
            <button type="button" className="go" aria-label={on ? 'Pause' : 'Play'} onClick={() => player.toggle()}><Icon name={on ? 'pause' : 'play'} /></button>
            <button type="button" className="tool" aria-label="Next song" onClick={() => player.step(1)}><Icon name="next" /></button>
            {web(song?.link) && <a href={song.link} target="_blank" rel="noopener noreferrer">Open in Spotify</a>}
          </div>
          <div className="embed" ref={embed} hidden={mode === 'blocked'} />
          {note && <p className="note">{note}</p>}
        </div>
      </div>
      {song && <Turntable player={player} song={song} on={on} pos={pos} dur={dur} deck={deck} />}
    </section>
  );
};

const Listening = ({ items, active, edit, player, onSeen }) => {
  const embed = useRef(null), deck = useRef(null);
  const [tab, setTab] = useState(0);
  const [pack, setPack] = useState(() => (saved.get('kb-pack') === 'cd' ? 'cd' : 'record'));
  const currentId = useSyncExternalStore(player.subscribe, () => player.get().song?.id);

  useEffect(() => { player.mount(embed.current); return () => player.unmount(); }, [player]);
  useEffect(() => { player.setList(items.filter(TABS[tab][1])); }, [player, items, tab]);
  useEffect(() => { if (active) player.enter(items); }, [player, active, items]);

  const open = useCallback((song, li) => {
    if (song.id !== player.get().song?.id) fly(li, song, deck.current);
    player.put(song);
  }, [player]);

  return (
    <main className="listening" hidden={!active}>
      <NowPlaying player={player} embed={embed} deck={deck} onSeen={onSeen} />
      <section className="wall" aria-label="Songs">
        <div className="wall-bar">
          <div className="seg" role="group" aria-label="Show songs as">
            {PACKS.map(([id, name]) => <button type="button" key={id} aria-pressed={pack === id} onClick={() => { setPack(id); saved.set('kb-pack', id); }}>{name}</button>)}
          </div>
          <Tabs tabs={TABS} items={items} value={tab} onChange={setTab} label="Filter songs" />
        </div>
        <Wall items={items} shows={TABS[tab][1]} view={VIEW} look={LOOK} onOpen={open} currentId={currentId} edit={edit} data-pack={pack} />
      </section>
    </main>
  );
};

export default Listening;
