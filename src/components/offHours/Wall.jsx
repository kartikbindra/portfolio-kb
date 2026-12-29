import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './shared';

const HEAD = 42;   // height of a section heading, as in offHours.css
const ONE = [{ id: 'all' }];

/* Works out where everything goes, so items can glide when the filter, the shelf or the order changes.
   Sections with a title stand in rows, with the covers on one line. Without titles, each item goes under the shortest column. */
const arrange = (order, width, { sections, sectionOf, shows, editing, look }) => {
  const small = width < 520;
  const gap = small ? look.tight || 18 : Math.min(look.gap, width * 0.036);
  const columns = Math.max(2, Math.min(look.max, Math.floor((width + gap) / ((small ? 130 : look.min) + gap))));
  const places = {}, heads = {};
  let top = 0;

  for (const section of sections) {
    const cells = order.filter((item) => shows(item) && sectionOf(item) === section.id);
    if (editing) cells.unshift({ id: `add-${section.id}`, add: true });
    if (section.title) {
      if (!cells.length) continue;
      heads[section.id] = top;
      top += HEAD + (editing ? 34 : 24);
    }
    const n = !section.wide ? columns : cells.length > 1 && width > 900 ? 2 : 1;
    const w = section.wide && n < 2 ? Math.min(width, 760) : (width - gap * (n - 1)) / n;
    const face = section.wide ? (small ? 124 : 190) : w;
    const heightOf = (cell) => look.height(cell.add ? null : cell, face);
    const footOf = (cell) => look.foot(cell.add ? null : cell, editing);

    if (section.title) {
      for (let i = 0; i < cells.length; i += n) {
        const row = cells.slice(i, i + n), base = top + Math.max(...row.map(heightOf));
        row.forEach((cell, c) => { const h = heightOf(cell); places[cell.id] = { x: c * (w + gap), y: base - h, w, h, face }; });
        top = base + Math.max(...row.map(footOf));
      }
      top += small ? 26 : 38;
    } else {
      const ends = Array(n).fill(top);
      for (const cell of cells) {
        const c = ends.indexOf(Math.min(...ends)), h = heightOf(cell);
        places[cell.id] = { x: c * (w + gap), y: ends[c], w, h, face };
        ends[c] += h + footOf(cell);
      }
      top = Math.max(...ends);
    }
  }
  return { places, heads, height: Math.max(0, top - (sections[0].title ? 38 : 10)) };
};

const boxOf = ({ x, y, w, h, face }, n) => ({ width: w, transform: `translate(${x}px, ${y}px)`, '--h': `${h}px`, '--w': `${face}px`, '--n': n % 12 });

const Item = memo(({ item, x, y, w, h, face, n, gone, dragged, section, current, view, act }) => (
  <li
    className={[gone && 'gone', dragged && 'drag', current && 'current'].filter(Boolean).join(' ') || undefined}
    data-part={section}
    data-id={item.id}
    inert={gone ? '' : undefined}
    style={boxOf({ x, y, w, h, face }, n)}
    onPointerDown={act.editing ? (e) => act.grab(e, item) : undefined}
    onClick={act.editing ? () => act.open(item) : undefined}
  >
    <button type="button" className="hang" aria-label={view.name(item)} onClick={act.editing ? undefined : (e) => act.open(item, e.currentTarget.parentElement)}>
      {view.face(item)}
      <small>{view.caption(item)}</small>
    </button>
    {view.extra?.(item)}
    {act.editing && (
      <span className="hands">
        <button type="button" className="grab" aria-label={`Move ${item.title}, use the arrow keys`} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => act.nudge(e, item)}>⠿</button>
        <button type="button" className="pen" aria-label={`Edit ${item.title}`}><Icon name="edit" /></button>
        <button type="button" className="bin" aria-label={`Remove ${item.title}`} onClick={(e) => { e.stopPropagation(); act.remove(item); }}><Icon name="close" /></button>
      </span>
    )}
  </li>
));

const everything = () => true;
const nowhere = () => 'all';

/* items: what hangs here, each with its own id.   view: how one item looks (face, caption, name, extra).
   look: sizes (min, max, gap, tight, height, foot).   edit: null, or what the editor does with a change. */
