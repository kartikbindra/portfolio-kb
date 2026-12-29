import { useCallback, useEffect, useMemo, useState } from 'react';
import Peek from './Peek';
import Wall from './Wall';
import { Star, Stars, media, plural, still } from './shared';

export const SHELVES = [{ id: 'now', title: 'Currently reading', wide: true }, { id: 'read', title: 'Read' }, { id: 'next', title: 'To read' }];
const shelfOf = (book) => book.shelf;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const ratingOf = (book) => (book.shelf === 'read' && book.rating > 0 ? Math.min(5, Math.round(book.rating)) : 0);
const tallOf = (book) => (book.cover && book.ratio) || 1.45;   // height of a cover for a width of 1

// a book without a cover, or whose cover does not arrive, gets a plain one in its own colours
const PlainCover = ({ book }) => {
  const lines = book.title.split(' ').reduce((all, word) => {
    const joined = `${all[all.length - 1]} ${word}`.trim();
    return joined.length < 13 ? [...all.slice(0, -1), joined] : [...all, word];
  }, ['']).filter(Boolean);
  return (
    <svg viewBox="0 0 200 290" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="200" height="290" fill={book.cloth} />
      <circle cx="100" cy="196" r="52" fill={book.ink} />
      {lines.map((line, i) => <text key={i} x="16" y={40 + i * 27} fontSize="26" fill={book.ink} style={{ fontFamily: '"DM Serif Display", serif' }}>{line}</text>)}
      <text x="16" y="276" fontSize="12" fill={book.ink}>{book.author}</text>
    </svg>
  );
};

const Cover = ({ book }) => {
  const [lost, setLost] = useState('');
  return book.cover && lost !== book.cover ? <img src={media(book.cover)} alt="" draggable="false" onError={() => setLost(book.cover)} /> : <PlainCover book={book} />;
};

const Progress = ({ book }) => book.page > 0 && (
  <span className="progress">
    {book.pages > 0 && <i style={{ '--k': Math.min(1, book.page / book.pages) }} />}
    Page {book.page}{book.pages > 0 && ` of ${book.pages}`}
  </span>
);

