// Small things every off-hours room uses.

export const still = window.matchMedia('(prefers-reduced-motion: reduce)');

// pictures and clips live in public/media. Full links and freshly picked files pass through as they are.
export const media = (path) => (/^(https?|data|blob):/.test(path || '') ? path : path ? `${process.env.PUBLIC_URL}/media/${path}` : '');

export const web = (url) => (/^https?:\/\//i.test(url || '') ? url : '');

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// the same "random" numbers on every visit
export const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

export const saved = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { /* private window: it just isn't remembered */ }
  },
};

/* ---------- links ---------- */
const HOSTS = [['youtu', 'YouTube'], ['vimeo.com', 'Vimeo'], ['behance.net', 'Behance'], ['pinterest.', 'Pinterest'], ['pin.it', 'Pinterest'], ['instagram.com', 'Instagram'], ['dribbble.com', 'Dribbble'], ['figma.com', 'Figma'], ['github.com', 'GitHub']];

export const hostName = (url) => {
  try {
    const host = new URL(url).hostname;
    return (HOSTS.find(([part]) => host.includes(part)) || [0, host.replace(/^www\./, '')])[1];
  } catch {
    return '';
  }
};

export const youtubeId = (url) => (/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/.exec(url || '') || [])[1];
export const vimeoId = (url) => (/vimeo\.com\/(?:video\/)?(\d{6,})/.exec(url || '') || [])[1];

/* ---------- icons ---------- */
const ICONS = {
  edit: <><path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z" /><path d="M14.5 6l3.5 3.5" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></>,
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  play: <path className="solid" d="M8 5.5v13l11-6.5z" />,
  pause: <path className="solid" d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z" />,
  previous: <><path className="solid" d="M18 6v12l-9-6z" /><path d="M6.5 6v12" /></>,
  next: <><path className="solid" d="M6 6v12l9-6z" /><path d="M17.5 6v12" /></>,
  out: <path d="M7 17L17 7M9 7h8v8" />,
  star: <path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z" />,
};

export const Icon = ({ name, className }) => <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>{ICONS[name]}</svg>;

export const Star = ({ lit }) => <Icon name="star" className={lit ? 'lit' : undefined} />;

export const Stars = ({ count }) => (
  <span className="stars" role="img" aria-label={`Rated ${count} out of 5`}>
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} lit={n <= count} />)}
  </span>
);

/* ---------- filter tabs. A tab with nothing in it stays away. ---------- */
export const Tabs = ({ tabs, items, value, onChange, label, className = '' }) => (
  <div className={`tabs ${className}`} role="group" aria-label={label}>
    {tabs.map(([name, test], i) => {
      const count = items.filter(test).length;
      return (count > 0 || i === 0) && (
        <button type="button" key={name} aria-pressed={i === value} onClick={() => onChange(i)}>{name} <span>{count}</span></button>
      );
    })}
  </div>
);