const Wall = ({ items, sections = ONE, sectionOf = nowhere, shows = everything, view, look, onOpen, currentId, edit, className = '', ...rest }) => {
  const box = useRef(null), seen = useRef({}), skipClick = useRef(false);
  const [width, setWidth] = useState(0);
  const [stage, setStage] = useState('');       // '' at first, then 'live' (things glide), then 'live calm' (nothing rises in any more)
  const [drag, setDrag] = useState(null);       // { id, place, order } while something is being dragged
  const editing = !!edit;

  useLayoutEffect(() => {
    const measure = () => { if (box.current.clientWidth) setWidth(box.current.clientWidth); };   // no width while the room is hidden
    const watcher = new ResizeObserver(measure);
    measure();
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const ready = width > 0;
  useEffect(() => {
    if (!ready) return undefined;
    const live = setTimeout(() => setStage('live'), 120), calm = setTimeout(() => setStage('live calm'), 1600);
    return () => { clearTimeout(live); clearTimeout(calm); };
  }, [ready]);

  const ordered = useMemo(() => sections.flatMap((s) => items.filter((item) => sectionOf(item) === s.id)), [items, sections, sectionOf]);
  const order = drag ? drag.order : ordered;
  const plan = useMemo(() => arrange(order, width, { sections, sectionOf, shows, editing, look }), [order, width, sections, sectionOf, shows, editing, look]);
  useEffect(() => { Object.assign(seen.current, plan.places); }, [plan]);

  // `to` is another item, or the add tile of a section, which stands for the start of that section
  const swap = (list, item, to) => {
    const section = to.add ? to.section : sectionOf(to), across = section !== sectionOf(item);
    const from = list.indexOf(item), down = !to.add && from < list.indexOf(to);
    const next = list.filter((x) => x !== item), rank = (id) => sections.findIndex((s) => s.id === id);
    const at = to.add ? next.findIndex((x) => rank(sectionOf(x)) >= rank(section)) : next.indexOf(to) + (down !== across ? 1 : 0);
    next.splice(at < 0 ? next.length : at, 0, across ? edit.reshelve(item, section) : item);
    return next;
  };

  const grab = (e, item) => {
    skipClick.current = false;
    if (e.button || (e.pointerType !== 'mouse' && !e.target.closest('.grab')) || e.target.closest('.pen,.bin,.rate')) return;
    const start = plan.places[item.id], at = box.current.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, scroll0 = window.scrollY;
    let list = ordered, moving = false;
    e.preventDefault();
    const move = (v) => {
      const scrolled = window.scrollY - scroll0, dx = v.clientX - x0, dy = v.clientY - y0 + scrolled;
      if (!moving && Math.hypot(dx, dy) < 6) return;
      moving = skipClick.current = true;
      const { places } = arrange(list, width, { sections, sectionOf, shows, editing, look });
      const px = v.clientX - at.left, py = v.clientY - at.top + scrolled, held = list.find((x) => x.id === item.id);
      const targets = [...list.filter(shows), ...sections.filter((s) => s.title).map((s) => ({ id: `add-${s.id}`, add: true, section: s.id }))];
      let best = null, nearest = Infinity;
      for (const target of targets) {
        const p = places[target.id], d = Math.hypot(p.x + p.face / 2 - px, p.y + p.h / 2 - py);
        if (d < nearest) { nearest = d; best = target; }
      }
      if (best && best !== held) list = swap(list, held, best);
      setDrag({ id: item.id, place: { ...start, x: start.x + dx, y: start.y + dy }, order: list });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      setDrag(null);
      if (moving) edit.save(list);
      setTimeout(() => { skipClick.current = false; });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const nudge = (e, item) => {
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const on = ordered.filter(shows), to = on[on.indexOf(item) + by];
    if (!to) return;
    const next = swap(ordered, item, to), moved = next.find((x) => x.id === item.id), section = sections.find((s) => s.id === sectionOf(moved));
    const beside = next.filter((x) => sectionOf(x) === section.id);
    edit.save(next);
    edit.say(`${item.title} is now ${beside.indexOf(moved) + 1} of ${beside.length}${section.title ? ` in ${section.title}` : ''}`);
    // a book that changes shelf is drawn afresh, so the handle is found again
    requestAnimationFrame(() => box.current?.querySelector(`[data-id="${item.id}"] .grab`)?.focus());
  };

  // one steady set of actions, so a change to one item does not redraw the others
  const latest = useRef({});
  latest.current = { grab, nudge, open: (item, li) => { if (!skipClick.current) (edit ? edit.open : onOpen)(item, li); }, remove: (item) => edit.save(ordered.filter((x) => x !== item)) };
  const act = useMemo(() => ({
    editing,
    grab: (...a) => latest.current.grab(...a),
    nudge: (...a) => latest.current.nudge(...a),
    open: (...a) => latest.current.open(...a),
    remove: (...a) => latest.current.remove(...a),
  }), [editing]);

  const cells = (section) => ordered.filter((item) => sectionOf(item) === section.id).map((item) => {
    const place = plan.places[item.id], dragged = drag?.id === item.id;
    const { x, y, w, h, face } = (dragged ? drag.place : place) || seen.current[item.id] || { x: 0, y: 0, w: 0, h: 0, face: 0 };
    return (
      <Item
        key={item.id} item={item} n={ordered.indexOf(item)} x={x} y={y} w={w} h={h} face={face}
        gone={!place} dragged={dragged} section={section.title && section.id} current={item.id === currentId} view={view} act={act}
      />
    );
  });
  const addTile = (section) => editing && plan.places[`add-${section.id}`] && (
    <li className="add" style={boxOf(plan.places[`add-${section.id}`], 0)}>
      <button type="button" onClick={() => edit.add(section.id)}><i>+</i>{edit.addLabel}</button>
    </li>
  );

  const Box = sections[0].title ? 'div' : 'ul';
  return (
    <Box ref={box} className={`wall-items ${stage} ${className}`} style={{ height: plan.height }} {...rest}>
      {ready && (sections[0].title ? sections.map((section) => (
        <section key={section.id} aria-labelledby={`part-${section.id}`} hidden={!(section.id in plan.heads)}>
          <h2 className="part" id={`part-${section.id}`} style={{ transform: `translateY(${plan.heads[section.id] || 0}px)` }}>
            {section.title} {!section.wide && <span>{order.filter((item) => sectionOf(item) === section.id).length}</span>}
          </h2>
          <ul>{addTile(section)}{cells(section)}</ul>
        </section>
      )) : <>{addTile(sections[0])}{cells(sections[0])}</>)}
    </Box>
  );
};

export default memo(Wall);
