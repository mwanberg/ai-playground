/* The film of the surprise, with a score and a list of moments that follow it. All of their times are in data.js. */
{
  const { byId, chart } = window.makingOf;
  const { brightness, notes, show } = window.MAKING_OF_DATA;

  const film = byId('film');
  const note = byId('film-note');
  const list = byId('moments');
  let requestedTime = null; // A moment chosen before the film has loaded

  list.innerHTML = show.moments
    .map(({ at, text }) => `<button data-time="${at}"><span class="time">${at}</span><span>${text}</span></button>`)
    .join('');
  const buttons = [...list.children];

  function playFrom(time) {
    if (film.error) return;
    if (film.readyState) film.currentTime = time;
    else {
      requestedTime = time;
      note.textContent = 'Loading the film…';
    }
    film.play().catch(() => {}); // A film that can't load is reported by the error event
  }

  let movePlayhead = () => {};
  function followFilm() {
    movePlayhead();
    // A seek can land a hair before the time it was given
    const reached = show.moments.filter(({ at }) => film.currentTime > 0 && film.currentTime >= at - 0.05).length;
    buttons.forEach((button, i) => {
      if (i === reached - 1) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }

  let frame = 0;
  function followWhilePlaying() {
    followFilm();
    frame = requestAnimationFrame(followWhilePlaying);
  }

  film.addEventListener('loadedmetadata', () => {
    note.textContent = '37 seconds, with sound';
    if (requestedTime !== null) film.currentTime = requestedTime;
    requestedTime = null;
  });
  film.addEventListener('error', () => {
    note.textContent = 'The film couldn’t be loaded.';
    for (const button of buttons) button.disabled = true;
  });
  film.addEventListener('play', () => {
    cancelAnimationFrame(frame);
    followWhilePlaying();
  });
  film.addEventListener('pause', () => {
    cancelAnimationFrame(frame);
    followFilm();
  });
  film.addEventListener('seeked', followFilm);
  for (const button of buttons) button.addEventListener('click', () => playFrom(+button.dataset.time));

  /* ---------------------------------------------------------------- the score */
  const SCORE_LENGTH = 37.5; // Seconds: a little past the end of the film
  chart('score', (svg, width) => {
    const x = (time) => 2 + (time / SCORE_LENGTH) * (width - 4);
    const label = (y, text) => `<text class="chart-label" x="2" y="${y}">${text}</text>`;

    const lightY = (level) => 86 - (level / 1.35) * 60;
    const lightCurve = brightness.map(([time, level]) => `${x(time).toFixed(1)},${lightY(level).toFixed(1)}`);
    const lights = `<polygon fill="#a4602a" points="${x(0)},86 ${lightCurve.join(' ')} ${x(brightness.at(-1)[0])},86"/>`;

    // Pitches are MIDI note numbers, from 60 at the bottom to 100 at the top
    const pitchY = (pitch) => 220 - ((pitch - 60) / 40) * 96;
    const dots = notes.map(
      ([time, pitch, loudness]) =>
        `<circle cx="${x(time).toFixed(1)}" cy="${pitchY(pitch).toFixed(1)}" r="${(2 + loudness * 4).toFixed(1)}" fill="#ffcf85"/>`,
    );
    const starRings = show.star.pitches.map(
      (pitch, i) =>
        `<circle cx="${x(show.star.at + i * show.star.gap)}" cy="${pitchY(pitch)}" r="3" fill="none" stroke="#ffcf85" stroke-width="1.6"/>`,
    );

    const rows = show.sounds.map(({ name, color, spans = [], strikes = [] }, i) => {
      const top = 248 + i * 44;
      const bars = spans.map(
        ([from, to]) =>
          `<rect x="${x(from)}" y="${top + 6}" width="${x(to) - x(from)}" height="22" rx="4" fill="${color}"/>`,
      );
      const marks = strikes.map((time) => `<circle cx="${x(time)}" cy="${top + 17}" r="6" fill="${color}"/>`);
      return label(top, name) + bars.join('') + marks.join('');
    });

    const seconds = [0, 10, 20, 30].map(
      (time) => `<text x="${x(time)}" y="428" text-anchor="${time ? 'middle' : 'start'}">${time} s</text>`,
    );

    svg.innerHTML = `${label(14, 'Tree lights')}${lights}
      ${label(108, 'Notes, higher is up. Rings are the star')}
      <rect x="0" y="116" width="${width}" height="112" rx="6" fill="#1a1512"/>
      ${dots.join('')}${starRings.join('')}${rows.join('')}${seconds.join('')}
      <line class="score-playhead" y1="18" y2="410" stroke="#fff" stroke-width="2"/>`;

    const playhead = svg.querySelector('.score-playhead');
    movePlayhead = () => {
      const position = x(film.currentTime);
      playhead.setAttribute('x1', position);
      playhead.setAttribute('x2', position);
      playhead.style.opacity = film.currentTime ? 1 : 0;
    };
    movePlayhead();
  });

  byId('score').addEventListener('click', (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const time = ((event.clientX - box.left) / box.width) * SCORE_LENGTH;
    playFrom(Math.max(0, Math.min(37, time))); // Stops short of the film's end, where it would finish at once
  });
}
