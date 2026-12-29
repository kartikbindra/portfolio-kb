// The editing bar and its forms. It is only there under `npm start`, never on the built site.
// Drag to reorder, pencil to change, cross to remove, plus to add. Save writes the files in this project.
import { useEffect, useRef, useState } from 'react';
import { KINDS } from './Creating';
import { SHELVES } from './Reading';
import { Icon, Star, media, vimeoId, web, youtubeId } from './shared';

const FORMS = {
  reading: {
    one: 'book', folder: 'covers', picture: 'cover',
    fields: [
      ['cover', 'Cover', 'picture'], ['title', 'Title', 'text', { required: true }], ['author', 'Author', 'text'],
      ['pages', 'Pages', 'number', { hint: 'Leave empty if you don\'t know. It is left out of the tower.' }],
      ['shelf', 'Shelf', 'select', { options: SHELVES.map((s) => [s.id, s.title]) }], ['page', 'Page you\'re on', 'number', { on: 'now' }],
      ['rating', 'Your rating', 'stars', { on: 'read' }], ['note', 'Your note or review', 'long', { hint: 'It shows on the page inside the opened book.' }],
    ],
    blank: { title: '', author: '', pages: null, shelf: 'next', page: 0, rating: 0, note: '', cover: '', cloth: '#3c6f93', ink: '#fff3e4' },
  },
  listening: {
    one: 'song', folder: 'songs', picture: 'cover',
    fields: [
      ['link', 'Spotify link', 'url', { hint: 'Paste a song link and the title and cover fill in.' }], ['cover', 'Cover', 'picture'],
      ['title', 'Song', 'text', { required: true }], ['artist', 'Artist', 'text'], ['top', 'List', 'select', { options: [['', 'Liked'], ['1', 'Most played']] }],
    ],
    blank: { title: '', artist: '', top: false, cover: '', colour: '#444444', link: '' },
  },
  creating: {
    one: 'piece', folder: 'creating', picture: 'image',
    fields: [
      ['image', 'Picture or clip', 'picture', { required: true, clip: true, hint: 'JPG, PNG, GIF or a short MP4 up to 25 MB. Clips loop without sound on the board.' }],
      ['link', 'Link', 'url', { hint: 'Behance, Instagram, Pinterest or any page. A YouTube or Vimeo link plays on the page and fills in the rest.' }],
      ['title', 'Title', 'text', { required: true }], ['kind', 'Kind', 'select', { options: Object.entries(KINDS) }], ['about', 'One line about it', 'text'],
    ],
    blank: { title: '', kind: 'brand', about: '', image: '', ratio: 0.65, colour: '#dddddd', link: '' },
  },
};

/* ---------- pictures: shrunk in the browser, with a colour picked from them. A clip gives one of its frames. ---------- */
const widthOf = (m) => m.naturalWidth || m.videoWidth, heightOf = (m) => m.naturalHeight || m.videoHeight;
const loadPicture = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  if (/^http/.test(src)) img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});
const loadFrame = (src) => new Promise((resolve, reject) => {
  const video = document.createElement('video');
  video.muted = video.playsInline = true;
  video.preload = 'auto';
  video.onerror = reject;
  video.onloadeddata = () => { video.currentTime = Math.min(0.6, (video.duration || 1) / 3); };
  video.onseeked = () => (widthOf(video) ? resolve(video) : reject());
  video.src = src;
  setTimeout(reject, 9000);
});
const shrink = (m, max) => {
  const k = Math.min(1, max / Math.max(widthOf(m), heightOf(m))), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  canvas.width = Math.round(widthOf(m) * k);
  canvas.height = Math.round(heightOf(m) * k);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(m, 0, 0, canvas.width, canvas.height);
  return canvas;
};
const tint = (m) => {
  const d = shrink(m, 24).getContext('2d').getImageData(0, 0, 24, 24).data;
  let r = 0, g = 0, b = 0, n = 0.01;
  for (let i = 0; i < d.length; i += 4) {
    const weight = ((Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) * d[i + 3]) / 255 + 0.5;
    r += d[i] * weight; g += d[i + 1] * weight; b += d[i + 2] * weight; n += weight;
  }
  const dim = Math.min(1, 120 / Math.max(r / n, g / n, b / n, 1));
  return `#${[r, g, b].map((v) => Math.round((v / n) * dim).toString(16).padStart(2, '0')).join('')}`;
};
const lookOf = (m) => ({ ratio: +(heightOf(m) / widthOf(m)).toFixed(3), colour: tint(m) });

