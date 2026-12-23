/* The photograph, relit. Each bulb found in the photo has its own brightness; a small "light field" of those
   brightnesses is divided by the field with everything lit, so at full glow the page shows the photo as taken,
   and anywhere the bulbs dim, the branches around them dim too. Units are photo pixels (864 x 1152). */
{
  const plates = window.PLATES,
    PHOTO_WIDTH = 864,
    PHOTO_HEIGHT = 1152,
    byId = (id) => document.getElementById(id),
    stage = byId('stage'),
    TAU = Math.PI * 2;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
    smoothstep = (a, b, x) => {
      x = clamp((x - a) / (b - a));
      return x * x * (3 - 2 * x);
    },
    random = (a, b) => a + Math.random() * (b - a),
    mix = (a, b, t) => a + (b - a) * t;
  const STAR = { x: 415, y: 98 },
    GIFT = { x: 402, y: 1092, box: [292, 985, 220, 220] }; // Drawn to match the photo's perspective, so it only fits at this spot
  const treeHalfWidth = (y) => {
    const Y = [30, 150, 300, 500, 700, 850, 960, 1090],
      V = [14, 60, 110, 165, 235, 280, 290, 250];
    if (y <= 30) return 14;
    for (let i = 1; i < 8; i++) if (y < Y[i]) return mix(V[i - 1], V[i], (y - Y[i - 1]) / (Y[i] - Y[i - 1]));
    return 250;
  };

  /* A bulb: position x, y; size s; kind k (0 on the tree, 1 small, 2 inside a present); depth d; L its brightness while
     fading `from` one level `to` another, starting at t0 after a delay dl, over dur, with an overshoot of bump; I the
     brightness drawn; w and p the rates and phases of its twinkle; fl a flash and sp a sparkle, both dying away. */
  const bulbs = plates.scene.bulbs.map(([x, y, s, k, d]) => ({
    x,
    y,
    s,
    k,
    d,
    L: 0,
    from: 0,
    to: 0,
    t0: 0,
    dl: 0,
    dur: 1,
    bump: 0,
    I: 0,
    w1: random(0.5, 1.5),
    p1: random(0, TAU),
    w2: random(0.1, 0.3),
    p2: random(0, TAU),
    hue: random(-0.06, 0.06),
  }));
  /* A bauble: position x, y; radius r; kind k (r red, d dark red, s silver, w white, f felt); depth d; fl a flash; sg how
     brightly it glows while a note rings; hover how far it has lit under the mouse, 0 to 1; w when it last rang */
  const baubles = plates.scene.orn.map(([x, y, r, k, d]) => ({ x, y, r, k, d, fl: 0, hover: 0, w: 0 }));

  /* ---------------------------------------------------------------- shaders */
  const SCENE_VERTEX = `#version 300 es
in vec2 q;void main(){gl_Position=vec4(q*2.-1.,0,1);}`;
  const SCENE_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D tPhoto,tNoB,tNight,tData,tRoom,tNRoom,tGift,tWide,tCore;
uniform vec2 uRes,uCam;uniform vec4 uView;uniform vec4 uSw[4];uniform vec4 uSing[6];uniform vec4 uGiftBox;uniform vec3 uPtr;
uniform float uT,uGlow,uAvg,uStar,uMoon,uGift,uExpo;
out vec4 o;
const vec2 PH=vec2(864.,1152.);
vec3 lin(vec3 c){return c*c*(c*.305306+.682171)+c*.012523;}
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 warm(float r){return mix(vec3(1.,.44,.13),vec3(1.),smoothstep(0.,.92,r));}
float ground(float y){return clamp((y-853.)/300.,0.,1.)*.85;}
float inside(vec2 p){vec2 e=min(p,PH-p);return smoothstep(2.,74.,min(e.x,e.y));}
float depthAt(vec2 p){return mix(ground(p.y),texture(tData,p/PH).g,inside(p));}
void main(){
  vec2 p=uView.xy+(vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)-.5*uRes)*uView.z;
  vec2 q=p-uCam*(depthAt(p)-.25); q=p-uCam*(depthAt(q)-.25);
  for(int i=0;i<4;i++){ vec4 s=uSw[i]; if(s.w==0.)continue; vec2 e=q-s.xy; float f=1.-smoothstep(1.02,1.6,length(e)/s.z); if(f<=0.)continue;
    vec2 pv=vec2(0.,-1.35*s.z); float a=-s.w*f,c=cos(a),n=sin(a); vec2 g=e-pv; q=s.xy+pv+mat2(c,n,-n,c)*g; }
  float w=inside(q); vec2 uv=clamp(q/PH,.002,.998),ruv=(q+vec2(864.,576.))/vec2(2592.,2304.);
  vec3 data=texture(tData,uv).rgb; float mask=data.b*smoothstep(0.,12.,min(q.x,PH.x-q.x))*step(0.,q.y)*step(q.y,PH.y);
  vec3 A=mix(lin(texture(tRoom,ruv).rgb),lin(texture(tPhoto,uv).rgb),max(w,mask));
  vec3 N=lin(texture(tNoB,uv).rgb);
  vec4 wd=texture(tWide,uv),cr=texture(tCore,uv);
  float eps=.22, R=(wd.r+eps*uAvg)/(wd.g+eps); R=mix(uAvg,R,smoothstep(1.,40.,min(min(q.x,PH.x-q.x),q.y)));
  float T=cr.r/max(cr.g,.05);
  float sd=length((q-vec2(415.,98.))*vec2(1.,1.05)); float sm=1.-smoothstep(56.,185.,sd); sm*=1.-smoothstep(140.,190.,q.y);
  R=mix(R,uStar,sm);
  float M=data.r*w*(1.-step(q.y,150.));
  vec3 body=mix(A,N,M*.9);
  vec3 lit=body*R*warm(R)+A*M*T*warm(T)*1.05;
  // the glow reaches further into the room than the camera caught
  float wall=1.-mask; float r2=dot((q-vec2(425.,640.))/vec2(620.,560.),(q-vec2(425.,640.))/vec2(620.,560.));
  lit+=vec3(.0150,.0082,.0046)*exp(-r2)*uAvg*wall*(q.y>853.?1.5:1.);
  lit+=vec3(.030,.017,.007)*exp(-sd*sd/(2.*150.*150.))*uStar*wall*.8;
  vec3 ni=mix(lin(texture(tNRoom,ruv).rgb),lin(texture(tNight,uv).rgb),max(w,mask));
  // The night layers have no shadow under the tree: a wide pool on the floor, and a tight one from the blurred outline
  // of the tree and presents, moved down. The lit photo has its own, so these fade as the bulbs come on
  vec2 pool=(q-vec2(437.,1025.))/vec2(440.,140.); float touching=textureLod(tData,clamp((q-vec2(0.,20.))/PH,.002,.998),5.).b;
  float shadow=1.-(1.-.75*exp(-dot(pool,pool)*1.4))*(1.-.8*smoothstep(.0,.85,touching));
  ni*=1.-shadow*wall*smoothstep(853.,900.,q.y)*(1.-smoothstep(.0,.6,uAvg));
  float pd=length(p-uPtr.xy); float pg=exp(-pd*pd/(2.*78.*78.))*uPtr.z;
  vec3 col=lit*(1.+pg*.55)+ni*uMoon+(ni*vec3(1.5,.86,.40))*pg*.55;
  for(int i=0;i<6;i++){ vec4 s=uSing[i]; if(s.w<=0.)continue; float d=length(q-s.xy)/s.z; if(d>4.5)continue; // a bauble glows from within while its note rings
    float in_=1.-smoothstep(.84,1.03,d), rim=exp(-max(d-1.,0.)*1.5)*(1.-in_); vec3 b=max(body,vec3(.010));
    col+=(b*vec3(1.30,1.08,.82)*4.6*in_*(1.15-.5*d)+vec3(.085,.045,.018)*in_+(b*vec3(1.2,.86,.46)*2.0+vec3(.060,.036,.013))*rim)*s.w; }
  if(uGift>0.){ vec2 g=(p-uCam*.72-uGiftBox.xy)/uGiftBox.zw; if(all(greaterThan(g,vec2(0.)))&&all(lessThan(g,vec2(1.)))){ vec4 t=texture(tGift,g); vec3 c=lin(t.rgb); float a=t.a*uGift; float gr=mix(uAvg,R,.35);
      vec3 gn=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.55)*vec3(.66,.80,1.); col=mix(col,c*(gr*warm(gr)*.80+pg*.5+uGlow*vec3(1.15,.88,.56))+gn*uMoon*1.5,a);} }
  { vec2 e=(q-vec2(402.,1118.))*vec2(1.,1.25); col+=body*vec3(1.25,.86,.46)*exp(-dot(e,e)/(2.*118.*118.))*uGlow*1.8; } // the present lights what is around it
  col*=uExpo;
  col=mix(col,.78+.22*tanh((col-.78)/.22),step(.78,col));
  vec2 v=(gl_FragCoord.xy/uRes-.5); col*=1.-.42*smoothstep(.18,.62,dot(v,v)*1.25);
  col=pow(max(col,0.),vec3(1./2.2));
  float gn=h1(gl_FragCoord.xy+floor(fract(uT*7.13)*97.)*13.)-.5; col+=gn*(.016+.010*(1.-col.g));
  o=vec4(col,1.);}`;
  const SPRITE_VERTEX = `#version 300 es
in vec2 q;in vec4 a;in vec4 b;uniform vec4 uM;out vec2 u;out vec4 c;out float k;
void main(){u=q*2.-1.;c=b;k=a.w;vec2 p=a.xy+u*a.z;gl_Position=vec4((p.x-uM.x)*uM.z,-(p.y-uM.y)*uM.w,0,1);}`;
  const LIGHT_FIELD_FRAGMENT = `#version 300 es
