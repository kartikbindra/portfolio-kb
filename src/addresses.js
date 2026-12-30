// Off hours has an address of its own: off-hours.kartikbindra.in.
// Everywhere else (npm start, Vercel previews) the same pages sit under /off-hours, so a change can be tried before it goes live.
const { protocol, host, hostname } = window.location;

export const onOffHours = hostname.startsWith('off-hours.');

// where the rooms start, on the address you are looking at
export const rooms = onOffHours ? '' : '/off-hours';

// links across: from the site to off hours, and back
export const offHours = /^(www\.)?kartikbindra\.in$/.test(hostname) ? 'https://off-hours.kartikbindra.in/' : '/off-hours';
export const site = onOffHours ? `${protocol}//${host.slice('off-hours.'.length)}` : '';
