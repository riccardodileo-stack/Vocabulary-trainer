// Builds the app icon, the splash image and the notification icon from the mascot
// (src/components/goricheco/modello.js, pose "saluto"). Writes the SVGs next to this file; icon.py
// turns them into the PNGs of assets/images. Run: node design/icon/icon.mjs && python3 design/icon/icon.py
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// The model is written as an ES module in a .js file: loaded from a copy with the right name
const copy = path.join(here, 'modello.tmp.mjs');
fs.copyFileSync(path.join(here, '../../src/components/goricheco/modello.js'), copy);
const { panda, FERMO } = await import('./modello.tmp.mjs');
fs.unlinkSync(copy);

const drawing = panda('saluto', FERMO.saluto, { tema: 'chiaro', id: 'icon' });

/** The group of the head: from its opening tag to the one that closes it. */
function headOf(svg) {
  const start = svg.indexOf('<g transform="translate(0 0) rotate(-5.814');
  const tag = /<(\/?)[a-zA-Z]+[^>]*?(\/?)>/g;
  tag.lastIndex = start;
  for (let depth = 0, match; (match = tag.exec(svg)); ) {
    if (match[1]) depth -= 1;
    else if (!match[2]) depth += 1;
    if (depth === 0) return svg.slice(start, tag.lastIndex);
  }
  throw new Error('head not found');
}

const YELLOW = '#F7C65B';
const head = headOf(drawing);
const chest =
  '<path d="M226 420C174 474 146 558 154 640C160 706 220 760 330 760C444 760 510 710 514 636C518 552 486 474 434 420Z" fill="#0A8A5F"/>' +
  '<path d="M230 430C222 492 252 552 324 568C398 552 436 492 428 430Z" fill="#F4FCF3"/>';

const svg = (view, content) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}">${content}</svg>`;
const files = {
  // Android shows the middle two thirds of the adaptive icon: the same picture with more air around
  'icon.svg': svg('20 -30 620 620', `<rect x="20" y="-30" width="620" height="620" fill="${YELLOW}"/>${chest}${head}`),
  'foreground.svg': svg('-135 -185 930 930', chest + head),
  'head.svg': svg('60 70 540 400', head),
};
for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(here, name), content);