precision highp float;in vec2 u;in vec4 c;in float k;out vec4 o;
void main(){float g=exp(-dot(u,u)*4.5)-.0111;if(g<=0.)discard;o=vec4(c.r*g,c.g*g,0,1);}`;
  const SPARK_FRAGMENT = `#version 300 es
precision highp float;in vec2 u;in vec4 c;in float k;out vec4 o;uniform float uT;
void main(){float r=length(u);if(r>1.)discard;float e=(1.-r)*(1.-r),g;
 if(k<.5){g=e*(exp(-r*r*16.)*.9+.030/(r*r*3.+.035)*.42); vec2 v=mat2(.93,.36,-.36,.93)*u;g+=c.a*e*(exp(-abs(v.x)*70.)*exp(-abs(v.y)*3.2)+exp(-abs(v.y)*70.)*exp(-abs(v.x)*3.2))*.8;}
 else if(k<1.5){g=smoothstep(1.,.15,r)*.8+exp(-r*r*20.)*.6;}
 else{float a=atan(u.y,u.x);float ray=pow(abs(cos(a*5.+uT*.05)),22.)*.55+pow(abs(cos(a*7.-uT*.037+1.)),34.)*.45;g=e*(.055/(r*r*5.+.05)+ray*.30*exp(-r*3.2)*c.a);}
 o=vec4(c.rgb*g,1.);}`;

  let gl,
    programs = {},
    textureUnits = {},
    lightFields = {},
    quadBuffer,
    spriteBuffer,
    sceneArray,
    spriteArray,
    spriteData,
    images = {},
    ready = false,
    pixelRatio = 1,
    viewWidth = 1,
    viewHeight = 1;
  const MAX_SPRITES = 1400;
  function compileShader(t, s) {
    const x = gl.createShader(t);
    gl.shaderSource(x, s);
    gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost())
      throw new Error(gl.getShaderInfoLog(x));
    return x;
  }
  function linkProgram(v, f) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl.VERTEX_SHADER, v));
    gl.attachShader(p, compileShader(gl.FRAGMENT_SHADER, f));
    ['q', 'a', 'b'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i).name;
      u[a.replace('[0]', '')] = gl.getUniformLocation(p, a);
    }
    return { p, u };
  }
  function initGL() {
    gl = stage.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    const hf = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    programs = {
      main: linkProgram(SCENE_VERTEX, SCENE_FRAGMENT),
      field: linkProgram(SPRITE_VERTEX, LIGHT_FIELD_FRAGMENT),
      spark: linkProgram(SPRITE_VERTEX, SPARK_FRAGMENT),
    };
    let unit = 0;
    for (const [n, im] of Object.entries(images)) {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      textureUnits[n] = unit++;
    }
    const target = (w, h) => {
      const mk = (half) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        half
          ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
          : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const [a, b] of [
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ])
          gl.texParameteri(gl.TEXTURE_2D, a, b);
        const f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE ? f : null;
      };
      let k = 1,
        f = hf ? mk(true) : null;
      if (!f) {
        f = mk(false);
        k = 0.22;
      }
      return { f, w, h, unit: unit++, k };
    };
    lightFields.wide = target(108, 144);
    lightFields.core = target(432, 576);
    quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    sceneArray = gl.createVertexArray();
    gl.bindVertexArray(sceneArray);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    spriteArray = gl.createVertexArray();
    gl.bindVertexArray(spriteArray);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    spriteData = new Float32Array(MAX_SPRITES * 8);
    spriteBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, spriteData.byteLength, gl.DYNAMIC_DRAW);
    for (const i of [1, 2]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.disable(gl.DEPTH_TEST);
    return true;
  }
  let spriteCount = 0;
  const addSprite = (x, y, r, k, R, G, B, A) => {
    if (spriteCount >= MAX_SPRITES) return;
    spriteData.set([x, y, r, k, R, G, B, A], spriteCount * 8);
    spriteCount++;
  };
  const drawSprites = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, spriteData.subarray(0, spriteCount * 8));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, spriteCount);
    spriteCount = 0;
  };

  /* ---------------------------------------------------------------- framing */
  // What each of the keyboard's buttons outlines, as left, top, width and height in photo pixels
  const SCENE_BUTTONS = {
    bauble: [100, 160, 660, 870],
    topper: [STAR.x - 70, STAR.y - 70, 140, 140],
    present: [GIFT.x - 78, 1000, 156, 184],
  };
  let view = { x: 437, y: 540, s: 0.5, wide: false },
    maxPixelRatio = 2;
  function layout() {
    viewWidth = innerWidth;
    viewHeight = innerHeight;
    pixelRatio = Math.min(devicePixelRatio || 1, maxPixelRatio);
    stage.width = Math.round(viewWidth * pixelRatio);
    stage.height = Math.round(viewHeight * pixelRatio);
    const wide = viewWidth / viewHeight > 1.15,
      y0 = wide ? -46 : -128,
      y1 = wide ? 1204 : 1176,
      bar = wide ? 0 : Math.max(50, byId('keep').offsetHeight - 6), // On a phone the buttons get their own strip, clear of the presents
      uw = 700;
    const s = Math.min(viewWidth / uw, (viewHeight - bar) / (y1 - y0)),
      ex = (viewHeight - bar) / s - (y1 - y0),
      top = y0 - ex * 0.6;
    view = { x: 437, y: top + viewHeight / s / 2, s, wide };
    document.documentElement.style.setProperty('--sky', Math.max(64, (34 - top) * s) + 'px');
    document.documentElement.style.setProperty('--tree', Math.round(310 * s) + 'px');
    for (const [id, [x, y, width, height]] of Object.entries(SCENE_BUTTONS))
      Object.assign(byId(id).style, {
        left: viewWidth / 2 + (x - view.x) * s + 'px',
        top: viewHeight / 2 + (y - view.y) * s + 'px',
        width: width * s + 'px',
        height: height * s + 'px',
      });
  }
  const refit = () => {
    layout();
    merryWords.fit();
    if (paused && ready) drawScene(); // Resizing a canvas clears it, and no frame is coming
  };
  addEventListener('resize', refit);
  document.fonts.ready.then(refit); // The page's font can change how many rows the controls take

  /* ---------------------------------------------------------------- state */
  let now = 0,
    phase = 'dark',
    phaseStart = 0,
    sounds = null,
    audio = null,
    muted = false,
    paused = false,
    lastTouch = 0,
    livingTime = 0,
    lastHint = -1e9,
    zoom = 1.045,
    zoomGoal = 1.045;
  const star = { L: 0, from: 0, to: 0, t0: 0, dl: 0, dur: 1, bump: 0, hover: 0 },
    // Moonlight before the tree is lit: enough to see the room by. The lights go out to a darker one in the surprise
    OPENING_MOON = 3,
    ease = { dim: 1, moon: OPENING_MOON, expo: 1.25 },
    goal = { dim: 1, moon: OPENING_MOON, expo: 1.25 };
  let giftShown = 0,
    giftGoal = 0,
    giftGlow = 0,
    sweepStart = -9,
    askingStillness = false;
  const camera = { x: 0, y: 0 },
    pointer = { x: 437, y: 640, sx: 437, sy: 640, s: 0, to: 0, down: false, hover: false };
  const ripples = [],
    motes = [],
    swings = [],
    cues = [];
  const schedule = (sec, f) => cues.push({ t: now + sec, f });
  const startFade = (o, to, dl, dur, bump) => {
    o.from = o.L;
    o.to = to;
    o.t0 = now;
    o.dl = dl;
    o.dur = dur;
    o.bump = bump;
  };
  const updateFade = (o) => {
    const p = clamp((now - o.t0 - o.dl) / o.dur);
    o.L = o.from + (o.to - o.from) * p * p * (3 - 2 * p) + (o.bump ? o.bump * Math.sin(Math.PI * p) * p : 0);
  };
  /* Opacity alone tells a screen reader nothing, so each message's text is also put in the page's status region */
  const announce = (text) => (byId('status').textContent = text);
  const describe = (text) => stage.setAttribute('aria-label', text);
  const DARK_TREE = stage.getAttribute('aria-label'),
    LIT_TREE =
      'A Christmas tree glowing with warm lights in a dark room, with red and silver baubles, a bright star on top and presents underneath.',
    TREE_WITH_PRESENT = LIT_TREE + ' A green present is in front.';
  const showMessage = (id, vis, quick) => {
    const was = byId(id).classList.contains('on');
    byId(id).classList.toggle('on', vis);
    if (id !== 'open') {
      const text = byId(id).textContent;
      if (vis) announce(text);
      else if (byId('status').textContent === text) announce('');
    }
    if (id !== 'merry') return;
    if (vis) return merryWords.show();
    merryWords.hide(quick);
    if (was && !quick && soundOn()) sounds.breath(3.4, 0.19);
  }; // The words leave from left to right with a sound of wind

  for (let i = 0; i < 46; i++)
    motes.push({
      amb: 1,
      x: random(60, 800),
      y: random(60, 1150),
      z: random(-1, 1),
      vx: 0,
      vy: 0,
      r: random(0.7, 1.6),
      a: random(0.25, 0.8),
      w: random(1, 4),
      p: random(0, TAU),
      age: 0,
      life: 1e9,
    });
  const dust = (x, y, v = 1, life = 4.5) => {
    if (motes.length < 460)
      motes.push({
        x,
        y,
        z: 1,
        vx: random(-14, 14) * v,
        vy: random(-8, 12) * v,
        r: random(0.8, 2.1),
        a: random(0.6, 1.2),
        w: random(3, 9),
        p: random(0, TAU),
        age: 0,
        life: life * random(0.6, 1.2),
      });
  };

  /* ---------------------------------------------------------------- "Merry Christmas"
   The words are drawn from the page's own text, so the sparkles can start on the letters. They are lit from left to
   right, catch the light now and then, and at the end come apart into fine gold from left to right. */
  const merryWords = (() => {
    const canvas = byId('glint'),
      context = canvas.getContext && canvas.getContext('2d'),
      text = byId('merry').querySelector('b'),
      ratio = () => Math.min(devicePixelRatio || 1, 2),
      MARGIN = 90,
      SOFT_EDGE = 0.34;
    if (!context || calm)
      return {
        show() {},
        hide() {},
        step() {},
        draw() {},
        fit() {},
      };
    byId('merry').classList.add('drawn');
    const ink = document.createElement('canvas'),
      inkContext = ink.getContext('2d', { willReadFrequently: true }),
      glints = [];
    let mode = 'off',
      clock = 0,
      points = [],
      width = 0,
      height = 0,
      textLeft = 0,
      textWidth = 1,
      due = 0,
      pace = 1,
      fittedTo = '';
    const spark = document.createElement('canvas');
    spark.width = spark.height = 96;
    {
      const s = spark.getContext('2d'),
        q = s.createRadialGradient(48, 48, 0, 48, 48, 48);
      q.addColorStop(0, 'rgba(255,250,236,1)');
      q.addColorStop(0.09, 'rgba(255,236,196,.85)');
      q.addColorStop(0.24, 'rgba(255,200,120,.09)');
      q.addColorStop(1, 'rgba(255,180,90,0)');
      s.fillStyle = q;
      s.fillRect(0, 0, 96, 96);
      s.globalCompositeOperation = 'lighter';
      for (const [a, b] of [
        [46, 1.5],
        [1.5, 46],
      ]) {
        s.save();
        s.translate(48, 48);
        s.scale(a, b);
        const e = s.createRadialGradient(0, 0, 0, 0, 0, 1);
        e.addColorStop(0, 'rgba(255,244,220,.95)');
        e.addColorStop(0.3, 'rgba(255,226,170,.40)');
        e.addColorStop(1, 'rgba(255,210,140,0)');
        s.fillStyle = e;
        s.fillRect(-1, -1, 2, 2);
        s.restore();
      }
    }
    const fleck = document.createElement('canvas');
    fleck.width = fleck.height = 48;
    {
      const s = fleck.getContext('2d'),
        q = s.createRadialGradient(24, 24, 0, 24, 24, 24);
      q.addColorStop(0, 'rgba(255,246,224,1)');
      q.addColorStop(0.26, 'rgba(255,224,164,.9)');
      q.addColorStop(0.46, 'rgba(255,196,112,.16)');
      q.addColorStop(1, 'rgba(255,180,90,0)');
      s.fillStyle = q;
      s.fillRect(0, 0, 48, 48);
    } // a fleck of gold, no rays
    function fit() {
      // copy the text, word by word, from where the page has laid it out
      const node = text.firstChild,
        cs = getComputedStyle(text),
        d = ratio(),
        box = text.getBoundingClientRect();
      if (!node || !box.width) return;
      const k = [viewWidth, viewHeight, d, box.left, box.top].join();
      if (k === fittedTo) return;
      fittedTo = k;
      width = box.width + MARGIN * 2;
      height = box.height + MARGIN * 1.7;
      const L = box.left - MARGIN,
        Y = box.top - MARGIN;
      canvas.style.cssText = 'left:' + L + 'px;top:' + Y + 'px;width:' + width + 'px;height:' + height + 'px';
      for (const x of [canvas, ink]) {
        x.width = Math.round(width * d);
        x.height = Math.round(height * d);
      }
      inkContext.setTransform(d, 0, 0, d, 0, 0);
      inkContext.font = cs.fontSize + ' ' + cs.fontFamily;
      inkContext.textBaseline = 'alphabetic';
      inkContext.fillStyle = '#f4e7d0';
      const seen = [],
        re = /\S+/g;
      let m;
      while ((m = re.exec(node.data))) {
        const a = document.createRange();
        a.setStart(node, m.index);
        a.setEnd(node, m.index + m[0].length);
        const q = a.getBoundingClientRect(),
          f = inkContext.measureText(m[0]),
          up = f.fontBoundingBoxAscent || q.height * 0.75,
          dn = f.fontBoundingBoxDescent || q.height * 0.25;
        seen.push([m[0], q.left - L, q.top - Y + (up * q.height) / (up + dn)]);
      }
      const write = () => seen.forEach(([s, x, y]) => inkContext.fillText(s, x, y));
      write();
      const px = inkContext.getImageData(0, 0, ink.width, ink.height).data;
      points = [];
      for (let y = 0; y < ink.height; y += 2)
        for (let x = 0; x < ink.width; x += 2)
          if (px[(y * ink.width + x) * 4 + 3] > 140) points.push([x / d, y / d]);
      let x0 = 1e9,
        x1 = 0;
      for (const p of points) {
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
      }
      textLeft = x0;
      textWidth = Math.max(1, x1 - x0);
      inkContext.clearRect(0, 0, width, height);
      inkContext.shadowColor = 'rgba(255,190,105,.55)';
      inkContext.shadowBlur = 26 * d;
      write();
      inkContext.shadowColor = 'rgba(255,220,170,.4)';
      inkContext.shadowBlur = 5 * d;
      write();
      inkContext.shadowBlur = 0;
      inkContext.shadowColor = 'transparent';
    }
    const positionAlong = (p) =>
      clamp(
        ((p[0] - textLeft) / textWidth) * 0.92 +
          ((p[1] - MARGIN) / Math.max(1, height - MARGIN * 1.7)) * 0.08,
      ); // 0 at the left of the words, 1 at the right
    const front = () => clamp(clock / ({ in: 2.1, out: 3.1 }[mode] * pace)) * (1 + SOFT_EDGE);
    const addGlint = (p, o) => {
      if (glints.length < 420)
        glints.push({
          x: p[0],
          y: p[1],
          vx: 0,
          vy: 0,
          age: 0,
          life: 1,
          r: 8,
          a: 1,
          w: random(5, 11),
          p: random(0, TAU),
          ...o,
        });
    };
    const randomPoint = () => points[Math.floor(Math.random() * points.length)];
    const pointNear = (f, spread) => {
      for (let i = 0; i < 24; i++) {
        const p = randomPoint();
        if (Math.abs(positionAlong(p) - f) < spread) return p;
      }
      return null;
    };
    return {
      fit() {
        if (mode !== 'off') fit();
      },
      show() {
        if (mode === 'in' || mode === 'hold') return;
        fit();
        mode = 'in';
        clock = 0;
        pace = 1;
        due = 0;
      },
      hide(quick) {
        if (mode === 'off' || (mode === 'out' && !quick)) return;
        if (mode !== 'out') clock = 0;
        mode = 'out';
        pace = quick ? 0.28 : 1;
        due = 0;
      },
      step(dt) {
        if (mode === 'off' && !glints.length) return;
        clock += dt;
        due += dt;
        if (points.length) {
          if (mode === 'in') {
            const f = front() - SOFT_EDGE * 0.55;
            while (due > 0.045) {
              due -= 0.045;
              const p = pointNear(f, 0.07);
              if (p)
                addGlint(
                  p,
                  Math.random() < 0.35
                    ? { life: random(0.6, 1.1), r: random(5, 11), a: random(0.4, 0.8) }
                    : {
                        life: random(0.7, 1.6),
                        r: random(1, 2),
                        vx: random(-5, 9),
                        vy: random(-13, 3),
                        a: random(0.5, 1),
                        fly: 1,
                      },
                );
            }
            if (clock > 2.1 * pace) {
              mode = 'hold';
              due = 0;
            }
          } else if (mode === 'hold') {
            while (due > 0.2) {
              due -= 0.2;
              addGlint(randomPoint(), {
                life: random(0.8, 1.5),
                r: random(5, 10) + (Math.random() < 0.14 ? 7 : 0),
                a: random(0.4, 0.85),
              });
            }
          } else if (mode === 'out') {
            const f = front() - SOFT_EDGE * 0.5,
              gap = 0.0085 * pace;
            while (due > gap) {
              due -= gap;
              const p = pointNear(f, 0.12);
              if (p && f < 1.05) {
                const far = Math.pow(Math.random(), 1.8),
                  ray = Math.random() < 0.045;
                addGlint(p, {
                  life: random(0.9, 3.4) * (pace < 1 ? 0.3 : 1),
                  r: ray ? random(4, 7) : random(0.8, 1.9),
                  vx: random(-6, 12) + far * random(-10, 26),
                  vy: random(-12, 2) - far * 26,
                  a: ray ? random(0.35, 0.6) : random(0.45, 0.95),
                  fly: 1,
                  ray,
                });
              }
            }
            if (clock > 3.1 * pace) mode = 'off';
          }
        }
        for (let i = glints.length - 1; i >= 0; i--) {
          const s = glints[i];
          s.age += dt;
          if (s.age > s.life) {
            glints.splice(i, 1);
            continue;
          }
          if (s.fly) {
            s.vx += Math.sin(now * 1.3 + s.p + s.y * 0.03) * 16 * dt;
            s.vy += (Math.cos(now * 1.1 + s.p) * 9 - 2) * dt;
          }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
        }
      },
      draw() {
        if (!width) return;
        const d = ratio();
        context.setTransform(d, 0, 0, d, 0, 0);
        context.globalCompositeOperation = 'source-over';
        context.globalAlpha = 1;
        context.clearRect(0, 0, width, height);
        if (mode !== 'off') {
          context.drawImage(ink, 0, 0, width, height);
          if (mode !== 'hold') {
            const f = front(),
              lx = (u) => textLeft + u * textWidth,
              q = context.createLinearGradient(lx(f - SOFT_EDGE), 0, lx(f), height * 0.06);
            for (let i = 0; i <= 6; i++) {
              const e = i / 6,
                s = e * e * (3 - 2 * e);
              q.addColorStop(e, 'rgba(0,0,0,' + (mode === 'in' ? 1 - s : s) + ')');
            }
            context.globalCompositeOperation = 'destination-in';
            context.fillStyle = q;
            context.fillRect(0, 0, width, height);
          }
        }
        context.globalCompositeOperation = 'lighter';
        for (const s of glints) {
          const u = s.age / s.life,
            a =
              s.a *
              Math.sin(Math.PI * Math.pow(u, s.fly ? 0.55 : 0.8)) *
              (s.fly ? 0.52 + 0.48 * Math.sin(now * s.w * 0.8 + s.p) : 1);
          if (a < 0.02) continue;
          context.globalAlpha = Math.min(1, a);
          const z = s.r * (s.fly ? 2.2 : 1.5 + 0.9 * Math.sin(Math.PI * u));
          context.drawImage(s.fly && !s.ray ? fleck : spark, s.x - z, s.y - z, z * 2, z * 2);
        }
        if (mode === 'off' && !glints.length) {
          context.setTransform(1, 0, 0, 1, 0, 0);
          context.clearRect(0, 0, canvas.width, canvas.height);
          width = 0;
          fittedTo = '';
        }
      },
    };
  })();

  /* ---------------------------------------------------------------- moments */
  const soundOn = () => sounds && audio.state === 'running' && !muted; // Notes scheduled while the audio is suspended would all play at once when it resumes
  let started = false,
    mediaElement = null;
  /* iPhones file Web Audio under "ambient", like a game's background music, and the silent switch mutes it.
   Two ways to say this is media, like a video: the Audio Session API (ignored when the page is embedded in another
   site), and an <audio> element playing alongside. The element holds a room tone far too quiet to hear. */
  function asMedia(rate) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch {
      // The <audio> element below covers browsers that refuse this
    }
    if (!mediaElement) {
      const n = rate,
        v = new DataView(new ArrayBuffer(44 + n * 2)),
        w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      w(0, 'RIFF');
      v.setUint32(4, 36 + n * 2, true);
      w(8, 'WAVEfmt ');
      v.setUint32(16, 16, true);
      v.setUint16(20, 1, true);
      v.setUint16(22, 1, true);
      v.setUint32(24, rate, true);
      v.setUint32(28, rate * 2, true);
      v.setUint16(32, 2, true);
      v.setUint16(34, 16, true);
      w(36, 'data');
      v.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round((Math.random() * 2 - 1) * 3), true);
      mediaElement = document.createElement('audio');
      mediaElement.loop = true;
      mediaElement.preload = 'auto';
      mediaElement.setAttribute('playsinline', '');
      mediaElement.setAttribute('x-webkit-airplay', 'deny');
      mediaElement.disableRemotePlayback = true;
      mediaElement.src = URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' }));
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: 'Midnight by the tree' });
      } catch {
        // Only the title on the lock screen is lost
      }
    }
    if (mediaElement.paused) {
      const p = mediaElement.play();
      if (p) p.catch(() => {});
    }
  }
  function startSound() {
    // Called at the end of every touch until the sound starts: phones only allow it from a completed tap
    if (muted || paused || (audio && audio.state === 'running' && mediaElement && !mediaElement.paused))
      return;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try {
      if (!audio) audio = new C();
      const up = audio.state === 'running' ? null : audio.resume(); // First, because resuming takes a moment and the instruments can be built during it
      asMedia(audio.sampleRate);
      if (!sounds) {
        sounds = window.makeSound(audio);
        audio.onstatechange = joinIn;
      }
      if (up) up.then(joinIn).catch(() => {});
      else joinIn();
    } catch (e) {
      console.warn('No sound here:', e && e.message);
    }
  }
  function joinIn() {
    // Sound can be allowed late, so the music starts from wherever the scene is
    updateSoundLabel();
    if (!soundOn()) return;
    showMessage('hear', false);
    if (started) return;
    started = true;
    if (phase === 'waking') {
      sounds.swell(Math.max(2.5, 7.2 - (now - phaseStart)));
      if (!playMusicBox()) sounds.bell(frequency('D5'), 0.4, 0, 'r');
    }
  }
  // Whether the scene has sound, which a pause holds without changing
  const audible = () => (paused ? started && !muted : soundOn());
  const updateSoundLabel = () => {
    byId('snd').textContent = audible() ? 'Sound off' : 'Sound on';
  };
  function setPaused(value) {
    paused = value;
    stage.style.cursor = ''; // Nothing in the scene answers a click during a pause
    byId('pause').textContent = paused ? 'Play' : 'Pause';
    updateControls();
    if (paused) {
      if (audio) audio.suspend();
      if (mediaElement) mediaElement.pause();
    } else if (!muted) {
      if (audio) audio.resume(); // A suspend just asked for can still be under way, when startSound() would see the audio as running
      startSound();
    }
  }
  function wake(x, y) {
    if (phase !== 'dark' && phase !== 'fading') return;
    cues.length = 0;
    phase = 'waking';
    phaseStart = now;
    lastTouch = now;
    const fromKeyboard = document.activeElement === byId('go');
    byId('go').hidden = true;
    if (fromKeyboard) stage.focus(); // Hiding the focused button would drop focus to the top of the page
    showMessage('open', false);
    byId('keep').classList.add('waking');
    for (const b of bulbs) {
      const up = clamp((1085 - b.y) / 940);
      startFade(b, 1, b.k === 2 ? random(0.1, 0.9) : 0.7 + up * 5.4 + random(0, 0.55), random(0.5, 1.1), 0.9);
    }
    startFade(star, 1, 7.1, 1.5, 1.1);
    Object.assign(goal, { moon: 0.34, expo: 1 });
    zoomGoal = 1;
    quicken(x, y, 120);
    if (soundOn()) sounds.swell(7.2);
    musicBoxPlayed = false;
    if (soundOn()) playMusicBox(); // Otherwise joinIn() starts it once sound is allowed
    for (let i = 0; i < 12; i++)
      schedule(
        1 + (i / 12) * 5.8 + random(0, 0.3),
        () =>
          soundOn() &&
          sounds.bell(
            frequency(['D7', 'F#7', 'A6', 'E7', 'A7'][Math.floor(random(0, 5))]),
            0.055,
            random(-0.6, 0.6),
            's',
          ),
      ); // the odd glimmer
    schedule(7.2, () => starlight(1));
    schedule(2.2, () => {
      if (!muted && !soundOn()) showMessage('hear', true);
    });
    schedule(11, () => showMessage('hear', false));
    schedule(9.2, () => {
      phase = 'living';
      phaseStart = now;
      livingTime = 0;
      showControls(true);
      describe(LIT_TREE);
      announce('The tree is lit.');
    });
  }
  // while the tree is waking, whatever the finger passes lights at once
  function quicken(x, y, r) {
    for (const b of bulbs) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < r && now < b.t0 + b.dl) b.dl = now - b.t0 + (d / r) * 0.22;
    }
  }
  const showControls = (on) => {
    byId('keep').classList.remove('waking');
    for (const id of ['keep', 'on-scene']) byId(id).classList.toggle('on', on);
    updateControls();
    updateSoundLabel();
  };
  const updateControls = () => {
    // Not `disabled`, which takes the button just pressed out of the tab order
    byId('sup').setAttribute('aria-disabled', paused || phase === 'midnight');
    for (const id in SCENE_BUTTONS) byId(id).setAttribute('aria-disabled', paused);
  };

  /* The surprise, in seconds from the moment the tree dims. Every beat hands over to the next:
   dim, sleigh bells going by (their light sweeps the tree with them), dark as the last of them fades, gold in the air,
   the lights climbing, the star; its light runs down the tree, gathers on the floor, and there is a present. */
  const CUE = {
    bells: 0.7,
    sweep: 1.9,
    dark: 6.1,
    gold: 6.9,
    light: 9.3,
    gather: 11.7,
    star: 12.5,
    present: 13.2,
    merry: 14.9,
    after: 18.7,
    goodbye: 28.4,
  };
  /* ---------------------------------------------------------------- the music
   Two old melodies, both long out of copyright: "Silent Night" (Franz Gruber, 1818) and the four-note figure of
   "Shchedryk" (Mykola Leontovych, 1916), which the world knows as Carol of the Bells. Notes are name and length,
   in sixteenths. Everything is in D, or its shadow B minor, like the star and the bells. */
  const frequency = (n) => {
    const [, k, s, o] = /([A-G])(#?)(\d)/.exec(n);
    return (
      440 * Math.pow(2, ({ C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[k] + (s ? 1 : 0)) / 12 + (+o - 4))
    );
  };
  const parseNotes = (s) => {
    const w = s.split(' '),
      a = [];
    for (let i = 0; i < w.length; i += 2) a.push([w[i], +w[i + 1]]);
    return a;
  };
  const SILENT_NIGHT = [
    'A5 3 B5 1 A5 2 F#5 6',
    'A5 3 B5 1 A5 2 F#5 6',
    'E6 4 E6 2 C#6 6',
    'D6 4 D6 2 A5 6',
    'B5 4 B5 2 D6 3 C#6 1 B5 2',
    'A5 3 B5 1 A5 2 F#5 6',
    'B5 4 B5 2 D6 3 C#6 1 B5 2',
    'A5 3 B5 1 A5 2 F#5 6',
    'E6 4 E6 2 G6 3 E6 1 C#6 2',
    'D6 6 F#6 6',
    'D6 2 A5 2 F#5 2 A5 3 G5 1 E5 2 D5 12',
  ].map(parseNotes);
  const BELLS_FIGURE = parseNotes('D6 4 C#6 2 D6 2 B5 4');
  const tune = { line: 0, note: 0, last: -99 };
  function nextNote() {
    // Any bauble rings the next note of the carol, whichever one is touched
    if (now - tune.last > 9) tune.note = 0; // after a pause, pick up from the start of the line
    tune.last = now;
    const f = frequency(SILENT_NIGHT[tune.line][tune.note][0]);
    if (++tune.note >= SILENT_NIGHT[tune.line].length) {
      tune.note = 0;
      if (++tune.line >= SILENT_NIGHT.length) {
        tune.line = 0;
        schedule(0.7, () => {
          ripples.push({ x: STAR.x, y: STAR.y, t: now, v: 900, w: 90, a: 0.8 });
          star.fl = 0.7;
        }); // The whole carol has been played
      }
    }
    return f;
  }
  function flare(o, k) {
    // a bright star on the glass, its halo, the bulbs around it, a little dust
    o.fl = 1;
    o.sg = Math.max(o.sg || 0, k);
    for (const b of bulbs) {
      const d = Math.hypot(b.x - o.x, b.y - o.y);
      if (d < o.r * 3.4) b.fl = Math.max(b.fl || 0, (1 - d / (o.r * 3.4)) * (0.6 + 0.4 * k));
    }
    if (!calm)
      for (let i = 0; i < 2 + 5 * k; i++) dust(o.x + random(-1, 1) * o.r, o.y + random(0.2, 1) * o.r, 0.8);
  }
  // Plays a line of notes, each lighting the bauble that `bauble` picks for it. `under` is a second voice below, as on
  // a music box
  function playLine(notes, start, unit, vel, under, bauble, damp, shine = 0.3) {
    let u = 0;
    notes.forEach(([n, len], i) => {
      const late0 = u * unit;
      u += len;
      schedule(start + late0, (late) => {
        const o = bauble && bauble(i / Math.max(1, notes.length - 1));
        if (o) {
          flare(o, shine);
          swing(o, (0.06 + 0.1 * shine) * (i % 2 ? 1 : -1));
        }
        if (!soundOn()) return;
        const w = audio.currentTime + Math.max(0, 0.03 - late),
          x = o ? (o.x - 432) / 432 : 0,
          v = typeof vel === 'function' ? vel(i) : vel;
        sounds.bell(frequency(n), v, x, 'r', w, damp);
        if (under && under[i]) sounds.bell(frequency(under[i]), v * 0.42, x * 0.6, 'd', w, damp);
      });
    });
    return start + u * unit;
  }
  // "Silent night, holy night" as the lights climb. The first note sounds with the touch; the tempo then stretches so
  // that the star comes on exactly at the next bar. When sound starts late, only the bars there is time for are played
  let musicBoxPlayed = false;
  function playMusicBox() {
    const gone = now - phaseStart,
      left = 7.2 - gone,
      bars = left / 24 >= 0.2 ? 2 : left / 12 >= 0.2 ? 1 : 0;
    if (musicBoxPlayed || !bars) return false;
    musicBoxPlayed = true;
    const seen = new Set(),
      lit = (sec) => 1085 - 940 * clamp((sec - 0.7) / 5.4),
      u = left / (12 * bars);
    for (let k = 0; k < bars; k++)
      playLine(
        SILENT_NIGHT[k],
        k * 12 * u,
        u,
        0.54 + k * 0.04,
        ['F#5', 'G5', 'F#5', 'D5'],
        (p) => baubleNearHeight(Math.min(1000, lit(gone + (k * 12 + p * 6) * u) + 50), seen),
        1,
        0.45,
      );
    return true;
  }
  const baubleNearHeight = (y, seen = new Set()) => {
    let b = null,
      bd = 1e9;
    for (const o of baubles) {
      if (o.k === 'f' || o.k === 'd' || o.r < 15 || seen.has(o)) continue;
      const d = Math.abs(o.y - y) + random(0, 30) + (27 - o.r) * 3.5;
      if (d < bd) {
        bd = d;
        b = o;
      }
    }
    if (b) seen.add(b);
    return b;
  };
  function starlight(chime) {
    // The star comes on with its chime, and its light runs down the tree
    star.fl = Math.max(star.fl || 0, 0.8);
    ripples.push({ x: STAR.x, y: STAR.y, t: now, v: 1380, w: 110, a: 1.15 });
    soundOn() && sounds.star(chime);
    if (!calm) for (let i = 0; i < 46; i++) dust(STAR.x + random(-34, 34), STAR.y + random(-30, 40), 1.7, 7);
  }
  function midnight() {
    if (paused || (phase !== 'living' && phase !== 'after')) return;
    if (phase === 'after') cues.length = 0;
    phase = 'midnight';
    byId('sup').textContent = 'Replay surprise';
    phaseStart = now;
    askingStillness = false;
    pointer.to = 0;
    showMessage('merry', false);
    showMessage('hear', false);
    schedule(0.9, () => showMessage('still', false));
    updateControls();
    Object.assign(goal, { dim: 0.3, moon: 0.62, expo: 1.06 });
    schedule(CUE.bells, () => soundOn() && sounds.sleigh(6.7, 0.95, -0.85, 0.85));
    schedule(CUE.sweep, () => {
      if (!calm) sweepStart = now;
    });
    schedule(CUE.dark, () => {
      // The lights go out
      soundOn() && sounds.breath(1.9, 0.2);
      Object.assign(goal, { moon: 1, expo: 1.2 });
      giftGoal = 0;
      if (document.activeElement === byId('present')) stage.focus();
      byId('present').hidden = true;
      describe(DARK_TREE);
      for (const b of bulbs) startFade(b, 0, (b.y / 1100) * 0.5 + random(0, 0.35), random(0.3, 0.6), 0);
      startFade(star, 0, 0, 0.7, 0);
    });
    schedule(CUE.gold, () => {
      if (!calm)
        for (let i = 0; i < 300; i++)
          motes.push({
            sw: 1,
            x: 0,
            y: 1190,
            th: random(0, TAU),
            u: -random(0, 0.7),
            end: random(0.35, 1.02),
            sp: random(0.2, 0.3),
            w0: random(3.2, 4.6),
            rr: random(0.9, 1.14),
            in: 0,
            z: 1,
            vx: 0,
            vy: 0,
            r: random(0.9, 2.3),
            a: random(0.6, 1.3),
            w: random(4, 10),
            p: random(0, TAU),
            age: 0,
            life: 13,
          });
    });
    {
      const bar = (CUE.star - CUE.gold) / 5,
        u = bar / 12,
        low = [null, 'B4', 'A4', 'G4', 'A4']; // five turns of the four notes, gathering, until the star answers in the major
      for (let k = 0; k < 5; k++) {
        playLine(
          BELLS_FIGURE,
          CUE.gold + k * bar,
          u,
          (i) => (0.19 + k * 0.065) * (i ? 0.8 : 1),
          k > 2 ? ['F#5', 'E5', 'F#5', 'D5'] : null,
          null,
          0.42,
        );
        if (low[k])
          schedule(
            CUE.gold + k * bar,
            (late) =>
              soundOn() &&
              sounds.bell(
                frequency(low[k]),
                0.2 + k * 0.05,
                -0.1,
                'd',
                audio.currentTime + Math.max(0, 0.05 - late),
              ),
          );
      }
    }
    schedule(CUE.light, () => {
      // the lights climb back
      Object.assign(goal, { dim: 1, moon: 0.34, expo: 1.04 });
      ease.dim = 1;
      soundOn() && sounds.swell(4.2, 1.15);
      for (const b of bulbs)
        startFade(
          b,
          1,
          b.k === 2 ? random(0, 0.5) : 0.25 + clamp((1085 - b.y) / 940) * 2.6 + random(0, 0.3),
          random(0.45, 0.8),
          1.0,
        );
    });
    schedule(CUE.gather, () => {
      if (!calm)
        for (let i = 0; i < 80; i++)
          motes.push({
            ga: 1,
            x: -9999,
            y: 0,
            th: random(0, TAU),
            R: random(80, 215),
            z: 1,
            vx: 0,
            vy: 0,
            r: random(1.2, 2.6),
            a: random(0.8, 1.4),
            w: random(4, 10),
            p: random(0, TAU),
            age: -random(0, 0.35),
            life: random(1.35, 1.6),
          });
    });
    schedule(CUE.star, () => {
      describe(LIT_TREE);
      startFade(star, 1, 0, 0.8, 1.3);
      starlight(1);
    });
    schedule(CUE.present, () => {
      giftGoal = 1;
      byId('present').hidden = false;
      describe(TREE_WITH_PRESENT);
      announce('A new present appears under the tree.');
      giftGlow = 1.25;
      if (soundOn())
        [0, 2, 4].forEach((k, i) =>
          sounds.bell(sounds.scale[k], 0.5, -0.12 + i * 0.1, 'd', audio.currentTime + i * 0.05),
        );
      if (!calm)
        for (let i = 0; i < 44; i++) {
          dust(GIFT.x + random(-70, 70), GIFT.y + random(-50, 60), 2, 5);
          motes[motes.length - 1].vy = random(-95, -25);
        }
    });
    schedule(CUE.merry, () => {
      soundOn() && sounds.sleigh(6.5, 0.5, 0.5, 0.9);
      showMessage('merry', true);
      for (let i = 0; i < 30 && !calm; i++) dust(STAR.x + random(-34, 34), STAR.y + random(-30, 40), 1.6, 8);
    });
    [1.6, 6, 10.4].forEach((s) => schedule(CUE.merry + s, () => soundOn() && sounds.church(1)));
    schedule(CUE.after, () => {
      phase = 'after';
      phaseStart = now;
      goal.expo = 1;
      updateControls();
    });
    schedule(CUE.goodbye, () => {
      if (phase === 'after') showMessage('merry', false);
    }); // once the last church bell has rung
    schedule(CUE.goodbye + 1.4, () => {
      if (phase === 'after' && now - lastTouch > 3) goal.dim = 0.42;
    }); // The tree dims, so the baubles that ring next stand out
    schedule(CUE.goodbye + 3, () => {
      if (phase !== 'after' || now - lastTouch < 4) {
        if (phase === 'after') goal.dim = 1;
        return;
      }
      const seen = new Set();
      playLine(
        SILENT_NIGHT[10],
        0.1,
        0.27,
        (i) => [0.42, 0.38, 0.35, 0.4, 0.34, 0.32, 0.4][i],
        ['F#5', null, null, 'F#5', 'E5', 'C#5', 'A4'],
        (p) => baubleNearHeight(230 + 680 * p, seen),
        1,
        1,
      );
      schedule(5.2, () => {
        if (phase === 'after') goal.dim = 1;
      });
      tune.line = tune.note = 0;
    }); // The last line, "sleep in heavenly peace"
  }
  function reset() {
    // back to the very beginning: dark room, no present, waiting for a touch
    if (paused) setPaused(false);
    cues.length = 0;
    tune.line = tune.note = 0;
    phase = 'fading';
    byId('sup').textContent = 'Surprise me';
    phaseStart = now;
    askingStillness = false;
    lastHint = -1e9;
    sweepStart = -9;
    ['still', 'merry', 'hear'].forEach((i) => showMessage(i, false, true));
    const controlFocused = document.activeElement?.closest('#keep, #on-scene');
    if (controlFocused) stage.focus();
    showControls(false);
    describe(DARK_TREE);
    announce('');
    giftGoal = 0;
    byId('present').hidden = true;
    for (const m of motes) if (!m.amb) m.life = Math.min(m.life, m.age + 0.8);
    for (const b of bulbs) {
      startFade(b, 0, (b.y / 1100) * 0.7 + random(0, 0.25), 0.6, 0);
    }
    startFade(star, 0, 0, 0.8, 0);
    Object.assign(goal, { dim: 1, moon: OPENING_MOON, expo: 1.25 });
    zoomGoal = 1.045;
    sounds && sounds.cut();
    schedule(1.5, () => {
      phase = 'dark';
      showMessage('open', true);
      byId('go').hidden = false;
      if (controlFocused && document.activeElement === stage) byId('go').focus();
    });
  }
  const swing = (o, a) => {
    if (calm) return;
    const i = swings.findIndex((s) => s.o === o);
    if (i >= 0) swings.splice(i, 1);
    if (swings.length > 3) swings.shift();
    swings.push({ o, a, t: now, w: 7.6 - o.r * 0.11 });
  };

  function ringBauble(o, v, dir) {
    if (now - o.w < 0.22) return;
    o.w = now;
    o.fl = 1;
    swing(o, (dir || (Math.random() < 0.5 ? -1 : 1)) * mix(0.24, 0.15, o.r / 27) * v);
    if (soundOn()) {
      const x = (o.x - 432) / 432,
        f =
          phase === 'living' || phase === 'after'
            ? nextNote()
            : frequency(['D5', 'F#5', 'A5', 'B5'][Math.floor(random(0, 4))]),
        g = phase === 'midnight' ? 0.4 : 0.85;
      sounds.bell(f, g * v, x, o.k); // big ones have more body, little ones more glitter
      if (o.r > 21) sounds.bell(f / 2, 0.3 * g * v, x, 'd');
      else if (o.r < 13) sounds.bell(f * 2, 0.2 * g * v, x, 's');
    }
    flare(o, 0.75 * v);
  }
  const baubleUnder = (x, y, pad) => {
    let best = null,
      bd = 1e9;
    for (const o of baubles) {
      const d = Math.hypot(o.x - x, o.y - y) - Math.max(o.r, 13) - pad;
      if (d < 0 && d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  };
  const onTree = (x, y) => y > 40 && y < 1080 && Math.abs(x - 425) < treeHalfWidth(y) * 1.12;
  function touchPresent(x) {
    giftGlow = 1;
    if (soundOn())
      [0, 2, 4, 6, 9].forEach((k, i) =>
        sounds.bell(sounds.scale[k], 0.5, -0.2 + i * 0.1, 'r', audio.currentTime + i * 0.11),
      );
    if (!calm)
      for (let i = 0; i < 34; i++) {
        dust(x + random(-60, 60), 1050 + random(-20, 60), 2.2, 5);
        motes[motes.length - 1].vy = random(-70, -20);
      }
    if (phase === 'after') {
      showMessage('merry', true);
      schedule(9, () => showMessage('merry', false));
    }
  }
  function touchStar() {
    if (now - (star.hit || -9) <= 0.7) return;
    star.hit = now;
    star.fl = 1;
    starlight(0.6);
  }
  const present = { hover: 0 };
  // What a touch at a point would reach: the present, a bauble, the star, or nothing
  const targetAt = (x, y) => {
    if (giftShown > 0.5 && Math.abs(x - GIFT.x) < 74 && y > 1012 && y < 1180) return present;
    return baubleUnder(x, y, 4) || (Math.hypot(x - STAR.x, y - STAR.y) < 66 ? star : null);
  };
  function touch(x, y) {
    const target = targetAt(x, y);
    if (target === present) return touchPresent(x);
    if (target === star) return touchStar();
    if (target) return ringBauble(target, 1);
    if (onTree(x, y) || y > 850) {
      ripples.push({ x, y, t: now });
      if (ripples.length > 5) ripples.shift();
      if (soundOn())
        [0, 1, 2].forEach((i) =>
          sounds.bell(
            sounds.scale[8 + Math.floor(random(0, 6))],
            0.13,
            (x - 432) / 432,
            's',
            audio.currentTime + i * 0.07,
          ),
        );
      if (!calm && onTree(x, y)) for (let i = 0; i < 12; i++) dust(x + random(-22, 22), y + random(-14, 14));
    }
  }

  /* ---------------------------------------------------------------- hands */
  const toScene = (e) => [
    view.x + (e.clientX - viewWidth / 2) / (view.s * zoom),
    view.y + (e.clientY - viewHeight / 2) / (view.s * zoom),
  ];
  let lastX = 0,
    lastY = 0,
    dragDistance = 0,
    earlyTouch = null;
  function pointerMoved(e) {
    const [x, y] = toScene(e),
      d = Math.hypot(x - lastX, y - lastY);
    pointer.x = x;
    pointer.y = y;
    if (d > 3) lastTouch = now;
    dragDistance += d;
    if (phase !== 'dark' && phase !== 'fading') {
      if (phase === 'waking' && pointer.down)
        for (let i = 0, n = Math.ceil(d / 40) || 1; i < n; i++)
          quicken(mix(x, lastX, i / n), mix(y, lastY, i / n), 85);
      if (!calm && dragDistance > 15 && onTree(x, y)) {
        dragDistance = 0;
        dust(x + random(-16, 16), y + random(-10, 14), 0.7);
      }
      if (pointer.down && d > 1) {
        const o = baubleUnder(x, y, -1);
        if (o && o !== pointer.on) ringBauble(o, clamp(d / 26, 0.35, 0.9), Math.sign(x - lastX) || 1);
        pointer.on = o;
      }
    }
    lastX = x;
    lastY = y;
  }
  stage.addEventListener('pointerdown', (e) => {
    if (paused) return;
    const [x, y] = toScene(e);
    lastX = pointer.x = x;
    lastY = pointer.y = y;
    if (pointer.s < 0.05) {
      pointer.sx = x;
      pointer.sy = y;
    }
    pointer.down = true;
    pointer.to = 1;
    lastTouch = now;
    pointer.on = baubleUnder(x, y, -1);
    if (phase === 'dark' || phase === 'fading') {
      if (ready) wake(x, y);
      else earlyTouch = [x, y];
    } else touch(x, y);
  });
  // One finger paints light instead of scrolling; two can still pinch to zoom
  stage.addEventListener('touchmove', (e) => e.touches.length === 1 && e.preventDefault(), {
    passive: false,
  });
  addEventListener('pointermove', (e) => {
    if (paused) return;
    if (e.pointerType === 'mouse') {
      pointer.to = Math.max(pointer.to, 0.8);
      pointer.hover = true;
    }
    if (pointer.down || pointer.hover) pointerMoved(e);
  });
  const releasePointer = (e) => {
    pointer.down = false;
    if (e.pointerType !== 'mouse') {
      pointer.to = 0;
      pointer.hover = false;
    }
  };
  addEventListener('pointerup', releasePointer);
  addEventListener('pointercancel', releasePointer);
  document.addEventListener('pointerleave', () => {
    pointer.to = 0;
    pointer.hover = false;
  });
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const q of ['pointerup', 'touchend', 'click'])
    addEventListener(q, (e) => {
      if ((phase !== 'dark' || earlyTouch) && !(e.target.closest && e.target.closest('#snd'))) startSound();
    });
  byId('go').addEventListener('click', () => {
    if (ready) {
      pointer.x = pointer.sx = 430;
      pointer.y = pointer.sy = 900;
      wake(430, 900);
    }
    startSound();
  }); // keyboard and screen readers
  byId('snd').addEventListener('click', () => {
    if (audible()) {
      muted = true;
      sounds.mute(true);
      if (mediaElement) mediaElement.pause();
    } else {
      muted = false;
      if (sounds) sounds.mute(false);
      startSound();
    }
    showMessage('hear', false);
    updateSoundLabel();
  });
  byId('pause').addEventListener('click', () => setPaused(!paused));
  byId('sup').addEventListener('click', midnight);
  byId('out').addEventListener('click', reset);
  const ringAnyBauble = () => ringBauble(baubles[Math.floor(Math.random() * baubles.length)], 0.9);
  // The keyboard and screen readers get a button for each thing a pointer can touch
  for (const [id, act] of [
    ['bauble', ringAnyBauble],
    ['topper', touchStar],
    ['present', () => touchPresent(GIFT.x)],
  ])
    byId(id).addEventListener('click', () => {
      if (paused) return;
      lastTouch = now;
      act();
    });
  addEventListener('keydown', (e) => {
    if (e.key === ' ' && [document.body, stage].includes(document.activeElement) && phase !== 'dark') {
      e.preventDefault();
      if (paused) return;
      lastTouch = now;
      ringAnyBauble();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!audio) return;
    if (document.hidden) {
      audio.suspend();
      if (mediaElement) mediaElement.pause();
    } else if (!muted) startSound();
  });

  /* ---------------------------------------------------------------- one frame */
  let averageGlow = 0;
  function stepScene(dt) {
    now += dt;
    for (let i = cues.length - 1; i >= 0; i--)
      if (now >= cues[i].t) {
        const { f, t } = cues[i];
        cues.splice(i, 1);
        f(now - t);
      } // Each cue gets how late it is, so that music can keep time
    const k = (r) => 1 - Math.exp(-dt * r);
    for (const q in goal) ease[q] += (goal[q] - ease[q]) * k(q === 'dim' ? 1.05 : 0.85);
    zoom += (zoomGoal - zoom) * k(0.16);
    giftShown += clamp(giftGoal - giftShown, -dt * 1.2, dt * 1.5);
    giftGlow += (0.07 * giftShown - giftGlow) * (1 - Math.exp(-dt * 0.75));
    pointer.s += (pointer.to - pointer.s) * k(pointer.to ? 5 : 1.6);
    pointer.sx += (pointer.x - pointer.sx) * k(11);
    pointer.sy += (pointer.y - pointer.sy) * k(11);
    // Every frame, since the present can appear under a mouse that is not moving
    const lit = phase !== 'dark' && phase !== 'fading',
      over = pointer.hover && lit ? targetAt(pointer.x, pointer.y) : null;
    stage.style.cursor = over ? 'pointer' : '';
    for (const o of [...baubles, star, present]) o.hover += ((o === over ? 1 : 0) - o.hover) * k(9);
    if (!calm) {
      const tx = Math.sin(now * 0.21) * 5,
        ty = Math.sin(now * 0.16 + 1) * 2.5; // A slow drift, independent of the pointer
      camera.x += (tx - camera.x) * k(1.8);
      camera.y += (ty - camera.y) * k(1.8);
    }
    if (phase === 'living') {
      livingTime += dt;
      const idle = now - lastTouch;
      if (!askingStillness && livingTime > 18 && now - lastHint > 40 && idle > 1.5) {
        lastHint = now;
        askingStillness = true;
        showMessage('still', true);
      }
      if (askingStillness) {
        const w = now - lastHint;
        if (w > 2.6 && idle > 2) midnight();
        else if (w > 9) {
          askingStillness = false;
          showMessage('still', false);
        }
      }
    } // the tree dims as they read it
    merryWords.step(dt);
    let sum = 0;
    for (const b of bulbs) {
      updateFade(b);
      let I = b.L * ease.dim;
      if (I > 0.002) {
        const slow = calm ? 0.03 : 0.11;
        let tw =
          1 +
          slow * Math.sin(now * b.w1 + b.p1) +
          slow * 0.9 * Math.sin(b.y * 0.012 + b.x * 0.005 - now * 0.55);
        b.sp = calm ? 0 : Math.pow(Math.max(0, Math.sin(now * b.w2 * 2 + b.p2)), 90);
        tw += b.sp * 0.9;
        I *= tw;
        if (pointer.s > 0.01) {
          const dx = b.x - pointer.sx,
            dy = b.y - pointer.sy,
            d2 = dx * dx + dy * dy;
          if (d2 < 40000) I += Math.exp(-d2 / 6200) * 0.85 * pointer.s * b.L;
        }
        for (const r of ripples) {
          const a = now - r.t,
            d = (Math.hypot(b.x - r.x, b.y - r.y) - a * (r.v || 430)) / (r.w || 42);
          if (d > -3 && d < 3) I += Math.exp(-d * d) * (r.a || 1) * Math.exp(-a) * b.L;
        }
        {
          const a = (now - sweepStart) / 4.4;
          if (a > 0 && a < 1) {
            const d = (b.x + (b.y - 600) * 0.16 - mix(-60, 930, a)) / 78;
            if (d > -3 && d < 3) I += Math.exp(-d * d) * 0.62 * b.L;
          }
        } // the sleigh's light, going by
        if (b.fl) {
          I += b.fl * 0.8 * b.L;
          b.fl *= Math.exp(-dt * 2.4);
          if (b.fl < 0.01) b.fl = 0;
        }
      } else {
        b.sp = 0;
        if (phase === 'dark' || phase === 'midnight') {
          if (pointer.s > 0.01) {
            const d2 = (b.x - pointer.sx) ** 2 + (b.y - pointer.sy) ** 2;
            I += Math.exp(-d2 / 3200) * 0.16 * pointer.s;
          }
          // Not inside the presents, where the wide glow reads as light moving under the paper
          if (phase === 'dark' && !calm && b.k !== 2)
            I += 0.07 * Math.pow(Math.max(0, Math.sin(now * b.w2 * 3 + b.p2)), 24);
        }
      }
      b.I = I;
      sum += I;
    }
    averageGlow += (sum / bulbs.length - averageGlow) * k(9);
    updateFade(star);
    star.fl = (star.fl || 0) * Math.exp(-dt * 1.1);
    star.I =
      star.L *
        mix(1, ease.dim, 0.8) *
        (1 + (calm ? 0 : 0.05 * Math.sin(now * 0.9) + 0.03 * Math.sin(now * 2.3))) +
      star.fl * 0.55 +
      star.hover * 0.22;
    while (ripples.length && now - ripples[0].t > 4) ripples.shift();
    while (swings.length && now - swings[0].t > 5) swings.shift();
    for (const o of baubles)
      if (o.fl) {
        o.fl *= Math.exp(-dt * 2.0);
        if (o.fl < 0.01) o.fl = 0;
        if (o.sg) {
          o.sg *= Math.exp(-dt * 1.45);
          if (o.sg < 0.01) o.sg = 0;
        }
      }
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.age += dt;
      if (m.age > m.life) {
        motes.splice(i, 1);
        continue;
      }
      if (m.ga) {
        const e = clamp(m.age / m.life);
        if (m.age < 0) continue;
        const q = m.R * Math.pow(1 - e, 1.35);
        m.th += dt * (2.4 + 6 * e);
        m.x = GIFT.x + Math.cos(m.th) * q;
        m.y = GIFT.y + 12 + Math.sin(m.th) * q * 0.24 - 34 * Math.sin(Math.PI * e);
      } else if (m.sw) {
        m.u += dt * m.sp * (1 + 0.5 * Math.max(0, m.u));
        if (m.u > 0 && m.u < m.end) {
          const e = m.u,
            y = 1008 - 938 * e * (1.12 - 0.12 * e),
            z = Math.sin(m.th),
            R = (treeHalfWidth(y) + 16) * m.rr * (0.8 + 0.2 * smoothstep(0, 0.14, e));
          m.th += dt * m.w0 * (1 - 0.25 * e);
          m.x = 425 + Math.cos(m.th) * R;
          m.y = y + z * R * (y - 800) * (y > 800 ? 0.00088 : 0.0005);
          m.in = smoothstep(0, 0.07, e);
          m.z = Math.sin(m.th);
        } else if (m.u >= m.end) {
          m.sw = 0;
          m.vx = -Math.sin(m.th) * 60 + random(-20, 20);
          m.vy = random(-60, -10);
          m.life = m.age + random(4, 8);
        } else m.x = -9999;
      } else {
        const t = now * 0.5 + m.p;
        m.vx += (Math.sin(t + m.y * 0.012) * (m.amb ? 5 : 9) - m.vx) * k(0.9);
        m.vy += ((m.amb ? 2.2 + 3 * Math.sin(t * 0.7) : 15 + 7 * Math.sin(t * 1.3)) - m.vy) * k(0.8);
        if (!calm) {
          m.x += m.vx * dt;
          m.y += m.vy * dt;
        }
        if (m.amb) {
          if (m.y > 1190) {
            m.y = 40;
            m.x = random(60, 800);
          }
          if (m.x < 30) m.x = 830;
          if (m.x > 840) m.x = 40;
        }
      }
    }
  }
  // The glow multiplies a bauble's own brightness, so silver and white ones need less of it to look as lit as red ones
  const hoverGlow = (o) => o.hover * (o.k === 's' || o.k === 'w' ? 0.07 : 0.18);
  function drawScene() {
    const U = (p, o) => {
      for (const q in o) {
        const l = p.u[q];
        if (l == null) continue;
        const v = o[q];
        Array.isArray(v) ? gl['uniform' + v.length + 'f'](l, ...v) : gl.uniform1f(l, v);
      }
    };
    // light field: how bright it is now, beside how bright it was in the photo
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(spriteArray);
    gl.useProgram(programs.field.p);
    gl.clearColor(0, 0, 0, 1);
    for (const [t, rad] of [
      [lightFields.wide, 96],
      [lightFields.core, 15],
    ]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
      gl.viewport(0, 0, t.w, t.h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(
        programs.field.u.uM,
        PHOTO_WIDTH / 2,
        PHOTO_HEIGHT / 2,
        2 / PHOTO_WIDTH,
        -2 / PHOTO_HEIGHT,
      );
      for (const b of bulbs) {
        const s = (t === lightFields.wide ? 0.35 + 0.5 * b.s : 1) * t.k;
        addSprite(b.x, b.y, rad, 0, b.I * s, s, 0, 0);
      }
      drawSprites();
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, stage.width, stage.height);
    const m = programs.main,
      z = view.s * zoom,
      upx = 1 / (z * pixelRatio);
    gl.useProgram(m.p);
    gl.bindVertexArray(sceneArray);
    for (const q in textureUnits) gl.uniform1i(m.u[q], textureUnits[q]);
    gl.uniform1i(m.u.tWide, lightFields.wide.unit);
    gl.uniform1i(m.u.tCore, lightFields.core.unit);
    const sw = new Float32Array(16);
    swings.forEach((s, i) => {
      if (i > 3) return;
      const a = now - s.t,
        g = s.a * Math.exp(-a * 0.95) * Math.sin(a * s.w) * smoothstep(5, 4, a);
      sw.set([s.o.x, s.o.y, s.o.r, g || 1e-5], i * 4);
    });
    gl.uniform4fv(m.u.uSw, sw);
    {
      const a = new Float32Array(24);
      // Hovering is a softer version of the glow of a ringing bauble
      baubles
        .map((o) => ({ ...o, glow: Math.max(o.sg || 0, hoverGlow(o)) }))
        .filter((o) => o.glow > 0.002)
        .sort((x, y) => y.glow - x.glow)
        .slice(0, 6)
        .forEach((o, i) => a.set([o.x, o.y, o.r, o.glow], i * 4));
      gl.uniform4fv(m.u.uSing, a);
    }
    U(m, {
      uRes: [stage.width, stage.height],
      uCam: [camera.x, camera.y],
      uView: [view.x, view.y, upx, 0],
      uGiftBox: GIFT.box,
      uGlow: (giftGlow + present.hover * 0.3) * giftShown,
      uPtr: [pointer.sx, pointer.sy, pointer.s],
      uT: now % 100,
      uAvg: averageGlow,
      uStar: star.I,
      uMoon: ease.moon * 0.15,
      uGift: giftShown,
      uExpo: ease.expo,
    });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // light in the air
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    gl.useProgram(programs.spark.p);
    gl.bindVertexArray(spriteArray);
    U(programs.spark, { uM: [view.x, view.y, (2 * z) / viewWidth, (2 * z) / viewHeight], uT: now });
    const px = (o) => o.x + camera.x * (o.d - 0.25),
      py = (o) => o.y + camera.y * (o.d - 0.25);
    for (const b of bulbs) {
      const I = b.I;
      if (I < 0.015) continue;
      const c = Math.min(1, I),
        box = b.k === 2,
        g = b.k === 1 ? 0.35 : box ? 0.42 : 1,
        s = Math.min(I, 2.6) * g;
      const r = (box ? 34 : 17 + 11 * b.s) * (0.75 + 0.35 * Math.min(I, 2)) + b.sp * 9;
      addSprite(
        px(b),
        py(b),
        r,
        0,
        s * 0.54,
        s * mix(0.26, 0.43 + b.hue, c),
        s * mix(0.07, box ? 0.13 : 0.26 + b.hue, c),
        clamp(b.sp * 1.1 + Math.max(0, I - 1.35) * 0.5),
      );
    }
    for (const o of baubles)
      if (o.sg) {
        const g = o.sg,
          x = px(o),
          y = py(o),
          hx = x - o.r * 0.28,
          hy = y - o.r * 0.32;
        addSprite(hx, hy, Math.max(16, o.r) * (1.8 + 2.6 * g), 0, g * 1.1, g * 0.96, g * 0.7, 2.4);
        addSprite(x, y, Math.max(16, o.r) * 4.4, 0, g * 0.2, g * 0.125, g * 0.05, 0);
      } // Glow around a bauble whose note is ringing
    for (const o of baubles) {
      // A small glint on each bauble, which moves with the pointer
      if (o.k === 'f') continue;
      const dx = pointer.sx - o.x,
        dy = pointer.sy - o.y,
        d = Math.hypot(dx, dy) + 1,
        near = Math.exp((-d * d) / 26000) * pointer.s,
        lit = averageGlow * 0.35 + 0.06 * Math.min(1, ease.moon),
        a = (near * 0.8 + o.fl * 1.3 + 0.1) * lit * 2.2,
        q = Math.min(0.62, d / 240) * pointer.s;
      const gx = mix(-0.36, (dx / d) * q, pointer.s),
        gy = mix(-0.4, (dy / d) * q, pointer.s);
      addSprite(
        px(o) + gx * o.r,
        py(o) + gy * o.r,
        o.r * (0.55 + 0.5 * o.fl),
        0,
        a * 0.8,
        a * 0.66,
        a * 0.48,
        o.fl,
      );
      if (o.fl > 0.03)
        addSprite(
          px(o),
          py(o),
          o.r * 2.7,
          0,
          o.fl * 0.3 * averageGlow,
          o.fl * 0.19 * averageGlow,
          o.fl * 0.09 * averageGlow,
          0,
        );
    }
    {
      const I = star.I;
      if (I > 0.01) {
        const x = px({ ...STAR, d: 0.5 }),
          y = py({ ...STAR, d: 0.5 }),
          o = Math.max(0, I - 1);
        addSprite(x, y, 210 + 120 * o, 2, I * 0.3, I * 0.195, I * 0.085, calm ? 0 : 0.8 + o);
        addSprite(x, y, 420, 2, I * 0.085, I * 0.05, I * 0.02, 0);
      }
    }
    if (giftGlow > 0.01 && giftShown > 0.1)
      addSprite(
        GIFT.x + camera.x * 0.5,
        GIFT.y - 8 + camera.y * 0.5,
        280,
        2,
        giftGlow * 0.24,
        giftGlow * 0.155,
        giftGlow * 0.07,
        0.7,
      );
    for (const m of motes) {
      if (m.x < -999) continue;
      const f = clamp(m.age * 3) * (m.in === undefined ? 1 : m.in) * Math.min(1, (m.life - m.age) * 0.8),
        gl_ = Math.pow(Math.abs(Math.sin(now * m.w * 0.5 + m.p)), 5),
        in_ = Math.abs(m.x - 425) < treeHalfWidth(m.y) && m.y < 1090;
      if (m.z < 0 && !m.amb && in_) continue;
      const near = m.amb
          ? clamp(
              averageGlow * 1.1 +
                pointer.s * Math.exp(-((m.x - pointer.sx) ** 2 + (m.y - pointer.sy) ** 2) / 22000) +
                0.05,
            ) *
            Math.exp(-(((m.x - 425) / 360) ** 2)) *
            0.75
          : 1,
        a = m.a * f * near * (m.sw || m.ga ? 0.55 + 0.9 * gl_ : 0.22 + 1.1 * gl_),
        d = m.amb ? 0.3 : 0.6 + 0.2 * m.z;
      addSprite(
        m.x + camera.x * d,
        m.y + camera.y * d,
        m.r * (m.sw ? 1.35 : 1) * (1 + 0.35 * m.z) * (1.3 + gl_),
        1,
        a,
        a * 0.74,
        a * 0.38,
        0,
      );
      if (gl_ > (m.sw || m.ga ? 0.3 : 0.75) && !m.amb)
        addSprite(
          m.x + camera.x * d,
          m.y + camera.y * d,
          m.r * 7,
          0,
          a * 0.3,
          a * 0.19,
          a * 0.08,
          Math.max(0, gl_ - 0.75) * 2,
        );
    }
    if (spriteCount) drawSprites();
    gl.disable(gl.BLEND);
    merryWords.draw();
  }

  /* ---------------------------------------------------------------- begin */
  let lastFrame = 0,
    slowTime = 0,
    frameCount = 0;
  // Saves power on fast screens by drawing on every second refresh at 120 Hz. Under 10 ms, so a 60, 75 or 90 Hz screen
  // still draws on every one, with no uneven steps
  const MIN_FRAME_MS = 10;
  function loop(t) {
    requestAnimationFrame(loop);
    if (!ready || paused || document.hidden) {
      lastFrame = t;
      return;
    }
    if (t - lastFrame < MIN_FRAME_MS) return;
    const raw = (t - lastFrame) / 1000;
    lastFrame = t;
    stepScene(clamp(raw, 0, 0.05));
    drawScene();
    if (raw < 0.2) {
      slowTime += raw;
      if (++frameCount === 70) {
        const a = slowTime / frameCount;
        frameCount = slowTime = 0;
        if (a > 0.037 && maxPixelRatio > 1) {
          maxPixelRatio = Math.max(1, Math.min(maxPixelRatio, devicePixelRatio || 1) - 0.4);
          layout();
        }
      }
    }
  }
  const loadImage = (n, src) =>
    new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => {
        images[n] = i;
        ok();
      };
      i.onerror = no;
      i.src = src;
    });
  layout();
  Promise.all(Object.entries(plates.img).map(([k, v]) => loadImage(k, v)))
    .then(() => {
      if (!initGL()) throw new Error('no webgl2');
      ready = true;
      drawScene();
      stage.classList.add('up');
      requestAnimationFrame(loop);
      if (earlyTouch) wake(...earlyTouch);
      window.crowds.room();
      window.crowds.hiss();
      setTimeout(() => window.crowds.jingles(), 250);
      setTimeout(() => window.crowds.shimmer(), 600); // Built now, while the room is dark, so the animation does not stutter later
    })
    .catch((e) => {
      // very old browsers: the photo itself, softly
      console.warn('Showing the still photo:', e && e.message);
      byId('go').hidden = true;
      byId('open').querySelector('b').textContent = 'Merry Christmas';
      byId('ask').textContent = '';
      const s = document.createElement('div');
      s.setAttribute('role', 'img');
      s.setAttribute(
        'aria-label',
        'A photograph of a lit Christmas tree with red and silver baubles, presents underneath.',
      );
      s.style.cssText =
        'position:fixed;inset:0;background:url(' + plates.img.tPhoto + ') center 60%/contain no-repeat';
      stage.replaceWith(s);
    });
  stage.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    ready = false;
  });
  stage.addEventListener('webglcontextrestored', () => {
    textureUnits = {};
    ready = initGL();
  });
}
