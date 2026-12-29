import { useEffect, useRef, useState } from 'react';
import { seeded } from './shared';

// The record is drawn 1000 wide. The needle runs from the outer groove to the inner one, and rests beside the record.
const OUTER = 450, INNER = 190, REST = 512;
const DX = -485, DY = 405, REACH = 600, SPAN = Math.hypot(DX, DY), BASE = Math.atan2(DY, DX);
const angleAt = (r) => ((BASE - Math.acos((SPAN ** 2 + REACH ** 2 - r ** 2) / (2 * SPAN * REACH))) * 180) / Math.PI - 90;

const drawGrooves = (canvas) => {
  const ctx = canvas.getContext('2d'), random = seeded(9), k = 900 / 960;
  ctx.setTransform(1, 0, 0, 1, 450, 450);
  ctx.clearRect(-450, -450, 900, 900);
  for (let r = 468; r > 160; r -= 2.4) {
    const quiet = r > OUTER || r < INNER;
    for (let s = 0; s < 5; s++) {
      const a = random() * 6.28;
      ctx.beginPath();
      ctx.arc(0, 0, r * k, a, a + 0.5 + random() * 1.9);
      ctx.strokeStyle = random() > 0.5 ? `rgba(0,0,0,${quiet ? 0.05 : 0.1 + random() * 0.2})` : `rgba(255,255,255,${quiet ? 0.02 : 0.03 + random() * 0.09})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * k, 0, 7);
    ctx.strokeStyle = `rgba(0,0,0,${quiet ? 0.3 : 0.13})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
};

const short = (text, n) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);

const Label = ({ song }) => (
  <svg className="label" viewBox="0 0 100 100" aria-hidden="true">
    <rect width="100" height="100" fill="#f6efe2" />
    <path d="M0 50h100v50H0z" fill={song.colour} opacity=".9" />
    <text x="50" y="26" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#2b1214">{short(song.title, 15)}</text>
    <text x="50" y="37" textAnchor="middle" fontSize="6.5" fill="#2b1214">{short(song.artist, 22)}</text>
    <text x="50" y="76" textAnchor="middle" fontSize="6.5" fill="#fff">Side A</text>
    <circle cx="50" cy="50" r="2.4" fill="#111" />
  </svg>
);

const Turntable = ({ player, song, on, pos, dur, deck }) => {
  const grooves = useRef(null);
  const [held, setHeld] = useState(null);   // where the needle is while the arm is being dragged
  useEffect(() => { drawGrooves(grooves.current); }, []);

  const needle = held ?? (on || pos > 0 ? OUTER - (OUTER - INNER) * (dur ? Math.min(1, pos / dur) : 0) : REST);
  const turn = { transform: `rotate(${angleAt(needle)}deg)` };

  const under = (e) => {
    const b = deck.current.getBoundingClientRect(), scale = 1000 / b.width;
    return Math.max(INNER, Math.min(REST, Math.hypot((e.clientX - b.left) * scale - 500, (e.clientY - b.top) * scale - 500)));
  };
  // drag the arm along the record to seek, or off it to stop
  const drop = () => {
    if (held === null) return;
    if (held > OUTER + 14) player.lift(); else player.seek((OUTER - Math.min(held, OUTER)) / (OUTER - INNER));
    setHeld(null);
  };

  return (
    <div className={`deck ${held !== null ? 'held' : ''}`} ref={deck} style={{ '--vinyl': song.colour }}>
      <div className="shade" />
      <div className="vinyl" onClick={() => player.toggle()}>
        <div className="spin"><canvas className="grooves" ref={grooves} width="900" height="900" /><Label song={song} /></div>
        <div className="sheen" />
      </div>
      <svg className="over" viewBox="0 0 1000 1000" aria-hidden="true">
        <defs><linearGradient id="arm-metal" x1="0" x2="1"><stop offset="0" stopColor="#8d9296" /><stop offset=".4" stopColor="#f4f5f5" /><stop offset="1" stopColor="#777c80" /></linearGradient></defs>
        <circle className="band" cx="500" cy="500" r="450" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="5" style={{ r: `${Math.min(needle, OUTER)}px`, opacity: needle > OUTER ? 0 : 1 }} />
        <circle cx="500" cy="500" r="8" fill="#e9eaea" />
        <g transform="translate(1000 120)"><g className="arm arm-shadow" style={turn}><path d="M0-70V530l-9 70" /></g></g>
        <circle cx="985" cy="95" r="62" fill="#1b1c1e" /><circle cx="985" cy="95" r="48" fill="#2b2d30" />
        <g transform="translate(985 95)">
          <g
            className="arm grip" style={turn}
            onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setHeld(under(e)); }}
            onPointerMove={(e) => { if (held !== null) setHeld(under(e)); }} onPointerUp={drop} onPointerCancel={drop}
          >
            <rect x="-70" y="-120" width="140" height="780" fill="transparent" />
            <rect x="-25" y="-118" width="50" height="66" rx="7" fill="#2b2d30" /><rect x="-25" y="-104" width="50" height="5" fill="#55595d" />
            <rect x="-7" y="-60" width="14" height="600" rx="6" fill="url(#arm-metal)" /><circle r="24" fill="url(#arm-metal)" /><circle r="9" fill="#2b2d30" />
            <g transform="translate(0 530) rotate(9)"><rect x="-19" y="0" width="38" height="80" rx="6" fill="#dfe1e2" /><rect x="-11" y="34" width="22" height="38" rx="3" fill="#d8492c" /></g>
          </g>
        </g>
      </svg>
    </div>
  );
};

export default Turntable;
