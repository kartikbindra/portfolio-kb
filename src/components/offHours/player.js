// Plays songs on the page through Spotify's own embed, so nobody has to open the app.
// Visitors signed in to Spotify in this browser hear whole songs, everyone else hears previews.

// Spotify's script is asked for once per visit, the first time the listening room opens
let script;
const spotify = () => {
  if (!script) {
    script = new Promise((resolve, reject) => {
      window.onSpotifyIframeApiReady = resolve;
      const tag = document.createElement('script');
      tag.src = 'https://open.spotify.com/embed/iframe-api/v1';
      tag.async = true;
      tag.onerror = () => { script = null; tag.remove(); reject(new Error('Spotify did not load')); };
      document.head.append(tag);
    });
  }
  return script;
};

const uriOf = (song) => {
  const found = /track[/:]([A-Za-z0-9]{10,})/.exec(song?.link || '');
  return found && `spotify:track:${found[1]}`;
};

const BLOCKED = 'Spotify\'s player can\'t load here, so there is no sound. Open the song in Spotify to hear it.';

export default function createPlayer() {
  let state = { song: null, on: false, pos: 0, dur: 0, used: false, mode: 'idle', note: '' };   // mode: idle, loading, ready, blocked
  let host = null, embed = null, list = [], visit = 0;
  let want = false, startedAt = 0, stoppedAt = 0;   // want: what the listener asked for last, which Spotify can be slow to follow
  const listeners = new Set();
  const set = (next) => { state = { ...state, ...next }; listeners.forEach((tell) => tell()); };

  const load = () => {
    const uri = uriOf(state.song);
    if (!uri) return set({ note: 'This song has no Spotify link yet.' });
    embed.loadUri(uri);
    if (want) embed.play();
  };

  const update = ({ data }) => {
    // a pause sent during a change of song gets lost, so it is sent again
    if (!data.isPaused && !want && performance.now() - stoppedAt < 2500) return embed.pause();
    // a preview ends by standing still on its last moment, a full song by pausing there
    const { pos, dur, on } = state;
    const atEnd = data.duration > 0 && (data.position >= data.duration - 60 || (data.isPaused && dur > 0 && pos > dur - 1600));
    const finished = on && want && atEnd && performance.now() - startedAt > 3000;
    if (!data.isPaused) want = true;
    set({ dur: data.duration, pos: data.position, on: !data.isPaused });
    if (finished) step(1);
  };

  const boot = () => {
    if (state.mode !== 'idle' || !state.song || !host) return;
    const mine = visit, here = () => mine === visit;
    const fail = () => { if (here() && state.mode === 'loading') set({ mode: 'blocked', note: BLOCKED }); };
    set({ mode: 'loading' });
    setTimeout(fail, 9000);
    spotify().then((api) => {
      if (!here()) return;
      const spot = document.createElement('div');   // Spotify swaps this for its own frame
      host.replaceChildren(spot);
      api.createController(spot, { uri: uriOf(state.song), width: '100%', height: 80 }, (controller) => {
        if (!here()) return;
        embed = controller;
        // it says ready again after every change of song, and drops any play sent before that
        controller.addListener('ready', () => {
          if (!here()) return;
          const first = state.mode !== 'ready';
          set({ mode: 'ready', note: '' });
          if (want && !state.on) first ? load() : controller.play();
        });
        controller.addListener('playback_update', (e) => { if (here()) update(e); });
      });
    }, fail);
  };

  const toggle = (go = !state.on) => {
    want = go;
    if (!go) stoppedAt = performance.now();
    set({ used: true });
    if (state.mode === 'ready') {
      if (!go) embed.pause(); else if (state.pos > 0) embed.resume(); else embed.play();
    }
    if (state.mode === 'blocked' || !go) set({ on: go });
  };

  const put = (song) => {
    if (song.id === state.song?.id) return toggle(true);
    want = true;
    startedAt = performance.now();
    set({ song, pos: 0, dur: 0, used: true, on: state.mode === 'blocked' });
    if (state.mode === 'ready') load(); else boot();
  };

  const step = (by) => {
    if (!list.length) return;
    const at = list.findIndex((song) => song.id === state.song?.id);
    put(list[at < 0 ? 0 : (at + by + list.length) % list.length]);
  };

  return {
    get: () => state,
    subscribe(tell) { listeners.add(tell); return () => listeners.delete(tell); },
    mount(element) { host = element; },
    unmount() {
      visit += 1;
      want = false;
      try { embed?.destroy?.(); } catch { /* it was already gone */ }
      host?.replaceChildren();
      host = embed = null;
      set({ mode: 'idle', on: false, pos: 0, dur: 0, note: '' });
    },
    // the songs on show, which previous and next walk through
    setList(songs) { list = songs; },
    enter(songs) {
      const song = songs.find((s) => s.id === state.song?.id) || songs[0] || null;
      if (song !== state.song) set({ song });
      boot();
    },
    put,
    step,
    toggle,
    stop() { if (state.on) toggle(false); },
    // k runs from 0 at the edge of the record to 1 at the end of the song
    seek(k) {
      if (state.mode === 'ready') {
        if (state.dur) { embed.seek((k * state.dur) / 1000); set({ pos: k * state.dur }); }
        if (!state.on) toggle(true);
      } else {
        set({ pos: k, dur: 1 });
        toggle(true);
      }
    },
    lift() { toggle(false); set({ pos: 0 }); },
  };
}
