/* The sound clips and their pitch pictures, and the charts of a bauble and the church bell. */
{
  const { byId, all, chart } = window.makingOf;
  const { baubleSamples, baubleWave, bellOvertones } = window.MAKING_OF_DATA;

  /* ---------------------------------------------------------------- clips */
  const player = new Audio();
  const buttons = all('.play-clip');
  const status = byId('clip-status');
  let playing = null;
  let frame = 0;

  // A clip can have more than one button and picture on the page, and all of them follow it
  const buttonsFor = (clip) => buttons.filter((button) => button.dataset.clip === clip);
  const playheadsFor = (clip) => all(`.pitch-picture[data-clip="${clip}"] .playhead`);

  function stopClip() {
    player.pause();
    cancelAnimationFrame(frame);
    for (const playhead of playheadsFor(playing)) playhead.style.opacity = 0;
    for (const button of buttons) button.setAttribute('aria-pressed', 'false');
    playing = null;
  }

  function movePlayheads() {
    const progress = player.duration ? player.currentTime / player.duration : 0;
    for (const playhead of playheadsFor(playing)) {
      playhead.style.opacity = 0.9;
      playhead.style.left = `${progress * 100}%`;
    }
    frame = requestAnimationFrame(movePlayheads);
  }

  function playClip(clip) {
    stopClip();
    byId('film').pause();
    playing = clip;
    status.textContent = '';
    player.src = `sound/${clip}.mp3`;
    // A clip that can't load is reported by the error event. Anything else here is a browser that refused to play
    player.play().catch(() => {
      if (playing === clip && !player.error) stopClip();
    });
    for (const button of buttonsFor(clip)) button.setAttribute('aria-pressed', 'true');
    movePlayheads();
  }

  for (const button of buttons)
    button.addEventListener('click', () => {
      const { clip } = button.dataset;
      if (playing === clip) stopClip();
      else playClip(clip);
    });
  player.addEventListener('ended', stopClip);
  player.addEventListener('error', () => {
    if (!playing) return;
    const message = 'This clip couldn’t be loaded.';
    for (const button of buttonsFor(playing)) {
      if (button.querySelector('.clip-error')) continue;
      button.insertAdjacentHTML('beforeend', `<span class="small clip-error">${message}</span>`);
    }
    status.textContent = message;
    stopClip();
  });
  byId('film').addEventListener('play', stopClip);

  /* ---------------------------------------------------------------- one bauble, as numbers and as a waveform */
  byId('bauble-numbers').textContent = baubleSamples
    .map((sample) => (sample < 0 ? '−' : '') + Math.abs(sample).toFixed(3))
    .join(' ');

  chart('bauble-wave', (svg, width, height) => {
    const points = baubleWave.map((level, i) => {
      const x = (i / (baubleWave.length - 1)) * width;
      const y = height / 2 - level * height * 0.47;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    svg.innerHTML = `<polyline fill="none" stroke="#ffcf85" stroke-width="1.6" points="${points.join(' ')}"/>`;
  });

  /* ---------------------------------------------------------------- the church bell's overtones, on the notes of D major */
  const OCTAVE = [
    ['B', 246.94],
    ['C#', 277.18],
    ['D', 293.66],
    ['E', 329.63],
    ['F#', 369.99],
    ['G', 392],
    ['A', 440],
  ];
  const NOTES = [...OCTAVE, ...OCTAVE.map(([name, pitch]) => [name, pitch * 2]), ['B', 987.77]];
  // Within about a quarter of a semitone
  const sameNote = (a, b) => Math.abs(Math.log2(a / b)) < 0.02;

  chart('bell-chart', (svg, width, height) => {
    const LOWEST = 225;
    const HIGHEST = 1080;
    const x = (pitch) => 14 + (Math.log(pitch / LOWEST) / Math.log(HIGHEST / LOWEST)) * (width - 34);
    const rowHeight = (height - 20) / 2;

    // On a narrow chart the names would run together, so the sharps and G are only named where the bell has a bar
    const isNamed = (name, pitch, overtones) =>
      width > 480 || !/[#G]/.test(name) || (name !== 'C#' && overtones.some(([overtone]) => sameNote(pitch, overtone)));

    const drawRow = (title, overtones, top) => {
      const bottom = top + rowHeight - 58;
      const notes = NOTES.map(([name, pitch]) => {
        const line = `<line x1="${x(pitch)}" x2="${x(pitch)}" y1="${top}" y2="${bottom}" stroke="#40513f"/>`;
        if (!isNamed(name, pitch, overtones)) return line;
        return `${line}<text x="${x(pitch)}" y="${bottom + 18}" text-anchor="middle">${name}</text>`;
      });
      const bars = overtones.map(([pitch, loudness]) => {
        const color = NOTES.some(([, note]) => sameNote(pitch, note)) ? '#d9cbb8' : '#ff7a5c';
        const y = bottom - loudness * (bottom - top);
        return `<line x1="${x(pitch)}" x2="${x(pitch)}" y1="${bottom}" y2="${y}" stroke="${color}" stroke-width="4"/>
          <circle cx="${x(pitch)}" cy="${y}" r="6" fill="${color}"/>`;
      });
      return `<text class="chart-label" x="0" y="${top - 12}">${title}</text>${notes.join('')}${bars.join('')}`;
    };

    svg.innerHTML =
      drawRow('Before tuning: D sharp and a sharp B in red', bellOvertones.before, 30) +
      drawRow('After tuning', bellOvertones.after, 36 + rowHeight);
  });
}