/* ---------- one form for every kind of item ---------- */
const ItemForm = ({ room, item, section, items, onDone, onCancel, onSay }) => {
  const { one, fields, picture, blank } = FORMS[room];
  const [value, setValue] = useState(() => item || { ...blank, ...(section && section !== 'all' ? { shelf: section } : {}) });
  const [error, setError] = useState('');
  const put = (next) => setValue((v) => ({ ...v, ...next }));

  const pictured = (src, m) => {
    const { ratio, colour } = lookOf(m);
    if (room === 'reading') return { cover: src, ratio, ...(item ? {} : { cloth: colour }) };
    return room === 'listening' ? { cover: src, colour } : { image: src, ratio, colour };
  };

  const pick = async (file) => {
    if (!file) return;
    setError('');
    const clip = /^video\//.test(file.type), gif = room === 'creating' && file.type === 'image/gif', url = URL.createObjectURL(file);
    if (clip && room !== 'creating') { setError('Choose a picture here, not a video.'); return; }
    if (file.size > 25e6) { setError('That file is over 25 MB. Put it on YouTube or Vimeo and paste the link instead.'); return; }
    try {
      const m = clip ? await loadFrame(url) : await loadPicture(url);
      const still = shrink(m, room === 'creating' ? 1200 : 400).toDataURL('image/jpeg', 0.84);
      const name = file.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').trim();
      setValue((v) => {
        const { video, ...rest } = v;
        const next = { ...rest, ...pictured(gif ? url : still, m), ...(clip ? { video: url } : {}) };
        if (room !== 'creating' || item) return next;
        return { ...next, title: v.title || name, ...(clip || gif ? { kind: clip ? 'video' : 'animation' } : {}) };
      });
    } catch {
      setError(clip ? 'This browser can\'t play that video. Export it as an MP4 (H.264) and try again.' : 'That file could not be read as a picture. Try a JPG or PNG.');
    }
  };

  // a link to a song or a video fills in the rest
  const lookUp = async (link) => {
    const url = link.trim(), youtube = youtubeId(url), song = room === 'listening' && /^https:\/\/open\.spotify\.com\/.*track\/\w{10,}/.test(url);
    const video = room === 'creating' && (youtube || vimeoId(url));
    if (!song && !video) return;
    const service = song ? 'https://open.spotify.com/oembed?url=' : youtube ? 'https://www.youtube.com/oembed?format=json&url=' : 'https://vimeo.com/api/oembed.json?url=';
    try {
      const found = await (await fetch(service + encodeURIComponent(song ? url.split('?')[0] : url))).json();
      // the large still is missing on some videos, and YouTube then answers with a tiny grey one
      const large = youtube && (await loadPicture(`https://i.ytimg.com/vi/${youtube}/maxresdefault.jpg`).catch(() => null));
      const m = large && widthOf(large) > 200 ? large : await loadPicture(found.thumbnail_url).catch(() => null);
      const look = m ? pictured(shrink(m, video ? 1200 : 400).toDataURL('image/jpeg', 0.84), m) : {};
      if (video && found.width) look.ratio = +(found.height / found.width).toFixed(3);
      setError('');
      setValue((v) => ({ ...v, ...(v[picture] && !song ? {} : look), title: song ? found.title : v.title || found.title, ...(video ? { kind: 'video' } : {}) }));
      onSay(`Found ${found.title}`);
    } catch {
      setError(song ? 'Spotify can\'t be reached from here. Fill in the song and artist yourself.' : 'That video can\'t be looked up from here. Add a picture and title yourself, and the link will still play.');
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const next = { ...value, title: value.title.trim() };
    if (room === 'creating' && !next.image) return setError('Choose a picture or clip first, or paste a YouTube or Vimeo link.');
    if (next.link && !web(next.link)) return setError('That link should start with https://');
    if (next.link?.includes('open.spotify.com')) [next.link] = next.link.split('?');
    if (next.pages && next.page > next.pages) return setError(`That page is past the end. The book has ${next.pages} pages.`);
    const by = room === 'reading' ? 'author' : 'artist';
    if (items.some((x) => x.id !== next.id && x.title === next.title && x[by] === next[by])) return setError('That one is already on this page.');
    if (!item && next.shelf === 'next') next.added = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    return onDone(next);
  };

  return (
    <form className="form" onSubmit={submit}>
      <h2>{item ? `Edit this ${one}` : `Add a ${one}`}</h2>
      {fields.map(([key, label, type, { required, options, hint, on, clip } = {}]) => {
        if (on && on !== value.shelf) return null;
        const id = `f-${key}`, now = value[key], more = { id, required, 'aria-describedby': hint ? `${id}-hint` : undefined };
        if (type === 'stars') {
          return (
            <fieldset className="field pick" key={key}>
              <legend>{label}</legend>
              <div>{[0, 1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name={id} checked={(now || 0) === n} onChange={() => put({ [key]: n })} aria-label={n ? `${n} out of 5` : 'No rating'} />{n ? <Star /> : 'None'}</label>)}</div>
            </fieldset>
          );
        }
        let input;
        if (type === 'picture') input = <div><span className="preview">{now && <img src={media(now)} alt="" />}</span><input {...more} required={false} type="file" accept={`image/*${clip ? ',video/*' : ''}`} onChange={(e) => pick(e.target.files[0])} /></div>;
        else if (type === 'select') input = <select {...more} value={now === true ? '1' : now || ''} onChange={(e) => put({ [key]: key === 'top' ? !!e.target.value : e.target.value })}>{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>;
        else if (type === 'long') input = <textarea {...more} rows="5" value={now || ''} onChange={(e) => put({ [key]: e.target.value })} />;
        else if (type === 'number') input = <input {...more} type="number" min="1" value={now || ''} onChange={(e) => put({ [key]: Math.round(+e.target.value) || (key === 'pages' ? null : 0) })} />;
        else input = <input {...more} type={type} value={now || ''} onChange={(e) => { put({ [key]: e.target.value }); if (type === 'url') lookUp(e.target.value); }} />;
        return <div className={`field ${type === 'picture' ? 'pic' : ''}`} key={key}><label htmlFor={id}>{label}</label>{input}{hint && <small id={`${id}-hint`}>{hint}</small>}</div>;
      })}
      <p className="err" role="alert">{error}</p>
      <div className="acts"><button type="button" className="pill" onClick={onCancel}>Cancel</button><button className="pill strong">{item ? 'Done' : 'Add it'}</button></div>
    </form>
  );
};

const HeadingForm = ({ heading, onDone, onCancel }) => {
  const [text, setText] = useState(heading);
  const [error, setError] = useState('');
  const submit = (e) => { e.preventDefault(); if (text.includes('{pages}')) onDone(text.trim()); else setError('Keep {pages} in the heading. The page count goes there.'); };
  return (
    <form className="form" onSubmit={submit}>
      <h2>Edit the heading</h2>
      <div className="field"><label htmlFor="f-heading">Heading</label><input id="f-heading" value={text} onChange={(e) => setText(e.target.value)} aria-describedby="f-heading-hint" /><small id="f-heading-hint">Keep {'{pages}'} where the live number should go.</small></div>
      <p className="err" role="alert">{error}</p>
      <div className="acts"><button type="button" className="pill" onClick={onCancel}>Cancel</button><button className="pill strong">Done</button></div>
    </form>
  );
};

/* ---------- saving ---------- */
const plain = ({ items, ...rest }) => ({ ...rest, items: items.map(({ id, ...item }) => item) });
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled';
const base64 = (blob) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result.split(',')[1]); r.onerror = reject; r.readAsDataURL(blob); });

