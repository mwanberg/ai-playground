/* The camera demo: where a camera with a given horizon would put the presents in the photo. The outlines of the real
   presents were solved ahead of time for each horizon, in data.js. The green present is worked out here. */
{
  const { byId, chart, whenNear } = window.makingOf;
  const { cameras, measuredCorners } = window.MAKING_OF_DATA;

  const picture = byId('camera');
  const slider = byId('horizon');
  const chosenCamera = () => cameras.find(({ horizon }) => horizon === +slider.value);

  whenNear(picture, () => picture.classList.add('near')); // The stylesheet loads the photo behind it with this class

  function outline(points, kind, closed = false) {
    const path = (closed ? [...points, points[0]] : points).map((point) => point.join()).join(' ');
    return `<polyline class="line-edge" points="${path}"/><polyline class="${kind}" points="${path}"/>`;
  }

  /* The green present as it would look through this camera: a box standing at one spot on the carpet, turned a little. Distances
     are in the units of BOX, with the carpet at height 0 */
  function greenPresent({ horizon, focalLength }) {
    const PHOTO_CENTER = 432;
    const SPOT = { x: 402, y: 1115 }; // Where the box stands, in photo pixels
    const YAW = 0.42;
    const BOX = { halfWidth: 0.64, halfDepth: 0.5, height: 0.86 };
    // One BOX unit is this share of the camera's height with the chosen horizon. For the others the unit changes, so the
    // box keeps about the same size in the photo
    const UNIT_IN_CAMERA_HEIGHTS = 0.242;
    const CHOSEN_HORIZON = 790;

    const belowHorizon = SPOT.y - horizon;
    const eyeHeight = belowHorizon / (UNIT_IN_CAMERA_HEIGHTS * (SPOT.y - CHOSEN_HORIZON));
    const distance = (focalLength / belowHorizon) * eyeHeight;
    const eyeX = (-(SPOT.x - PHOTO_CENTER) / focalLength) * distance;
    const cos = Math.cos(YAW);
    const sin = Math.sin(YAW);
    const project = (x, y, z) => {
      const depth = distance - (x * sin + z * cos);
      return [
        (PHOTO_CENTER + (focalLength * (x * cos - z * sin - eyeX)) / depth).toFixed(1),
        (horizon - (focalLength * (y - eyeHeight)) / depth).toFixed(1),
      ];
    };

    const { halfWidth, halfDepth, height } = BOX;
    const corners = [
      [-halfWidth, -halfDepth],
      [halfWidth, -halfDepth],
      [halfWidth, halfDepth],
      [-halfWidth, halfDepth],
    ];
    const bottom = corners.map(([x, z]) => project(x, 0, z));
    const top = corners.map(([x, z]) => project(x, height, z));
    // The back left corner is hidden behind the box, so only the edges from the other three are drawn
    return (
      outline(top, 'green-present', true) +
      outline([bottom[3], bottom[2], bottom[1]], 'green-present') +
      [1, 2, 3].map((i) => outline([bottom[i], top[i]], 'green-present')).join('')
    );
  }

  function realPresents({ rightPresent, middlePresent, leftPresent }) {
    const [bottomLeft, bottomFront, bottomRight, topLeft, topFront, topRight] = rightPresent;
    return (
      [
        [bottomLeft, bottomFront, bottomRight],
        [topLeft, topFront, topRight],
        [bottomLeft, topLeft],
        [bottomFront, topFront],
        [bottomRight, topRight],
      ]
        .map((edge) => outline(edge, 'real-present'))
        .join('') +
      outline(middlePresent, 'real-present', true) +
      outline(leftPresent, 'real-present')
    );
  }

  let moveMarker = () => {};
  function showCamera() {
    const camera = chosenCamera();
    const { horizon, miss, viewWidth } = camera;
    picture.innerHTML =
      realPresents(camera) +
      greenPresent(camera) +
      measuredCorners
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#fff" stroke="#1a130d" stroke-width="1"/>`)
        .join('');
    byId('horizon-value').textContent = horizon;
    byId('camera-miss').textContent = `${miss.toFixed(1)} px`;
    byId('camera-width').textContent = `${viewWidth}°`;
    slider.setAttribute(
      'aria-valuetext',
      `${horizon} pixels: ${miss.toFixed(1)} pixels from the measured corners, ${viewWidth} degrees wide`,
    );
    moveMarker();
  }

  chart('miss-chart', (svg, width, height) => {
    const first = cameras[0].horizon;
    const range = cameras.at(-1).horizon - first;
    const x = (horizon) => 26 + ((horizon - first) / range) * (width - 40);
    const y = (miss) => height - 30 - (miss / 2.1) * (height - 44);
    const grid = [0, 1, 2]
      .map(
        (miss) => `<line x1="26" x2="${width}" y1="${y(miss)}" y2="${y(miss)}" stroke="#3d342b"/>
          <text x="16" y="${y(miss) + 5}" text-anchor="end">${miss}</text>`,
      )
      .join('');
    const labels = [600, 700, 800]
      .map((horizon) => `<text x="${x(horizon)}" y="${height - 8}" text-anchor="middle">${horizon}</text>`)
      .join('');
    const line = cameras.map(({ horizon, miss }) => `${x(horizon)},${y(miss)}`).join(' ');
    const base = `${grid}${labels}<polyline fill="none" stroke="#6db4ff" stroke-width="2.5" points="${line}"/>`;
    moveMarker = () => {
      const { horizon, miss } = chosenCamera();
      svg.innerHTML = `${base}<circle cx="${x(horizon)}" cy="${y(miss)}" r="8" fill="#d8323a" stroke="#0d0b0a" stroke-width="2"/>`;
    };
    moveMarker();
  });

  slider.addEventListener('input', showCamera);
  showCamera();
}
