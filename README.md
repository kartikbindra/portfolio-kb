this is my portfolio

## Off hours

The reading, listening and creating rooms live at [off-hours.kartikbindra.in](https://off-hours.kartikbindra.in). It is the same project and the same deploy: `src/addresses.js` works out which address you are on, and `vercel.json` forwards the old `/off-hours` links.

To change them, run `npm start`, open `localhost:3000/off-hours` and press the pencil. Drag to reorder, add, edit, rate or remove, then press Save. That writes to the project, so commit and push to put it live. The pencil never appears on the live site.

- `src/data/offHours` holds the lists, one line per book, song or piece. They can be edited by hand too.
- `public/media` holds the covers, pictures and clips.
- Still to fill in: `rating` (1 to 5, 0 means not rated), `note` and `page` in `reading.json`.
