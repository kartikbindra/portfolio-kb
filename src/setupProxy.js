// Runs only with `npm start`, on your own machine. It lets the off-hours editor save straight into this project:
// the lists go to src/data/offHours and the pictures to public/media. Commit and push to put a change live.
const fs = require('fs');
const path = require('path');

const FOLDERS = { reading: 'covers', listening: 'songs', creating: 'creating' };
const LIMIT = 80 * 1024 * 1024;

// only this computer, and only from the site itself
const allowed = (req) => {
  const host = req.headers.host || '';
  return /^(127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress) && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) && req.headers.origin === `http://${host}`;
};

const read = (req) => new Promise((resolve, reject) => {
  const parts = [];
  let size = 0;
  req.on('data', (part) => {
    size += part.length;
    if (size > LIMIT) { reject(new Error('That is too much to save at once.')); req.destroy(); } else parts.push(part);
  });
  req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
  req.on('error', reject);
});

// one line per item, so a change is easy to read in Git
const print = ({ items, ...rest }) => {
  const head = Object.entries(rest).map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},\n`).join('');
  return `{\n${head}  "items": [\n${items.map((item) => `    ${JSON.stringify(item)}`).join(',\n')}\n  ]\n}\n`;
};

module.exports = (app) => {
  app.post('/__off-hours', async (req, res) => {
    const answer = (status, body) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); };
    if (!allowed(req)) return answer(403, { error: 'Saving only works on the computer that runs the site.' });
    try {
      const { room, data, files = [] } = JSON.parse(await read(req));
      const folder = Object.hasOwn(FOLDERS, room) && FOLDERS[room];
      if (!folder || !Array.isArray(data?.items) || !files.every((f) => new RegExp(`^${folder}/[a-z0-9-]+\\.(jpg|gif|mp4|webm|mov)$`).test(f.path))) return answer(400, { error: 'That change could not be read.' });
      files.forEach((f) => fs.writeFileSync(path.join(__dirname, '..', 'public', 'media', ...f.path.split('/')), Buffer.from(f.base64, 'base64')));
      fs.writeFileSync(path.join(__dirname, 'data', 'offHours', `${room}.json`), print(data));
      return answer(200, { saved: `src/data/offHours/${room}.json` });
    } catch (error) {
      return answer(500, { error: error.message });
    }
  });
};
