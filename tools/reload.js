// Runs only in the copy that npm run dev makes. It reloads the page after a new build.
const version = () => fetch('version.txt', { cache: 'no-store' }).then(r => (r.ok ? r.text() : null)).catch(() => null);
const first = await version();
// A match, a demo or a menu isn't interrupted: the game reloads once it is back on the title screen, which has this link.
const free = () => !document.querySelector('#menu') || document.body.classList.contains('characters') || document.querySelector('#menu .characters');
setInterval(async () => {
  const now = await version();
  if (first && now && now !== first && free()) location.reload();
}, 1000);