/* ---------- the tower of finished books ---------- */
const Tower = ({ heading, books, active }) => {
  const read = books.filter((b) => b.shelf === 'read'), counted = read.filter((b) => b.pages > 0), bare = read.length - counted.length;
  const total = counted.reduce((sum, b) => sum + b.pages, 0);
  const [count, setCount] = useState(total);

  // the number climbs while the books drop onto the pile
  useEffect(() => {
    if (!active || still.matches) { setCount(total); return undefined; }
    const start = performance.now();
    let frame = 0;
    const climb = (ms) => {
      const k = Math.min(1, Math.max(0, ms - start) / 1500);
      setCount(Math.round(total * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(climb);
    };
    frame = requestAnimationFrame(climb);
    const done = setTimeout(() => setCount(total), 1700);
    return () => { cancelAnimationFrame(frame); clearTimeout(done); };
  }, [active, total]);

  const [before, after = ''] = heading.split('{pages}');
  return (
    <section className="intro">
      <div className="slabs" aria-hidden="true">
        {counted.map((b, i) => <i key={b.id} style={{ height: Math.max(3, Math.min(b.pages / 26, 220 / counted.length)), background: b.cloth, marginLeft: (i * 5) % 7, animationDelay: `${(counted.length - i) * 90}ms` }} />)}
      </div>
      <div>
        <h1 aria-label={heading.replace('{pages}', total.toLocaleString('en-US'))}>{before}<b>{count.toLocaleString('en-US')}</b>{after}</h1>
        <p>{plural(counted.length, 'finished book')}, stacked.{bare > 0 && ` ${bare} more ${bare > 1 ? 'have' : 'has'} no page count yet.`}</p>
      </div>
    </section>
  );
};

/* ---------- one book, which opens ---------- */
const EMPTY = { now: 'Still reading.', read: 'No note yet.', next: 'Still to read.' };

const Book = ({ book }) => {
  const [open, setOpen] = useState(false);
  const rating = ratingOf(book), added = book.added && book.added.split('-');
  return (
    <div className="stage">
      <div className={`stand ${open ? 'opened' : ''}`} style={{ '--r': 1 / tallOf(book) }} onClick={(e) => { if (!e.target.closest('.leaf p')) setOpen(!open); }}>
        <div className="vol" style={{ '--c': book.cloth, '--i': book.ink, '--t': `${Math.round(13 + Math.min(book.pages || 220, 900) / 19)}px` }}>
          <div className="floor" /><div className="back" /><div className="spine3" />
          <div className="leaf" inert={open ? undefined : ''}>
            {book.note ? <p className={book.note.length > 190 ? 'long' : undefined}>{book.note}</p> : <small>{EMPTY[book.shelf]}</small>}
          </div>
          <div className="cover">
            <div className="front"><Cover book={book} /></div>
            <div className="plate"><p>From the shelf of<b>Kartik Bindra</b></p></div>
          </div>
        </div>
      </div>
      <div className="about" aria-live="polite">
        <p className="kick">{SHELVES.find((s) => s.id === book.shelf)?.title}</p>
        <h2>{book.title}</h2>
        {book.author && <p className="who">{book.author}{book.pages > 0 && `, about ${book.pages} pages`}</p>}
        {book.shelf === 'read' && <p className="score">{rating ? <><Stars count={rating} /><span aria-hidden="true">{rating} out of 5</span></> : 'Not rated yet'}</p>}
        {book.shelf === 'now' && <Progress book={book} />}
        {book.shelf === 'next' && added && <p className="since">On my list since {+added[2]} {MONTHS[added[1] - 1]} {added[0]}</p>}
        <button type="button" className="action" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close the book' : 'Open the book'}</button>
      </div>
    </div>
  );
};

/* ---------- the room ---------- */
const LOOK = {
  min: 150, max: 6, gap: 48,
  height: (book, w) => w * (book ? tallOf(book) : 1.5),
  foot: (book, editing) => {
    if (book?.shelf === 'now') return 28;
    if (book?.shelf === 'read' && editing) return 88;
    return book && ratingOf(book) ? 80 : 58;
  },
};

const Reading = ({ heading, items, active, edit }) => {
  const [shownId, setShownId] = useState(null);
  const shown = items.find((b) => b.id === shownId);
  useEffect(() => { if (!active) setShownId(null); }, [active]);
  const open = useCallback((book) => setShownId(book.id), []);
  const step = (by) => {
    const all = SHELVES.flatMap((s) => items.filter((b) => b.shelf === s.id));
    setShownId(all[(all.indexOf(shown) + by + all.length) % all.length].id);
  };

  const rate = edit?.rate;
  const view = useMemo(() => ({
    name: (b) => `${b.title}${b.author ? ` by ${b.author}` : ''}${ratingOf(b) ? `, rated ${ratingOf(b)} out of 5` : ''}`,
    face: (b) => <span className="jacket"><Cover book={b} /></span>,
    caption: (b) => (b.shelf === 'now' ? <><b>{b.title}</b>{b.author}<Progress book={b} /></> : <><span>{b.title}</span>{ratingOf(b) > 0 && <Stars count={ratingOf(b)} />}</>),
    // while editing, a finished book is rated right under its cover. The same star again takes the rating off.
    extra: (b) => rate && b.shelf === 'read' && (
      <span className="rate" role="group" aria-label={`Rate ${b.title}`} onClick={(e) => e.stopPropagation()}>
        {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`${n} out of 5`} aria-pressed={ratingOf(b) === n} onClick={() => rate(b, ratingOf(b) === n ? 0 : n)}><Star lit={n <= ratingOf(b)} /></button>)}
      </span>
    ),
  }), [rate]);

  return (
    <main className="reading" hidden={!active}>
      <Tower heading={heading} books={items} active={active} />
      <section className="wall" aria-label="Books">
        <Wall items={items} sections={SHELVES} sectionOf={shelfOf} view={view} look={LOOK} onOpen={open} edit={edit} />
      </section>
      {active && shown && <Peek label="A closer look" top={shown.id} onStep={step} onClose={() => setShownId(null)}><Book key={shown.id} book={shown} /></Peek>}
    </main>
  );
};

export default Reading;