// freshly picked pictures get a file name of their own
const pack = async (room, data) => {
  const files = [], used = new Set(data.items.flatMap((item) => [item.cover, item.image, item.video]));
  const items = [];
  for (const item of plain(data).items) {
    const next = { ...item };
    for (const key of ['cover', 'image', 'video']) {
      if (!/^(data|blob):/.test(next[key] || '')) continue;
      const blob = await (await fetch(next[key])).blob();
      const type = { 'image/jpeg': 'jpg', 'image/gif': 'gif', 'video/webm': 'webm', 'video/quicktime': 'mov' }[blob.type] || 'mp4';
      let path = `${FORMS[room].folder}/${slug(item.title)}.${type}`;
      for (let n = 2; used.has(path); n++) path = `${FORMS[room].folder}/${slug(item.title)}-${n}.${type}`;
      used.add(path);
      files.push({ path, base64: await base64(blob) });
      next[key] = path;
    }
    items.push(next);
  }
  return { files, data: { ...plain(data), items } };
};

const changes = (before, after) => {
  const old = new Map(before.items.map((x) => [x.id, x])), ids = new Set(after.items.map((x) => x.id)), kept = after.items.filter((x) => old.has(x.id));
  const added = after.items.length - kept.length, removed = before.items.length - kept.length, changed = kept.filter((x) => JSON.stringify(x) !== JSON.stringify(old.get(x.id))).length;
  const moved = kept.map((x) => x.id).join() !== before.items.filter((x) => ids.has(x.id)).map((x) => x.id).join();
  return [added && `${added} added`, removed && `${removed} removed`, changed && `${changed} changed`, moved && 'order changed', before.heading !== after.heading && 'heading changed'].filter(Boolean).join(', ');
};

