/* The header: the picture in four stages, and the string of lights that hangs over the stage buttons. */
{
  const { byId, all, chart } = window.makingOf;

  /* ---------------------------------------------------------------- stages */
  const CAPTIONS = [
    '“Christmas Tree” by William Warby, from Unsplash, taken in a bright room.',
    'Google Gemini made the room dark, at Marlene’s request.',
    'Gemini then added the star. This is the picture Marlene gave Claude.',
    'The finished page. Each light has its own brightness, so the tree can start dark, light up from the bottom, and cast its glow into the room.',
  ];
  const hero = document.querySelector('.hero');
  const layers = all('.stage-picture');
  const pictures = layers.map((layer) => layer.querySelector('img'));
  const buttons = all('.stage-buttons button');
  let chosenStage = 0;

  // Waits until someone reaches for the buttons, so a visitor who never does isn't sent three pictures they can't see
  function loadPictures() {
    for (const picture of pictures) {
      if (!picture.dataset.src) continue;
      picture.src = picture.dataset.src;
      delete picture.dataset.src;
    }
  }

  const lightBulbs = (stage) => all('.bulb').forEach((bulb, i) => bulb.classList.toggle('lit', i <= stage));

  async function showStage(stage) {
    loadPictures();
    chosenStage = stage;
    await pictures[stage].decode().catch(() => {}); // A picture that fails still shows its text alternative
    if (chosenStage !== stage) return; // Another button was pressed while this picture loaded
    hero.dataset.stage = stage;
    layers.forEach((layer, i) => layer.classList.toggle('shown', i <= stage)); // Each picture fades in over the earlier ones
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === stage));
    lightBulbs(stage);
    byId('stage-caption').textContent = CAPTIONS[stage];
  }

  for (const event of ['pointerenter', 'focusin'])
    document.querySelector('.stage-buttons').addEventListener(event, loadPictures, { once: true });
  buttons.forEach((button, stage) => button.addEventListener('click', () => showStage(stage)));

  // The picture is drawn behind the whole header, at the height where the layout has left room for it
  const pictureSpace = hero.querySelector('.picture-space');
  new ResizeObserver(() => hero.style.setProperty('--picture-top', `${pictureSpace.offsetTop}px`)).observe(hero);

  /* ---------------------------------------------------------------- string of lights */
  const GRADIENTS = `<defs>
    <linearGradient id="socket-green">
      <stop offset="0" stop-color="#07170e"/><stop offset=".24" stop-color="#3f7d59"/>
      <stop offset=".42" stop-color="#1c4530"/><stop offset=".8" stop-color="#0d2518"/>
      <stop offset="1" stop-color="#25543a"/>
    </linearGradient>
    <linearGradient id="clear-glass">
      <stop offset="0" stop-color="#8d7a5c" stop-opacity=".95"/><stop offset=".22" stop-color="#d9ccb0" stop-opacity=".55"/>
      <stop offset=".55" stop-color="#b8a788" stop-opacity=".42"/><stop offset="1" stop-color="#5e4e38" stop-opacity=".95"/>
    </linearGradient>
    <radialGradient id="hot-glass" cx=".5" cy=".5" r=".62">
      <stop offset="0" stop-color="#fffdf2"/><stop offset=".34" stop-color="#fff0c0"/>
      <stop offset=".66" stop-color="#ffc964"/><stop offset="1" stop-color="#e8892a"/>
    </radialGradient>
    <radialGradient id="bulb-glow">
      <stop offset="0" stop-color="#ffd58a" stop-opacity=".85"/><stop offset=".2" stop-color="#ffbf62" stop-opacity=".46"/>
      <stop offset=".5" stop-color="#ff9f3c" stop-opacity=".15"/><stop offset="1" stop-color="#ff8c28" stop-opacity="0"/>
    </radialGradient>
    <filter id="shadow-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.6"/></filter>
  </defs>`;
  const GLASS =
    'M-4.8 14C-5.2 19-10.2 22.5-10.2 31C-10.2 39.5-4.6 46.5 0 50.5C4.6 46.5 10.2 39.5 10.2 31C10.2 22.5 5.2 19 4.8 14Z';
  const FILAMENT = 'M-2.8 27C-4.4 33-1.6 35 0 30.5C1.6 35 4.4 33 2.8 27';
  const BULB_OUTLINE = 'M-6-3H6V13Q10 22 10 31Q8 43 0 50Q-8 43-10 31Q-10 22-6 13Z';

  // Drawn around the point where the bulb hangs from the wire, at 0, 0
  const bulbShape = ({ x, y, tilt }) => `<g class="bulb" transform="translate(${x} ${y})">
    <circle class="bulb-light bulb-halo" cx="0" cy="30" r="62" fill="url(#bulb-glow)"/>
    <g transform="rotate(${tilt})">
      <path d="${GLASS}" fill="url(#clear-glass)" stroke="#4b3d2a" stroke-opacity=".55" stroke-width=".8"/>
      <path d="M-2.2 14L-2.8 27M2.2 14L2.8 27" stroke="#4d4436" stroke-width=".7" opacity=".8"/>
      <path d="${FILAMENT}" fill="none" stroke="#5d5140" stroke-width=".8"/>
      <g class="bulb-light">
        <path d="${GLASS}" fill="url(#hot-glass)"/>
        <path d="${FILAMENT}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".9"/>
      </g>
      <path d="M-6.9 25.5C-8.4 29.5-7.8 35-5.6 39.2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".72"/>
      <path d="M7.6 27C8.4 31 7.4 36.5 5 40.5" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".38"/>
      <ellipse cx="-3.3" cy="18.6" rx="1" ry="1.7" fill="#fff" opacity=".6"/>
      <path d="M-5.6-2.5Q0-4.6 5.6-2.5L6.3 12.6Q0 15.8-6.3 12.6Z" fill="url(#socket-green)"/>
      <path d="M-6.1 9.6Q0 12.6 6.1 9.6M-6 6.9Q0 9.8 6 6.9" fill="none" stroke="#04100a" stroke-opacity=".65" stroke-width=".8"/>
      <path d="M-6.3 12.6Q0 15.8 6.3 12.6" fill="none" stroke="#6da585" stroke-opacity=".7" stroke-width=".7"/>
    </g>
  </g>`;

  const pinShape = ({ x, y }) => `<circle cx="${x + 1.6}" cy="${y + 2.4}" r="3.6" fill="#000" opacity=".22"/>
    <circle cx="${x}" cy="${y}" r="3.3" fill="#b98a3a"/>
    <circle cx="${x - 0.9}" cy="${y - 1}" r="1.2" fill="#ffeeb5"/>`;

  const strandShape = (path, color, highlight) =>
    `<path d="${path}" fill="none" stroke="${color}" stroke-width="2.3" stroke-linecap="round"/>
    <path d="${path}" transform="translate(-.35 -.5)" fill="none" stroke="${highlight}" stroke-width=".6" opacity=".85"/>`;

  /* Points along a wire that sags between each hanger and the next */
  function sagBetween(hangers) {
    const points = [];
    for (let span = 0; span < hangers.length - 1; span++) {
      const from = hangers[span];
      const to = hangers[span + 1];
      const steps = Math.ceil((to.x - from.x) / 1.5);
      const isEnd = span === 0 || span === hangers.length - 2;
      const sag = isEnd ? 5 : 11 + ((span * 5) % 4);
      // Each span after the first starts one step in, since the span before it ended at that point
      for (let i = span ? 1 : 0; i <= steps; i++) {
        const along = i / steps;
        points.push({
          x: from.x + (to.x - from.x) * along,
          y: from.y + (to.y - from.y) * along + sag * 4 * along * (1 - along),
        });
      }
    }
    return points;
  }

  /* Two strands wound around a line of points. `aside` is how far a strand is from the line there, and `crossed` says
     which of the two is in front */
  function twistAround(points) {
    const TURN = 11;
    const WIDTH = 1.55;
    let distance = 0;
    return points.map(({ x, y }, i) => {
      const before = points[Math.max(0, i - 1)];
      const after = points[Math.min(points.length - 1, i + 1)];
      const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
      if (i) distance += Math.hypot(x - before.x, y - before.y);
      const angle = (distance / TURN) * Math.PI * 2;
      const offset = Math.sin(angle) * WIDTH;
      return {
        x,
        y,
        aside: { x: (-(after.y - before.y) / length) * offset, y: ((after.x - before.x) / length) * offset },
        crossed: Math.cos(angle) > 0,
      };
    });
  }

  const pathThrough = (points) =>
    points.map(({ x, y, move }) => `${move ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

  chart('string-lights', (svg, width) => {
    // Measured from the buttons, so every bulb hangs over its own label
    const left = svg.getBoundingClientRect().left;
    const centers = buttons.map((button) => {
      const box = button.getBoundingClientRect();
      return box.left + box.width / 2 - left;
    });
    const bulbs = [
      { y: 17, tilt: -4 },
      { y: 15, tilt: 3 },
      { y: 18, tilt: -2 },
      { y: 14, tilt: 5 },
    ].map((bulb, i) => ({ x: centers[i], ...bulb }));

    // On a wide screen the wire is pinned at both ends. On a narrow one it runs off the sides
    const pinned = width > 500;
    const start = { x: pinned ? Math.max(4, centers[0] - 62) : -6, y: 5 };
    const end = { x: pinned ? Math.min(width - 4, centers[3] + 62) : width + 6, y: 3 };
    const wire = twistAround(sagBetween([start, ...bulbs, end]));

    const strand = (side) =>
      pathThrough(wire.map(({ x, y, aside }, i) => ({ x: x + aside.x * side, y: y + aside.y * side, move: !i })));
    // The first strand again, only where it passes in front of the second
    const overlaps = pathThrough(
      wire
        .map(({ x, y, aside, crossed }, i) => ({
          x: x - aside.x,
          y: y - aside.y,
          crossed,
          move: !i || !wire[i - 1].crossed,
        }))
        .filter((point) => point.crossed),
    );

    svg.innerHTML = `${GRADIENTS}
      <g class="string-shadow" filter="url(#shadow-blur)" opacity=".34" transform="translate(5 8)">
        <path d="${strand(0)}" fill="none" stroke="#1b120b" stroke-width="3.4"/>
        ${bulbs.map(({ x, y, tilt }) => `<path transform="translate(${x} ${y}) rotate(${tilt})" d="${BULB_OUTLINE}" fill="#1b120b" opacity=".75"/>`).join('')}
      </g>
      ${strandShape(strand(-1), '#183a28', '#6d9f83')}
      ${strandShape(strand(1), '#1f4a33', '#85b79a')}
      ${strandShape(overlaps, '#183a28', '#6d9f83')}
      ${pinned ? pinShape(start) + pinShape(end) : ''}
      ${bulbs.map(bulbShape).join('')}`;
    lightBulbs(+hero.dataset.stage);
  });
}
