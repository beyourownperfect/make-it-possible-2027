# Make it POSSIBLE! · Issue 2027 (v1.0.0)

A calm, playful, local-first **2027 Vision Board Studio** designed as an editorial broadsheet × indie cutout zine, complete with procedural Web Audio Foley, optional ambient loops, and a living AI-ready `YEAR_LOG_2027.md` chronicle.

**Zero accounts. Zero servers. Zero tracking.** Everything stays privately in your browser's IndexedDB.

## Highlights

### 1. Dimmed Arrival & Fairy String Lights
- Every new visit opens gently dimmed with a **"Turn the lights on."** switch and the board's own string lights, unlit. Flip the switch, or light the bulbs one by one. Reloading the page does not repeat it.
- The bulbs on the **Vision Board** stay playable: tap one to switch it, or slide across them to play the string.
- Toggle lights on/off anytime from the top bar lightbulb button.

### 2. 2027 Vision Board (`Vision Board` tab)
- **Light & Dark Mode:** one sun/moon button in the top bar, on every page.
- **Blank squares:** a new board asks "What do you want in 2027?" on every square. Tap one to write on it, or tap **Idea** for a suggestion.
- **Collapsed Grid Size Picker:** Defaults to a focused **`3×3`** grid (9 goals); **`4×4`** and **`5×5`** stay hidden inside the compact size dropdown until you want to expand. Goals that do not fit a smaller grid are kept and return when the grid grows again.
- **Photo-Flip Goal Cards:** Drop, upload, or drag a JPEG/PNG/WebP image onto any square (EXIF stripped via Canvas compression, SVG blocked). Use the **`Move`** icon to **drag-to-frame** which part of the picture shows and zoom **`−` / `+`** (`1×`–`2.4×`).
- **3D Flip Back:** Edit goal title, write what the picture means, tag to **Mind-Map Words**, switch badge style (`DONE ✓` / `YAY! ★`), and edit completion reflections.
- **Year-End Review Mode:** the **`Year-End Review`** button appears on December 1, 2027. Use it to mark every goal **Done** (**green overlay**) or **Did not do** (**red overlay**) with a stacked green/red progress bar.
- **Completion Journaling Prompt:** Marking a goal **Done** opens a gentle, skippable reflection modal with rotating prompts (`↻ New prompt`) saved on the card back and logged into `YEAR_LOG_2027.md`.

### 3. Weekly Check-In & Dotted-Grid Mind Map (`Weekly` tab)
- **Tactile Habit Tracker (`Sunday Ritual Sheet`):** Real Mon–Sun date tiles highlighting today, 1-click **`Today`** check-in button, gentle weekly targets (`1×`–`7×/wk`), Word-linked color badges, inline editing, and a **Two-Line Reflection** card (*One focus* + *One small win*).
- **Year view:** every week of the year for each habit, by month, with its check-ins. Tap a square to open that week.
- **Empty Dotted-Grid `Vision Board 2027` Mind Map:** Start clean around the center **`Vision Board 2027`** anchor, drop in life-area Words (**`+ Health`**, **`+ Wealth`**, **`+ Relationship`**, **`+ Creativity`**, or custom words), drag freely, resize with **`−` / `+`** or the **`↘`** corner handle (`0.7×`–`2.0×`), pull curved pluckable strings out to **"things to keep in mind"** notes, and click **`X goals`** to jump straight to tagged Vision Board photos.

### 4. Archive & Living `YEAR_LOG_2027.md` (`Archive` tab)
- **Auto-Updated Markdown Year Log:** Captures Mind-Map Words, reminder notes, relationships graph, Vision Board goals + statuses + photo flags + meanings + completion journal reflections, Weekly habits/reflections, and a debounced chronological activity log.
- **`Copy .md`**, **`Copy + AI Summary Prompt`**, and **`Download .md`** work in every browser.
- **Optional File Auto-Sync (Chrome / Edge):** Link a local `.md` file via the File System Access API for automatic on-disk writes (~1.2s debounce).
- **Seasonal Snapshots, Printable Poster PNG of your Vision Board (`A4` / `US Letter`) & Full `.mip2027.json` Backup Export/Import** (with embedded compressed media and storage quota readout).

### 5. Time Capsule, Page Guide & Foley Audio
- **Perforated `DO NOT PEEK` Time Capsule Letter:** Seal a letter to Dec 31, 2027 with live countdown and gentle tear-strip early open. While sealed, its body text is **never** included in `YEAR_LOG_2027.md`.
- **Context-Aware `? Guide` Button:** Available on every tab (and directly inside the Weekly Check-In header).
- **Procedural Foley & Ambience Studio:** Organic Web Audio sounds with micro-pitch variance and stereo panning, plus optional **Hearth**, **Rain**, and **Vinyl** ambient loops.

### 6. Keyboard & Undo
- **Undo / redo** (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`) covers goals, words, notes, habits, and reflections. A burst of typing or one drag is one step. Undo never takes back the Time Capsule letter, except after a snapshot restore or a backup import.
- **Mind map:** `Tab` to a Word or Note, arrow keys move it, `Delete` removes it. **Photo framing:** arrow keys move the photo.
- **Dialogs and menus** close with `Esc` and return focus to where you were.

## Commands
```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm run test
npm run build
```

## How saving works
- Edits are saved about 0.3 seconds after you stop, and at once when the page is hidden or closed.
- Saved data that no longer matches the expected shape is repaired field by field. The untouched original is kept in IndexedDB under `mip2027:board:rescue`.
- Two open tabs keep each other up to date.
- Everyone who opens the site gets their own board, stored only in their own browser. Nothing is uploaded.
- On the first edit the app asks the browser to keep the board permanently (`navigator.storage.persist()`). **Archive** shows whether it agreed, and what to do if not.
- Safari can clear a site's data after 7 days of browsing without a visit. Adding the site to the Home Screen avoids this, which is why there is a web app manifest. The Home Screen copy has its own storage, so move a board there with Export and Import Backup.
- A backup reminder appears when the board has changed and there has been no backup for 30 days, or 7 days if the browser has not agreed to keep it.

## How offline opening works
- The build writes `sw.js` from `offline/worker.js`. After one visit, the site opens without a connection.
- Online, the page itself always comes from the network first, so a deploy shows up as before. The kept copy is replaced once the old version's tabs are closed.
- It stores only the site's own files and fonts. Boards and photos stay in IndexedDB.
- It is off in `npm run dev`. Use `npm run build && npm run preview` to try it.

## Notes & Known Limitations
- **Local-only storage:** All data lives in IndexedDB (`mip2027:*`). Clearing browser data, private windows, and losing the device all erase it. Use **Archive → Export Backup** periodically so you keep a portable copy.
- **File auto-sync:** Silent writes to disk require Chrome or Edge (File System Access API) and remember the linked file, and may ask to reconnect after reloading the browser.
- **iOS Silent Mode:** The hardware Silent switch mutes Web Audio by default on iOS Safari.
- **Time Capsule date lock:** Uses your local device clock as a mindful ritual (not cryptographic encryption).
- **Poster export memory:** `A4`/`Letter` renders at `300 DPI` with an automatic `150 DPI` fallback on memory-constrained devices.