// saved is what the files hold right now, content is what the page shows
const Editor = ({ room, content, saved, setSaved, form, setForm, change, onSay, onClose }) => {
  const dialog = useRef(null);
  const [status, setStatus] = useState(null);   // what the last save had to say, until the next change
  const changed = changes(saved[room], content[room]), dirty = Object.keys(content).some((r) => changes(saved[r], content[r]));
  const fresh = status?.items === content[room].items && status.heading === content[room].heading;

  useEffect(() => { if (form && !dialog.current.open) dialog.current.showModal(); else if (!form && dialog.current.open) dialog.current.close(); }, [form]);
  useEffect(() => {
    const leave = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', leave);
    return () => window.removeEventListener('beforeunload', leave);
  }, [dirty]);
  useEffect(() => {
    const escape = (e) => { if (e.key === 'Escape' && !form) onClose(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [form, onClose]);

  const save = async () => {
    const report = (text, { items, heading }) => setStatus({ text, items, heading });
    report('Saving…', content[room]);
    try {
      const { files, data } = await pack(room, content[room]);
      const answer = await fetch('/__off-hours', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ room, data, files }) });
      const result = await answer.json();
      if (!answer.ok) throw new Error(result.error);
      const now = { ...data, items: data.items.map((item, i) => ({ id: content[room].items[i].id, ...item })) };
      setSaved((s) => ({ ...s, [room]: now }));
      change(room, now);
      report(`Saved to ${result.saved}. Commit and push to put it live.`, now);
    } catch (error) {
      report(`Not saved. ${error.message}`, content[room]);
    }
  };

  const done = (item) => {
    const isNew = item.id === undefined;
    change(room, ({ items }) => ({ items: isNew ? [{ id: `new-${Date.now()}`, ...item }, ...items] : items.map((x) => (x.id === item.id ? item : x)) }));
    setForm(null);
    onSay(`${item.title} ${isNew ? 'added' : 'changed'}`);
  };
  const cancel = () => setForm(null);

  return (
    <>
      <div className="editbar">
        <p><b>Editing {room[0].toUpperCase() + room.slice(1)}</b><span>{fresh ? status.text : (changed ? `${changed[0].toUpperCase()}${changed.slice(1)}. Not saved yet.` : 'Drag to reorder. Nothing changed yet.')}</span></p>
        {content[room].heading && <button type="button" className="pill" onClick={() => setForm({ heading: true })}>Heading</button>}
        <button type="button" className="pill" disabled={!changed} onClick={() => setForm({ discard: true })}>Discard</button>
        <button type="button" className="pill strong" disabled={!changed} onClick={save}>Save</button>
      </div>
      <dialog ref={dialog} className="form-dialog" aria-label="Edit" onClose={() => { if (!dialog.current.open) cancel(); }} onClick={(e) => { if (e.target === dialog.current) cancel(); }}>
        <button type="button" className="shut" aria-label="Close" onClick={cancel}><Icon name="close" /></button>
        {form?.heading && <HeadingForm heading={content[room].heading} onDone={(heading) => { change(room, { heading }); setForm(null); }} onCancel={cancel} />}
        {form?.discard && (
          <form className="form" onSubmit={(e) => { e.preventDefault(); change(room, saved[room]); setForm(null); }}>
            <h2>Discard your changes?</h2>
            <p>{changed}. The page goes back to what is saved.</p>
            <div className="acts"><button type="button" className="pill" onClick={cancel}>Keep editing</button><button className="pill strong">Discard</button></div>
          </form>
        )}
        {form?.room && <ItemForm key={form.item?.id || 'new'} room={form.room} item={form.item} section={form.section} items={content[form.room].items} onDone={done} onCancel={cancel} onSay={onSay} />}
      </dialog>
    </>
  );
};

export default Editor;
