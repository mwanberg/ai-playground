/* The light demo: a cut-down copy of the tree page's drawing code, with a switch for each step that can be left out.
   Positions are in photo pixels. */
{
  const { byId, all, whenNear } = window.makingOf;
  const PHOTO_WIDTH = 864;
  const PHOTO_HEIGHT = 1152;

  const canvas = byId('light-canvas');
  const controls = byId('light-controls');
  const heightSlider = byId('light-height');
  const brightnessSlider = byId('light-brightness');
  const viewButtons = all('#light-views button');
  const stepSwitches = all('.step input');
  const note = byId('light-note');
  const colorKey = byId('light-key');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------------------------------------------------------------- shaders */
  const SCENE_VERTEX = `#version 300 es
in vec2 corner;
out vec2 uv;
void main() {
  uv = vec2(corner.x, 1. - corner.y);
  gl_Position = vec4(corner * 2. - 1., 0, 1);
}`;

  /* The maps texture has a mask of the bulbs in its red channel. Each light field has the light now in red, and the light
     with every bulb on in green. */
  const SCENE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D photo, withoutBulbs, moonlit, maps, wideField, smallField;
uniform float averageLight, starLight, moonlight, view, brightestLight;
uniform bool separateBulbs, orangeAsItDims, fixFarSpots, realLightLevels;
uniform vec3 pointer; // x, y, strength

vec3 toLight(vec3 c) {
  return realLightLevels ? c * c * (c * .305306 + .682171) + c * .012523 : c;
}
vec3 warm(float share) {
  return orangeAsItDims ? mix(vec3(1., .44, .13), vec3(1.), smoothstep(0., .92, share)) : vec3(1.);
}
vec3 amber(float amount) {
  float t = clamp(amount, 0., 1.) * 3.;
  vec3 none = vec3(.05, .043, .04), low = vec3(.48, .2, .08), high = vec3(.94, .56, .2), most = vec3(1., .89, .74);
  return t < 1. ? mix(none, low, t) : t < 2. ? mix(low, high, t - 1.) : mix(high, most, t - 2.);
}

void main() {
  vec2 position = uv * vec2(864., 1152.);
  vec3 lit = toLight(texture(photo, uv).rgb);
  vec3 bulbless = toLight(texture(withoutBulbs, uv).rgb);
  vec3 night = toLight(texture(moonlit, uv).rgb);
  float bulbMask = texture(maps, uv).r;
  vec4 wide = texture(wideField, uv), small = texture(smallField, uv);

  float constant = fixFarSpots ? .22 : 0.;
  float branchShare = min((wide.r + constant * averageLight) / max(wide.g + constant, 1e-5), 3.);
  float bulbShare = small.r / max(small.g, .05);

  // The star isn't in the list of bulbs, so the area around it follows its own light
  float fromStar = length((position - vec2(415., 98.)) * vec2(1., 1.05));
  float starArea = (1. - smoothstep(56., 185., fromStar)) * (1. - smoothstep(140., 190., position.y));
  branchShare = mix(branchShare, starLight, starArea);

  if (view > 1.5) { color = vec4(amber(branchShare / 1.35), 1.); return; }
  if (view > .5) { color = vec4(amber(wide.r / brightestLight), 1.); return; }

  float belowStar = step(150., position.y);
  float bulb = bulbMask * (1. - step(position.y, 150.)) * (separateBulbs ? 1. : 0.);
  vec3 scene = mix(lit, bulbless, bulb * .9) * branchShare * warm(branchShare);
  scene += lit * bulb * bulbShare * warm(bulbShare) * 1.05;
  scene += vec3(1., .66, .32) * small.r * (realLightLevels ? .030 : .045) * belowStar;

  float fromPointer = length(position - pointer.xy);
  float pointerGlow = exp(-fromPointer * fromPointer / (2. * 78. * 78.)) * pointer.z;
  scene += night * (realLightLevels ? moonlight : pow(moonlight, .4545) * .8);
  scene += night * vec3(1.5, .86, .40) * pointerGlow * .4;

  // Rolls off the brightest parts instead of cutting them at white
  scene = mix(scene, .78 + .22 * tanh((scene - .78) / .22), step(.78, scene));
  if (realLightLevels) scene = pow(max(scene, 0.), vec3(1. / 2.2));
  color = vec4(scene, 1.);
}`;

  /* One soft glow for each bulb. Drawn upside down, so the scene shader reads it the right way up */
  const GLOW_VERTEX = `#version 300 es
in vec2 corner;
in vec4 bulb; // x, y, brightness, weight
uniform float radius;
out vec2 fromCenter;
out float now, whenOn;
void main() {
  fromCenter = corner * 2. - 1.;
  now = bulb.z * bulb.w;
  whenOn = bulb.w;
  vec2 position = bulb.xy + fromCenter * radius;
  gl_Position = vec4(position.x / 432. - 1., position.y / 576. - 1., 0, 1);
}`;
  const GLOW_FRAGMENT = `#version 300 es
precision highp float;
in vec2 fromCenter;
in float now, whenOn;
out vec4 color;
void main() {
  float glow = exp(-dot(fromCenter, fromCenter) * 4.5) - .0111; // exp(-4.5) is .0111, so this is 0 at the edge
  if (glow <= 0.) discard;
  color = vec4(now * glow, whenOn * glow, 0, 1);
}`;

  /* ---------------------------------------------------------------- state */
  const state = {
    height: 0.46, // How far up the tree the lights are on, 0 to 1
    brightness: 1,
    bulbsOut: 0, // How far half of the bulbs have gone out, 0 to 1
    view: 0,
    steps: stepSwitches.map(() => true),
    pointer: { x: 0, y: 0, strength: 0, goal: 0 },
  };
  let bulbs = [];
  let gl = null;
  let programs = {};
  let fields = {};
  let glowArray = null;
  let glowBuffer = null;
  let glowData = null;

  const clamp = (value) => Math.max(0, Math.min(1, value));
  const smoothstep = (from, to, value) => {
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  };

  /* ---------------------------------------------------------------- drawing */
  function compile(vertexSource, fragmentSource) {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertexSource],
      [gl.FRAGMENT_SHADER, fragmentSource],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'corner');
    gl.bindAttribLocation(program, 1, 'bulb');
    gl.linkProgram(program);
    return { program, uniform: (name) => gl.getUniformLocation(program, name) };
  }

  function smoothTexture() {
    for (const [setting, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, setting, value);
  }

  /* `images` are pairs of a scene shader texture's name and its picture. The scene program has to be in use */
  function addTextures(images) {
    images.forEach(([name, image], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      smoothTexture();
      gl.uniform1i(programs.scene.uniform(name), unit);
    });
  }

  function addLightField(name, unit, width, height) {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    smoothTexture();
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.uniform1i(programs.scene.uniform(name), unit);
    return { framebuffer, width, height };
  }

  /* Throws when the browser can't run the demo */
  function setUpDrawing(images) {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) throw new Error('no WebGL 2');
    // The light fields hold sums far above 1, which ordinary 8-bit textures would cut off
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
      throw new Error('no floating-point textures to draw into');

    programs = { scene: compile(SCENE_VERTEX, SCENE_FRAGMENT), glow: compile(GLOW_VERTEX, GLOW_FRAGMENT) };
    gl.useProgram(programs.scene.program);
    addTextures(images);
    fields = {
      wide: addLightField('wideField', images.length, 108, 144),
      small: addLightField('smallField', images.length + 1, 432, 576),
    };

    const square = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, square);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    glowArray = gl.createVertexArray();
    gl.bindVertexArray(glowArray);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    glowData = new Float32Array(bulbs.length * 4);
    glowBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, glowBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, glowData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
  }

  function brightnessOf(bulb) {
    const { pointer } = state;
    let brightness = smoothstep(0, 0.09, state.height * 1.16 - bulb.turnsOnAt);
    if (pointer.strength > 0.01) {
      const distanceSquared = (bulb.x - pointer.x) ** 2 + (bulb.y - pointer.y) ** 2;
      brightness += Math.exp(-distanceSquared / 5200) * 0.95 * pointer.strength;
    }
    return brightness * state.brightness * (bulb.canGoOut ? 1 - state.bulbsOut : 1);
  }

  function drawLightField({ framebuffer, width, height }, radius, weightOf) {
    bulbs.forEach((bulb, i) => glowData.set([bulb.x, bulb.y, bulb.brightness, weightOf(bulb)], i * 4));
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, glowData);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(programs.glow.uniform('radius'), radius);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, bulbs.length);
  }

  function draw() {
    for (const bulb of bulbs) bulb.brightness = brightnessOf(bulb);
    const total = bulbs.reduce((sum, bulb) => sum + bulb.brightness, 0);

    gl.useProgram(programs.glow.program);
    gl.bindVertexArray(glowArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, glowBuffer);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 1);
    drawLightField(fields.wide, 96, (bulb) => 0.35 + 0.5 * bulb.size);
    drawLightField(fields.small, 15, () => 1);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindVertexArray(null);
    gl.useProgram(programs.scene.program);
    const { uniform } = programs.scene;
    gl.uniform1f(uniform('averageLight'), total / bulbs.length);
    gl.uniform1f(uniform('starLight'), smoothstep(0.95, 1, state.height) * 1.05 * state.brightness);
    gl.uniform1f(uniform('moonlight'), 0.15 * (1 - 0.66 * state.height));
    gl.uniform1f(uniform('view'), state.view);
    gl.uniform1f(uniform('brightestLight'), 7.5);
    stepSwitches.forEach((input, i) => gl.uniform1i(uniform(input.dataset.step), state.steps[i]));
    gl.uniform3f(uniform('pointer'), state.pointer.x, state.pointer.y, state.pointer.strength);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* ---------------------------------------------------------------- frames */
  // Drawn only when something changes, so the demo uses no power while nobody touches it
  let frame = 0;
  function requestDraw() {
    byId('light-height-value').textContent = `${Math.round(state.height * 100)}%`;
    byId('light-brightness-value').textContent = `${Math.round(state.brightness * 100)}%`;
    if (gl && !frame) frame = requestAnimationFrame(drawFrame);
  }
  function drawFrame() {
    frame = 0;
    if (!gl) return;
    const { pointer } = state;
    const left = pointer.goal - pointer.strength;
    pointer.strength = Math.abs(left) < 0.01 ? pointer.goal : pointer.strength + left * 0.16;
    draw();
    if (pointer.strength !== pointer.goal) requestDraw();
  }

  /* ---------------------------------------------------------------- loading and failure */
  function showStill(reason) {
    canvas.hidden = true;
    controls.disabled = true;
    colorKey.hidden = true;
    byId('light-still').hidden = false;
    note.textContent = reason;
  }
  function hideStill() {
    canvas.hidden = false;
    controls.disabled = false;
    byId('light-still').hidden = true;
  }

  const loadScript = (src) =>
    new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = resolve;
      script.onerror = () => reject(new Error(`${src} didn't load`));
      script.src = src;
      document.body.append(script);
    });

  async function loadImages(pictures) {
    return Promise.all(
      Object.entries(pictures).map(async ([name, src]) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return [name, image];
      }),
    );
  }

  async function start() {
    let images;
    try {
      await loadScript('light-demo-data.js');
      const { pictures, bulbs: found } = window.LIGHT_DEMO_DATA;
      bulbs = found.map(([x, y, size, kind]) => {
        const inPresent = kind === 2;
        // Bulbs in the presents come on first, and the rest from the bottom of the tree up
        const turnsOnAt = (inPresent ? Math.random() * 0.1 : (1085 - y) / 940) + Math.random() * 0.07;
        return { x, y, size, turnsOnAt, canGoOut: Math.random() < 0.5, brightness: 0 };
      });
      images = await loadImages(pictures);
    } catch (error) {
      console.warn('The light demo did not load:', error.message);
      showStill('This demo couldn’t be loaded, so here is a still picture.');
      return;
    }
    try {
      setUpDrawing(images);
    } catch (error) {
      gl = null;
      console.warn('The light demo cannot run here:', error.message);
      showStill('This browser can’t run the demo, which needs WebGL 2, so here is a still picture.');
      return;
    }
    showView(state.view);
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault(); // Without this, the browser never restores the drawing
      gl = null;
      showStill('The browser stopped this drawing. It should come back by itself.');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      hideStill();
      setUpDrawing(images);
      showView(state.view);
    });
  }

  /* ---------------------------------------------------------------- controls */
  let animation = 0;
  function setLights({ height = state.height, brightness = state.brightness, bulbsOut = state.bulbsOut }) {
    Object.assign(state, { height, brightness, bulbsOut });
    heightSlider.value = height * 100;
    brightnessSlider.value = brightness * 100;
    requestDraw();
  }

  /* Calls `update` with a progress from 0 to 1. With reduced motion, only with 1 */
  function animate(milliseconds, update) {
    cancelAnimationFrame(animation);
    if (reducedMotion.matches) {
      update(1);
      return;
    }
    const began = performance.now();
    const advance = (time) => {
      const progress = clamp((time - began) / milliseconds);
      update(progress);
      if (progress < 1) animation = requestAnimationFrame(advance);
    };
    animation = requestAnimationFrame(advance);
  }

  function glideTo(goal) {
    const from = { height: state.height, brightness: state.brightness, bulbsOut: state.bulbsOut };
    animate(700, (progress) => {
      const eased = smoothstep(0, 1, progress);
      const between = (name) => from[name] + (goal[name] - from[name]) * eased;
      setLights({ height: between('height'), brightness: between('brightness'), bulbsOut: between('bulbsOut') });
    });
  }

  heightSlider.addEventListener('input', () => {
    cancelAnimationFrame(animation);
    setLights({ height: heightSlider.value / 100, bulbsOut: 0 });
  });
  brightnessSlider.addEventListener('input', () => {
    cancelAnimationFrame(animation);
    setLights({ brightness: brightnessSlider.value / 100 });
  });
  byId('light-tree').addEventListener('click', () => {
    setLights({ brightness: 1, bulbsOut: 0 });
    animate(4200, (progress) => setLights({ height: progress }));
  });

  const VIEWS = [
    { note: 'The picture, as the page draws it.' },
    { note: 'How much light reaches each spot now.', least: 'none', most: 'most' },
    {
      note: 'Light now, as a share of the light in the photo. One even color means every spot has the same share.',
      least: 'none',
      most: '135%',
    },
  ];
  function showView(view) {
    state.view = view;
    viewButtons.forEach((button, i) => button.setAttribute('aria-pressed', i === view));
    const { note: text, least = '', most = '' } = VIEWS[view];
    note.textContent = text;
    colorKey.hidden = !most;
    byId('color-key-least').textContent = least;
    byId('color-key-most').textContent = most;
    requestDraw();
  }
  viewButtons.forEach((button, view) => button.addEventListener('click', () => showView(view)));

  // For each step, lighting in which leaving it out is easy to see, in the order of the switches
  const REVEALING_LIGHTS = [
    { height: 1, brightness: 1, bulbsOut: 1 },
    { height: 1, brightness: 0.3, bulbsOut: 0 },
    { height: 0.46, brightness: 1, bulbsOut: 0 },
    { height: 1, brightness: 0.3, bulbsOut: 0 },
  ];
  let lightsBefore = null; // Restored once every step is back on
  stepSwitches.forEach((input, i) =>
    input.addEventListener('change', () => {
      if (state.view) showView(0); // The steps change little or nothing in the light views
      lightsBefore ??= { height: state.height, brightness: state.brightness, bulbsOut: state.bulbsOut };
      state.steps[i] = input.checked;
      if (!input.checked) glideTo(REVEALING_LIGHTS[i]);
      else if (state.steps.every(Boolean)) {
        glideTo(lightsBefore);
        lightsBefore = null;
      } else requestDraw();
    }),
  );

  function lightUnderPointer(event) {
    const box = canvas.getBoundingClientRect();
    state.pointer.x = ((event.clientX - box.left) / box.width) * PHOTO_WIDTH;
    state.pointer.y = ((event.clientY - box.top) / box.height) * PHOTO_HEIGHT;
    state.pointer.goal = 1;
    requestDraw();
  }
  function releasePointer() {
    state.pointer.goal = 0;
    requestDraw();
  }
  for (const event of ['pointerdown', 'pointermove']) canvas.addEventListener(event, lightUnderPointer);
  for (const event of ['pointerleave', 'pointercancel']) canvas.addEventListener(event, releasePointer);
  // After a click the mouse is still over the picture. After a tap the finger is gone
  canvas.addEventListener('pointerup', (event) => event.pointerType !== 'mouse' && releasePointer());

  requestDraw();
  whenNear(canvas, start);
}
