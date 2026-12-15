# Roseto Mini Golf

A 3D mini golf game that runs in the browser, with a course for each Italian region.

- **Abruzzo**: 18 holes around Roseto degli Abruzzi, par 51.
- **Toscana**: 18 holes from the Ponte Vecchio to the Palio in Siena, par 52.

Play it at the GitHub Pages address of this repository. After the first visit it also works offline, and on a phone you can add it to the Home Screen ("Add to Home Screen" in Safari, "Install app" in Chrome) to play it like an app.

## Controls

- Drag back from the ball to aim and set the power, then let go to putt.
- Right-drag (or two fingers) to orbit, scroll to zoom, V for the overview, Tab for the scorecard.
- Easy, Hard (the aim arrow sways) and Expert difficulties; up to four players.

## Files

Plain static files, no build step: `index.html`, the game scripts (`course.js`, `toscana.js`, `toscana3d.js`, `game.js`), `vendor.js` (three.js 0.159, MIT licence), the Barlow and Cormorant Garamond fonts (SIL Open Font Licence) and `sw.js` for offline play.
