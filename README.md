# Mini Golf World Tour

A 3D mini golf game that runs in the browser. The tour starts in Italy, with a course for each region.

- **Abruzzo**: 18 holes around Roseto degli Abruzzi, par 51.
- **Toscana**: 18 holes from the Ponte Vecchio to the Palio in Siena, par 52.

Play it at the GitHub Pages address of this repository. After the first visit it also works offline, and on a phone you can add it to the Home Screen ("Add to Home Screen" in Safari, "Install app" in Chrome) to play it like an app.

## Play online

Choose **Play online** on the title screen, host a room and send friends the invite link (or the five-letter room code). Up to four players take turns exactly as they do on one device, and each player putts on their own phone or computer. Everyone can be on any network, anywhere: the game connects through public MQTT relays over secure WebSockets, with no server to run and no account. The room code is turned into an encryption key, so the relay only ever sees scrambled data. The host keeps the game open while friends join; if someone leaves mid-round, their turns count as the maximum and the round carries on.

The relay addresses are at the top of `net.js` (`wss://broker.emqx.io:8084/mqtt` and `wss://broker.hivemq.com:8884/mqtt`). Those are free public test brokers; for heavy use, put your own broker first in that list, the same way as in Deal Estate.

## Controls

- Drag back from the ball to aim and set the power, then let go to putt.
- Right-drag (or two fingers) to orbit, scroll to zoom, V for the overview, Tab for the scorecard.
- Easy, Hard (the aim arrow sways) and Expert difficulties; up to four players.

## Files

Plain static files, no build step: `index.html`, the game scripts (`kit.js`, `net.js`, `course.js`, `toscana.js`, `toscana3d.js`, `game.js`), `vendor/mqtt.min.js` (MQTT.js, MIT licence), `vendor.js` (three.js 0.159, MIT licence), the Barlow and Cormorant Garamond fonts (SIL Open Font Licence) the textures and models in `tex/` (from the Quaternius Medieval Village MegaKit, CC0, recoloured and reworked for the courses) and `sw.js` for offline play.
