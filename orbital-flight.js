// The stage is progressive enhancement. The original sections work without WebGL.
(() => {
  const intro = document.querySelector('#home');
  const release = document.querySelector('#latest');
  const header = document.querySelector('.site-header');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!intro || !release || !header || motion.matches) return;

  const cover = release.querySelector('.official-cover img');
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) { console.warn("Orbital stage: WebGL is unavailable"); return; }

  const vertexSource = `
    precision mediump float;
    attribute vec3 position, normal;
    attribute vec2 uv;
    uniform vec3 eye, right, up, forward;
    uniform vec3 origin, axisX, axisY, axisZ;
    uniform vec2 projection;
    uniform float pixelRatio, mode;
    varying vec3 point, surface;
    varying vec2 texCoord;
    varying float distanceToEye;
    void main() {
      point = origin + axisX * position.x + axisY * position.y + axisZ * position.z;
      surface = normalize(axisX * normal.x + axisY * normal.y + axisZ * normal.z);
      texCoord = uv;
      vec3 delta = point - eye;
      distanceToEye = dot(forward, delta);
      gl_Position = vec4(
        dot(right, delta) * projection.x,
        dot(up, delta) * projection.y,
        distanceToEye * 1.0025 - 0.241,
        distanceToEye
      );
      if (mode > 1.5 && mode < 2.5) {
        gl_PointSize = pixelRatio * (0.65 + uv.x * 1.6);
      }
    }`;
  const fragmentSource = `
    precision mediump float;
    uniform vec3 eye, color, keyLight, releaseLight;
    uniform float mode, strength, artwork, keyPower, releasePower;
    uniform sampler2D coverMap;
    varying vec3 point, surface;
    varying vec2 texCoord;
    varying float distanceToEye;
    void main() {
      if (mode > 4.5) {
        float edge = 1.0 - smoothstep(0.0, 1.0, abs(texCoord.x - 0.5) * 2.0);
        float density = edge * edge * (0.15 + 0.85 * texCoord.y);
        gl_FragColor = vec4(color, strength * density);
      } else if (mode > 3.5) {
        float rail = pow(max(0.0, 1.0 - abs(texCoord.x - 0.5) * 2.0), 1.7);
        gl_FragColor = vec4(mix(color * 0.22, color, rail), strength);
      } else if (mode > 2.5) {
        // A suspended light source. Depth testing lets the foreground eclipse it.
        vec2 d = (texCoord - 0.5) * 2.0;
        float falloff = 1.0 - smoothstep(0.06, 1.0, length(d));
        float halo = exp(-5.6 * dot(d, d)) * 0.22;
        float streak = exp(-abs(d.y + d.x * 0.15) * 68.0 - abs(d.x) * 3.4) * 0.46;
        float core = exp(-180.0 * dot(d, d)) * 0.80;
        gl_FragColor = vec4(mix(color, vec3(0.88, 0.93, 1.0), core),
          strength * falloff * (halo + streak + core));
      } else if (mode > 1.5) {
        float glow = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(color, strength * glow * (0.3 + texCoord.x * 0.7));
      } else if (mode > 0.5) {
        vec2 edge = min(texCoord, 1.0 - texCoord);
        float rim = 1.0 - smoothstep(0.001, 0.012, min(edge.x, edge.y));
        vec3 print = texture2D(coverMap, vec2(texCoord.x, 1.0 - texCoord.y)).rgb;
        float sweep = smoothstep(0.52, 0.78, texCoord.x + artwork * 0.85);
        vec3 glass = vec3(0.055, 0.032, 0.125) * (0.45 + 0.55 * texCoord.x);
        vec3 ink = mix(glass, print, artwork * mix(0.64, 1.0, sweep));
        float edgeLight = mix(0.84, 0.24, artwork);
        gl_FragColor = vec4(mix(ink, vec3(0.62, 0.40, 1.0), rim * edgeLight), strength);
      } else {
        vec3 n = normalize(surface);
        vec3 viewDirection = normalize(eye - point);
        vec3 cool = normalize(vec3(-0.48, 0.72, 0.52));
        vec3 keyVector = keyLight - point;
        vec3 releaseVector = releaseLight - point;
        vec3 local = normalize(keyVector);
        vec3 violet = normalize(releaseVector);
        float diffuse = max(0.0, dot(n, cool));
        float metal = pow(max(0.0, dot(n, normalize(viewDirection + cool))), 35.0);
        float rim = pow(1.0 - max(0.0, dot(n, viewDirection)), 3.6);
        float keySpec = pow(max(0.0, dot(n, normalize(viewDirection + local))), 24.0);
        float key = keyPower / (1.0 + dot(keyVector, keyVector) * 0.29);
        float purple = pow(max(0.0, dot(n, normalize(viewDirection + violet))), 12.0);
        float bounce = releasePower / (1.0 + dot(releaseVector, releaseVector) * 0.35);
        float ribs = 0.80 + 0.20 * cos(texCoord.y * 50.27);
        float tracing = pow(max(0.0, cos(texCoord.y * 6.283 - 0.6)), 24.0)
          * (0.18 + 0.82 * diffuse);
        vec3 lit = color * (0.16 + 0.42 * diffuse + 0.28 * rim);
        lit += vec3(0.53, 0.65, 0.96) * (metal * 0.48 + keySpec * key + tracing * (0.12 + 0.26 * key));
        lit += vec3(0.42, 0.16, 0.92) * bounce * (purple + 0.18 * max(0.0, dot(n, violet)));
        gl_FragColor = vec4(lit * ribs, strength);
      }
    }`;

  function programForStage() {
    const shaders = [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]
      .map(([type, source]) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return shader;
      });
    const program = gl.createProgram();
    shaders.forEach(shader => gl.attachShader(program, shader));
    gl.linkProgram(program);
    shaders.forEach(shader => gl.deleteShader(shader));
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn("Orbital stage:", gl.getProgramInfoLog(program));
      return null;
    }
    return program;
  }

  const program = programForStage();
  if (!program) return;
  gl.useProgram(program);
  const uniforms = Object.fromEntries([
    'eye', 'right', 'up', 'forward', 'origin', 'axisX', 'axisY', 'axisZ',
    'projection', 'pixelRatio', 'mode', 'color', 'strength', 'artwork', 'coverMap',
    'keyLight', 'releaseLight', 'keyPower', 'releasePower',
  ].map(name => [name, gl.getUniformLocation(program, name)]));
  const attributes = ['position', 'normal', 'uv'].map(name => gl.getAttribLocation(program, name));
  attributes.forEach(attribute => gl.enableVertexAttribArray(attribute));

  const TAU = Math.PI * 2;
  const clamp = value => Math.min(1, Math.max(0, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (start, end, value) => {
    const t = clamp((value - start) / (end - start));
    return t * t * (3 - 2 * t);
  };
  const scale = (a, s) => a.map(x => x * s);
  const add = (a, b) => a.map((x, i) => x + b[i]);
  const blend = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
  const unit = a => scale(a, 1 / Math.hypot(...a));
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];

  function buffer(vertices, indices, primitive = gl.TRIANGLES) {
    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    const indexBuffer = indices && gl.createBuffer();
    if (indexBuffer) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    }
    return { vertexBuffer, indexBuffer, size: indices?.length ?? vertices.length / 8, primitive };
  }

  function torus(tube, thickness = tube) {
    const vertices = [];
    const indices = [];
    const length = 112;
    const width = 20;
    for (let i = 0; i <= length; i++) {
      const a = i / length * TAU;
      const x = Math.cos(a);
      const y = Math.sin(a);
      for (let j = 0; j <= width; j++) {
        const b = j / width * TAU;
        const r = 1 + tube * Math.cos(b);
        const n = unit([x * Math.cos(b), y * Math.cos(b), Math.sin(b) * tube / thickness]);
        vertices.push(x * r, y * r, thickness * Math.sin(b), ...n, i / length, j / width);
        if (i < length && j < width) {
          const p = i * (width + 1) + j;
          const q = p + width + 1;
          indices.push(p, q, p + 1, p + 1, q, q + 1);
        }
      }
    }
    return buffer(vertices, indices);
  }

  const bigRing = torus(0.031);
  const thinRing = torus(0.007);
  const chromeBand = torus(0.105, 0.044);
  const glassBand = torus(0.117, 0.054);
  const frame = buffer([
    -0.5, -0.5, 0, 0, 0, 1, 0, 0,
     0.5, -0.5, 0, 0, 0, 1, 1, 0,
    -0.5,  0.5, 0, 0, 0, 1, 0, 1,
     0.5,  0.5, 0, 0, 0, 1, 1, 1,
  ], [0, 1, 2, 2, 1, 3]);
  const beam = buffer([
    -0.62, -0.5, 0, 0, 0, 1, 0, 0,
     0.62, -0.5, 0, 0, 0, 1, 1, 0,
    -0.034, 0.5, 0, 0, 0, 1, 0, 1,
     0.034, 0.5, 0, 0, 0, 1, 1, 1,
  ], [0, 1, 2, 2, 1, 3]);

  function ribbon(points, thickness) {
    const vertices = [];
    const indices = [];
    points.forEach(([x, y, z], i) => {
      const u = i / (points.length - 1);
      vertices.push(x, y - thickness, z, 0, 0, 1, u, 0,
        x, y + thickness, z, 0, 0, 1, u, 1);
      if (i > 0) {
        const k = 2 * i;
        indices.push(k - 2, k, k - 1, k - 1, k, k + 1);
      }
    });
    return buffer(vertices, indices);
  }
  const soundwave = Array.from({ length: 57 }, (_, i) => {
    const x = i / 56 * 16 - 8;
    return [x, 0.66 * Math.sin(x * 0.72), 0.41 * Math.sin(x * 0.56)];
  });
  const wave = ribbon(soundwave, 0.059);
  const thread = ribbon(soundwave, 0.015);

  let seed = 17046;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const starVertices = [];
  for (let i = 0; i < 760; i++) {
    const distant = i < 650;
    const depth = distant ? -24 - 63 * random() : 5 - 29 * random();
    starVertices.push((random() - 0.5) * (distant ? 110 : 27),
      (random() - 0.5) * (distant ? 65 : 15), depth,
      0, 0, 1, random() ** 2, 0);
  }
  const stars = buffer(starVertices, null, gl.POINTS);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
    new Uint8Array([12, 9, 24, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.uniform1i(uniforms.coverMap, 0);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  // Keep independent alpha for compositing over the original art.
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // Wait for the official cover before taking the static release out of flow.
  function start() {
    if (!cover.naturalWidth || motion.matches) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cover);
    mountStage();
  }

  function mountStage() {
    const track = document.createElement('div');
    track.className = 'orbital-flight';
    const stage = document.createElement('div');
    stage.className = 'orbital-stage';
    const world = document.createElement('div');
    world.className = 'orbital-world';
    world.setAttribute('aria-hidden', 'true');
    const art = document.createElement('div');
    art.className = 'orbital-art';
    const shade = document.createElement('div');
    shade.className = 'orbital-shade';
    canvas.className = 'orbital-canvas';
    for (const layer of [art, canvas, shade]) layer.setAttribute('aria-hidden', 'true');

    const placements = [[intro, 'orbital-intro'], [release, 'orbital-release']];
    const markers = placements.map(([section, className]) => {
      const marker = document.createElement('span');
      marker.className = 'orbital-point';
      marker.id = section.id;
      section.id = className;
      section.classList.add(className);
      return marker;
    });
    const oldCopy = release.querySelector('.latest-copy');
    const newCopy = oldCopy.cloneNode(false);
    const kicker = oldCopy.querySelector('.kicker').cloneNode(true);
    const title = document.createElement('h2');
    title.textContent = 'DARKAI / ALIVE';
    const artist = document.createElement('p');
    artist.className = 'release-artist';
    artist.textContent = 'MIOKASTA';
    const listen = oldCopy.querySelector('a').cloneNode(true);
    listen.textContent = 'Listen now ↗';
    newCopy.append(kicker, title, artist, listen);
    oldCopy.replaceWith(newCopy);

    intro.before(track);
    world.append(art, canvas, shade);
    document.body.prepend(world);
    stage.append(intro, release);
    track.append(...markers, stage);
    const chapters = ['music', 'remixes', 'videos', 'about', 'community', 'booking']
      .map(id => document.getElementById(id))
      .filter(Boolean);
    const galleryArtwork = [...document.querySelectorAll('#music .release-cover img')].slice(0, 3);
    const galleryTextures = galleryArtwork.map(img => {
      const map = gl.createTexture();
      function loadArtwork() {
        if (!img.naturalWidth) return;
        gl.bindTexture(gl.TEXTURE_2D, map);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.bindTexture(gl.TEXTURE_2D, texture);
      }
      if (img.complete) loadArtwork();
      else img.addEventListener('load', loadArtwork, { once: true });
      return map;
    });
    const bookingWordmark = document.querySelector('.booking-wordmark');
    const liveSection = document.getElementById('videos');
    const aboutSection = document.getElementById('about');
    const portraitGallery = aboutSection?.querySelector('.about-gallery');
    const liveLooks = {
      void: { color: [0.69, 0.77, 0.92], width: 0.75, sweep: 0.58, power: 0.24 },
      pulse: { color: [0.55, 0.39, 1], width: 1.55, sweep: 1.4, power: 0.43 },
      eclipse: { color: [0.99, 0.73, 0.48], width: 0.95, sweep: 0.25, power: 0.22 },
    };
    let liveLook = { ...liveLooks.void };
    document.body.classList.add('orbital-active');
    // Restore the static page if the renderer becomes unavailable mid-session.
    function restore() {
      cancelAnimationFrame(raf);
      clearTimeout(ambientTimer);
      for (const [section, name] of placements) {
        section.classList.remove(name);
        section.removeAttribute('inert');
        section.style.removeProperty('opacity');
        section.id = name === 'orbital-intro' ? 'home' : 'latest';
        track.before(section);
      }
      newCopy.replaceWith(oldCopy);
      track.remove();
      world.remove();
      document.body.classList.remove('orbital-active');
      bookingWordmark?.removeAttribute('style');
      liveSection?.style.removeProperty('--stage-exit');
      aboutSection?.style.removeProperty('--portrait-reveal');
      portraitGallery?.removeEventListener('pointermove', lightPortrait);
      portraitGallery?.removeEventListener('pointerdown', lightPortrait);
      portraitGallery?.removeEventListener('pointerleave', resetPortraitLight);
      portraitGallery?.removeEventListener('pointercancel', resetPortraitLight);
      resetPortraitLight();
      bookingWordmark?.removeEventListener('pointermove', lightSignature);
      bookingWordmark?.removeEventListener('pointerleave', resetSignatureLight);
      bookingWordmark?.removeEventListener('pointerup', pulseSignature);
      chapters.forEach(section => {
        section.style.removeProperty('--chapter-y');
        section.style.removeProperty('--chapter-alpha');
        section.style.removeProperty('--chapter-heading');
      });
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', sizeStage);
      window.removeEventListener('pointermove', aim);
      document.removeEventListener('visibilitychange', schedule);
      motion.removeEventListener('change', motionChanged);
    }

    function motionChanged() {
      if (motion.matches) restore();
    }
    let raf = 0;
    let ambientTimer = 0;
    let width = 1;
    let height = 1;
    let ratio = 1;
    let headerHeight = 0;
    let aimX = 0;
    let aimY = 0;
    let glanceX = 0;
    let glanceY = 0;
    const fov = 1.96;
    const center = [-0.15, 0.08, -11.4];

    function draw(mesh, origin, axes, color, strength, mode = 0) {
      if (strength < 0.006) return;
      gl.uniform3fv(uniforms.origin, origin);
      gl.uniform3fv(uniforms.axisX, axes[0]);
      gl.uniform3fv(uniforms.axisY, axes[1]);
      gl.uniform3fv(uniforms.axisZ, axes[2]);
      gl.uniform3fv(uniforms.color, color);
      gl.uniform1f(uniforms.strength, strength);
      gl.uniform1f(uniforms.mode, mode);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertexBuffer);
      gl.vertexAttribPointer(attributes[0], 3, gl.FLOAT, false, 32, 0);
      gl.vertexAttribPointer(attributes[1], 3, gl.FLOAT, false, 32, 12);
      gl.vertexAttribPointer(attributes[2], 2, gl.FLOAT, false, 32, 24);
      if (mesh.indexBuffer) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer);
        gl.drawElements(mesh.primitive, mesh.size, gl.UNSIGNED_SHORT, 0);
      } else {
        gl.drawArrays(mesh.primitive, 0, mesh.size);
      }
    }

    const basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    function ring(mesh, origin, radius, pitch, yaw, color, strength, bank = 0, heightScale = 1) {
      const a = Math.cos(pitch);
      const b = Math.sin(pitch);
      const c = Math.cos(yaw);
      const d = Math.sin(yaw);
      const x = [c, 0, -d];
      const y = [b * d, a, b * c];
      const leanX = add(scale(x, Math.cos(bank)), scale(y, Math.sin(bank)));
      const leanY = add(scale(y, Math.cos(bank)), scale(x, -Math.sin(bank)));
      draw(mesh, origin, [scale(leanX, radius), scale(leanY, radius * heightScale), scale(cross(x, y), radius)],
        color, strength);
    }

    function sizeStage() {
      headerHeight = header.getBoundingClientRect().height;
      track.style.setProperty('--orbital-width', document.documentElement.clientWidth + 'px');
      track.style.setProperty('--header', headerHeight + 'px');
      world.style.setProperty('--header', headerHeight + 'px');
      width = stage.clientWidth;
      height = stage.clientHeight;
      ratio = Math.min(devicePixelRatio || 1, width < 701 ? 1.65 : 1.75);
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      gl.viewport(0, 0, canvas.width, canvas.height);
      schedule();
    }

    function aim(event) {
      if (event.pointerType !== 'mouse') return;
      aimX = clamp(event.clientX / width) - 0.5;
      aimY = 0.5 - clamp((event.clientY - headerHeight) / height);
      schedule();
    }

    function lightPortrait(event) {
      const rect = portraitGallery.getBoundingClientRect();
      portraitGallery.style.setProperty('--portrait-x', (clamp((event.clientX - rect.left) / rect.width) * 100) + '%');
      portraitGallery.style.setProperty('--portrait-y', (clamp((event.clientY - rect.top) / rect.height) * 100) + '%');
    }

    function resetPortraitLight() {
      portraitGallery?.style.removeProperty('--portrait-x');
      portraitGallery?.style.removeProperty('--portrait-y');
    }

    function lightSignature(event) {
      const rect = bookingWordmark.getBoundingClientRect();
      bookingWordmark.style.setProperty('--shine-x', (clamp((event.clientX - rect.left) / rect.width) * 100) + '%');
    }

    function resetSignatureLight() {
      bookingWordmark.style.removeProperty('--shine-x');
    }

    let signaturePulse = -Infinity;
    function pulseSignature(event) {
      lightSignature(event);
      signaturePulse = performance.now();
      schedule();
    }

    function followChapters(distance) {
      if (distance <= 0) return 0;
      let last = 0;
      let chapter = chapters.length;
      let located = false;
      const pageEnd = distance + document.documentElement.scrollHeight - innerHeight - scrollY;
      const reserved = Math.min(height * 0.24, pageEnd / Math.max(1, 2 * chapters.length));
      const chapterRects = chapters.map(section => section.getBoundingClientRect());
      chapters.forEach((section, i) => {
        const { top, bottom } = chapterRects[i];
        if (bottom > headerHeight - height * 0.2 && top < headerHeight + height * 1.35) {
          const arriving = ease(0.21, 1.05, (top - headerHeight) / height);
          const leaving = 1 - ease(-0.12, 0.55, (bottom - headerHeight) / height);
          section.style.setProperty('--chapter-y', (25 * arriving - 17 * leaving) + 'px');
          section.style.setProperty('--chapter-alpha', (1 - 0.33 * arriving - 0.27 * leaving));
          section.style.setProperty('--chapter-heading', (16 * arriving - 13 * leaving) + 'px');
        }
        if (located) return;
        const center = top - headerHeight - height * (i === chapters.length - 1 ? 0.62 : 0.35);
        const remaining = chapters.length - i - 1;
        const limit = pageEnd - remaining * reserved;
        const stop = remaining ? Math.max(last + 1, Math.min(limit, distance + center)) : pageEnd;
        if (distance <= stop) {
          chapter = i + clamp((distance - last) / (stop - last));
          located = true;
        }
        last = stop;
      });
      return chapter;
    }

    const chapterPalette = [
      [0.36, 0.36, 0.78], [0.29, 0.34, 0.85], [0.49, 0.27, 0.89],
      [0.27, 0.50, 0.96], [0.45, 0.46, 0.77], [0.42, 0.32, 0.84], [0.48, 0.42, 0.91],
    ];
    const zoneSpacing = 11.8;
    function renderChapters(chapter, time, mobile, right, up, forward, segmentsVisible) {
      if (segmentsVisible < 0.01) return;
      const scaleX = mobile ? 0.63 : 1;
      const beat = time * 0.00027;
      const current = Math.min(Math.floor(chapter), chapterPalette.length - 1);
      const tint = blend(chapterPalette[current], chapterPalette[Math.min(current + 1, 6)],
        chapter - current);
      const visibility = n => segmentsVisible * (1 - ease(0.55, 1.4, Math.abs(chapter - n)));
      const zoneZ = n => -14.1 - n * zoneSpacing;
      const axes = [[scaleX, 0, 0], basis[1], basis[2]];
      const flare = [scale(right, 4.9), scale(up, 3.7), forward];
      const activeLight = [1.7 * Math.cos(chapter * 1.65), 0.8, zoneZ(chapter) + 2];
      gl.uniform3fv(uniforms.releaseLight, activeLight);
      gl.uniform1f(uniforms.releasePower, 0.57);

      const record = visibility(1);
      const recordZ = zoneZ(1);
      const discover = ease(0.07, 0.38, chapter) * (1 - ease(0.91, 1.37, chapter));
      if (discover > 0.01) {
        galleryTextures.forEach((map, i) => {
          if (!galleryArtwork[i].naturalWidth) return;
          const x = (1.9 + (i - 1) * 3.45) * scaleX;
          const yaw = (i - 1) * -0.49;
          const size = i === 1 ? 3.15 : 2.55;
          const face = [[size * Math.cos(yaw), 0, size * Math.sin(yaw)], [0, size, 0], basis[2]];
          gl.bindTexture(gl.TEXTURE_2D, map);
          gl.uniform1f(uniforms.artwork, 1);
          const depth = i === 0 ? -19.1 : i === 1 ? -16.0 : -22.4;
          draw(frame, [x, 0.85 + i * 0.16, depth], face, tint, discover, 1);
        });
        gl.bindTexture(gl.TEXTURE_2D, texture);
      }
      const bend = ease(1.04, 1.84, chapter);
      const recordAxis = [mix(2.75, 0.7, bend) * scaleX, mix(-0.57, -0.97, bend), recordZ - 5.1 * bend];
      const ringHeight = mix(1, 0.32, bend);
      const recordPitch = mix(0.78, 0.42, bend);
      ring(bigRing, recordAxis, 3.42 + bend * 0.5, recordPitch, -0.59, tint, 0.8 * record, 0, ringHeight);
      ring(thinRing, recordAxis, 3.68 + bend * 0.55, recordPitch, -0.59, tint, record, 0, ringHeight);
      ring(thinRing, [-2.35 * scaleX, 1.76 - 1.7 * bend, recordZ - 2.8 - 3.2 * bend],
        3.20, -0.84, 0.57, tint, 0.73 * record, 0, ringHeight);
      const remix = visibility(2);
      const rise = ease(2.24, 3.10, chapter);
      const waveAxes = [axes[0], [0, mix(1, 0.40, rise), rise * 0.42], axes[2]];
      const descend = ease(1.12, 1.46, chapter) * (1 - ease(1.81, 2.02, chapter));
      for (const [y, offset, color] of [[-2.8, 0, [0.69, 0.72, 1]], [-6.7, -2.1, [0.56, 0.39, 0.93]]]) {
        const z = zoneZ(2) + 8.8 + offset;
        draw(wave, [0, y, z], waveAxes, color, descend, 4);
        draw(thread, [0, y + 0.19, z - 0.10], waveAxes, [0.85, 0.88, 1], descend * 0.86, 4);
      }
      for (let i = 0; i < 4 && remix > 0.01; i++) {
        const offset = Math.sin(beat * 1.5 + i * 0.82) * 0.11;
        const y = mix(-1.60 + i * 0.48, 1.84 + i * 0.34, rise) + offset;
        const z = mix(zoneZ(2) - i * 1.15, zoneZ(3) + 2.1 - i * 0.55, rise);
        draw(wave, [0, y, z], waveAxes, tint, remix * 0.72, 4);
        draw(thread, [0, y + 0.14, z + 0.04], waveAxes, [0.55, 0.64, 0.96], remix * 0.70, 4);
      }
      const portrait = visibility(4);
      ring(bigRing, [2.4 * scaleX, 0.29, zoneZ(4)], 3.07, 0.8, -0.46, tint, 0.67 * portrait);
      ring(thinRing, [2.4 * scaleX, 0.29, zoneZ(4)], 3.29, 0.8, -0.46, tint, portrait);

      const booking = visibility(6);
      const closing = ease(5.18, 6.00, chapter);
      const signature = [0, mobile ? 0.20 : 0.08, zoneZ(6)];
      const silver = blend(tint, [0.66, 0.69, 0.87], closing * 0.68);
      ring(thinRing, signature, mix(4.2, 3.7, closing), mix(0.4, 0.08, closing),
        -0.28, silver, booking * 0.61);
      ring(thinRing, signature, mix(4.9, 3.86, closing), mix(-0.59, -0.16, closing),
        mix(0.62, 0.25, closing), silver, booking);
      const ripple = clamp((time - signaturePulse) / 850);
      ring(thinRing, signature, mix(3.6, 6.2, ripple), .12, -.13,
        [0.81, 0.85, 0.98], booking * (1 - ripple) * 0.9);

      gl.depthMask(false);
      const live = visibility(3);
      const cue = ease(2.53, 3.04, chapter) * (1 - 0.68 * ease(3.18, 4, chapter));
      const targetLook = liveLooks[liveSection?.dataset.lighting] ?? liveLooks.void;
      liveLook.color = blend(liveLook.color, targetLook.color, 0.12);
      liveLook.width = mix(liveLook.width, targetLook.width, 0.12);
      liveLook.sweep = mix(liveLook.sweep, targetLook.sweep, 0.12);
      liveLook.power = mix(liveLook.power, targetLook.power, 0.12);
      draw(thread, [0, 3.08, zoneZ(3)], [[scaleX, 0, 0], [0, 0.12, 0], [0, 0, 0.3]],
        [0.68, 0.75, 0.89], 0.54 * live * cue, 4);
      for (let i = 0; i < 5 && live > 0.01; i++) {
        const x = (i - 2) * 1.62 * scaleX;
        const stageTilt = (Math.sin(beat + i * 0.73) * liveLook.sweep + glanceX * 1.2) * cue + x * 0.38;
        const top = [x, 3.1, zoneZ(3)];
        const lightColor = i % 2 ? liveLook.color : blend(liveLook.color, [0.40, 0.58, 0.94], 0.36);
        const ignition = ease(2.50 + i * 0.065, 2.78 + i * 0.065, chapter);
        draw(beam, add(top, [stageTilt / 2, -2.6, 0]),
          [[liveLook.width * scaleX, 0, 0], [-stageTilt, 5.2, 0], basis[2]],
          lightColor, liveLook.power * live * ignition * (0.33 + 0.67 * cue), 5);
        draw(frame, top, [scale(right, 1.35), scale(up, 0.65), forward], lightColor, 0.64 * live * ignition, 3);
      }
      draw(frame, [2.3 * scaleX, 1.14, zoneZ(4) + 0.25],
        flare, [0.43, 0.51, 0.94], 0.50 * portrait, 3);
      const community = visibility(5);
      if (community > 0.01) {
        const arc = [Math.sin(beat) * 0.15, 0.26, zoneZ(5)];
        const gather = ease(4.6, 5.8, chapter);
        draw(stars, add(arc, [0, 0, mix(13, 7, gather)]),
          [[mix(.29, .15, gather), 0, 0], [0, mix(.31, .16, gather), 0], [0, 0, .51]],
          [0.66, 0.69, 0.90], 0.65 * community, 2);
        draw(frame, arc, flare, [0.57, 0.26, 1], 0.65 * community, 3);
      }
      gl.depthMask(true);
    }

    function paint(time) {
      raf = 0;
      clearTimeout(ambientTimer);
      if (document.hidden || !width || !height) return;
      const rect = track.getBoundingClientRect();
      const run = rect.height - height;
      const p = clamp((headerHeight - rect.top) / Math.max(1, run));
      const distance = Math.max(0, headerHeight - rect.top - run);
      const chapter = followChapters(distance);
      const nextScene = ease(0.025, 0.85, chapter);
      liveSection?.style.setProperty('--stage-exit', ease(3.27, 3.64, chapter).toFixed(3));
      aboutSection?.style.setProperty('--portrait-reveal', ease(3.42, 3.88, chapter).toFixed(3));
      if (bookingWordmark) {
        const signature = ease(5.21, 5.96, chapter);
        bookingWordmark.style.setProperty('--booking-title-alpha', signature.toFixed(3));
        bookingWordmark.style.setProperty('--booking-tracking', mix(0.25, 0.14, signature) + 'em');
        bookingWordmark.style.setProperty('--booking-lift', (1 - signature) * 18 + 'px');
      }
      const mobile = width <= 700;
      const enter = ease(0.07, 0.53, p);
      const passage = ease(0.11, 0.59, p);
      const approach = ease(0.38, 0.94, p);
      const settle = ease(0.66, 0.98, p);
      const introOpacity = 1 - ease(0.16, mobile ? 0.32 : 0.36, p);
      const copyOpacity = mobile ? ease(0.87, 0.96, p) : ease(0.79, 0.92, p);
      const reveal = ease(0.50, 0.63, p);
      const reflection = ease(0.53, 0.76, p) * (1 - 0.50 * settle);
      track.dataset.progress = p.toFixed(4);
      track.dataset.chapter = chapter.toFixed(3);
      intro.style.opacity = introOpacity;
      intro.style.setProperty('--orbital-intro-details', mobile ? 1 - ease(0.08, 0.21, p) : 1);
      intro.toggleAttribute('data-quiet', mobile && p >= 0.21);
      intro.inert = introOpacity < 0.45;
      if (document.activeElement && release.contains(document.activeElement)) {
        release.inert = false;
      } else {
        release.inert = copyOpacity < 0.68;
      }
      release.style.opacity = copyOpacity;
      art.style.opacity = (1 - 0.96 * enter) * (1 - nextScene);
      art.style.transform = 'translate(' + (-3.5 * enter) + '%,' + (-1.8 * enter) + '%) scale(' + (1 + enter * 0.08) + ')';

      const lateral = ease(0.11, 0.43, p);
      const bank = Math.sin(ease(0.23, 0.62, p) * Math.PI);
      const openingEye = [
        (mobile ? 1.3 : 2.05) * lateral - (mobile ? 1.46 : 2.53) * approach,
        0.13 + 0.69 * lateral - 0.46 * approach,
        11.8 - 12.3 * passage - 5.9 * approach,
      ];
      const turn = ease(0.39, 0.68, p);
      const heading = [
        -0.27 * lateral + 0.30 * turn,
        -0.016 - 0.098 * bank - 0.038 * approach,
        -1,
      ];
      const roll = (mobile ? 0.047 : 0.039) * bank;
      const bankUp = [Math.sin(roll), Math.cos(roll), 0];
      const openingForward = unit(heading);
      const openingRight = unit(cross(openingForward, bankUp));
      const openingUp = cross(openingRight, openingForward);
      glanceX = mix(glanceX, aimX, 0.16);
      glanceY = mix(glanceY, aimY, 0.16);
      const wy = Math.sin(chapter * 0.82);
      const wx = Math.sin(chapter * 1.08);
      const wander = ease(0, 0.81, chapter);
      // Release settles before the following movement picks up speed.
      const onward = chapter - 0.18 * (1 - Math.exp(-chapter / 0.18));
      const swingRight = ease(0.09, 0.46, chapter) * (1 - ease(0.78, 1.15, chapter));
      const holdDepth = ease(0.02, 0.32, chapter) * (1 - ease(0.43, 0.93, chapter));
      const dive = ease(1.09, 1.73, chapter) * (1 - ease(1.77, 2.23, chapter));
      const eye = add(openingEye, [
        wander * (wx * (mobile ? 0.51 : 0.85) + glanceX * 0.48) + swingRight * (mobile ? 1.55 : 3.65),
        wander * (wy * 0.43 + glanceY * 0.23) - dive * (mobile ? 1.35 : 2.85),
        -zoneSpacing * onward + holdDepth * 2.95,
      ]);
      const forward = unit(add(heading, [
        wander * (-wx * 0.095 + glanceX * 0.053) - swingRight * (mobile ? 0.10 : 0.21),
        wander * (wy * 0.028 + glanceY * 0.036) - dive * (mobile ? 0.20 : 0.46),
        0,
      ]));
      const right = unit(cross(forward, bankUp));
      const up = cross(right, forward);
      const aspect = width / height;
      gl.uniform3fv(uniforms.eye, eye);
      gl.uniform3fv(uniforms.right, right);
      gl.uniform3fv(uniforms.up, up);
      gl.uniform3fv(uniforms.forward, forward);
      gl.uniform2f(uniforms.projection, fov / aspect, fov);
      gl.uniform1f(uniforms.pixelRatio, ratio);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const drift = time * 0.00008;
      const showScene = ease(0.035, 0.25, p);
      const homeOrbit = 1 - ease(0.08, 0.34, p);
      gl.depthMask(false);
      draw(stars, [Math.sin(drift * 2) * 0.45 * homeOrbit, 0, 0], basis,
        [0.69, 0.75, 1], mix(0.36, 0.60, showScene), 2);
      gl.depthMask(true);
      const blue = [0.20, 0.24, 0.46];
      const silver = [0.48, 0.51, 0.70];
      const violet = [0.34, 0.24, 0.55];
      const nearCenter = [mobile ? 1.12 : 1.65, 0.28, 2.45];
      // The opening highlight travels along the inner edge, then the rig picks up its light.
      const lamp = ease(0.08, 0.49, p);
      const key = [1.64 - 2.48 * lamp, 2.06 - 1.31 * lamp, 1.72 - 4.12 * lamp];
      const innerLight = add(center, [0.09, 0.48, 0.14]);
      const fore = mix(0.32, 1, ease(0.04, 0.29, p));
      const keyStrength = fore * (1 - ease(0.49, 0.64, p));
      gl.uniform3fv(uniforms.keyLight, key);
      gl.uniform1f(uniforms.keyPower, keyStrength * 2.0);
      gl.uniform3fv(uniforms.releaseLight, innerLight);
      gl.uniform1f(uniforms.releasePower, 1.08 * reflection + 0.13 * reveal);

      const finalDepth = 3.4;
      const finalX = mobile ? 0.50 : 0.305;
      const finalY = mobile ? 0.294 : 0.485;
      const coverSize = mobile
        ? Math.min(width * 0.8, height * 0.53)
        : Math.min(width * 0.414, height * 0.80);
      release.style.setProperty('--orbital-copy-top', (height * finalY + coverSize / 2 + 16) + 'px');

      // The release starts nested in the rig, then travels toward a responsive framing point.
      const facing = ease(0.535, 0.61, p);
      const turnCover = ease(0.60, 0.90, p);
      const extract = ease(0.62, 0.91, p);
      const framedCenter = add(add(add(openingEye, scale(openingForward, finalDepth)),
        scale(openingRight, (2 * finalX - 1) * finalDepth * aspect / fov)),
        scale(openingUp, (1 - 2 * finalY) * finalDepth / fov));
      const coverCenter = blend(center, framedCenter, extract);
      const turnAway = ease(0.055, 0.41, chapter);
      const angle = mix(-Math.PI / 2 + 0.024, -1.10, facing) * (1 - turnCover) + turnAway * 1.17;
      const panelX = add(scale(openingRight, Math.cos(angle)), scale(openingForward, Math.sin(angle)));
      const panelWidth = mix(1.56, 2 * coverSize * finalDepth / (height * fov), extract);
      const panelNormal = cross(panelX, openingUp);
      const coverBasis = [scale(panelX, panelWidth), scale(openingUp, panelWidth), panelNormal];
      const coverLight = ease(0.516, 0.562, p) * (1 - ease(0.36, 0.69, chapter));
      const edgeCenter = add(add(coverCenter, scale(panelX, panelWidth / 2)),
        scale(panelNormal, -0.12));
      gl.uniform1f(uniforms.artwork, ease(0.577, 0.79, p));
      draw(frame, coverCenter, coverBasis, blue, coverLight, 1);
      draw(frame, edgeCenter, [scale(panelNormal, 0.24), scale(openingUp, panelWidth), panelX],
        [0.70, 0.52, 1.0], coverLight * mix(0.40, 0.96, swingRight), 4);

      // Intersecting background rings form the release's housing.
      const housing = showScene * (1 - 0.32 * settle) * (1 - nextScene);
      const enclosure = add(center, [0, 0, -1.8 * extract]);
      ring(bigRing, enclosure, 2.69, -0.43, 0.64 + Math.sin(drift) * 0.028, violet, housing);
      ring(thinRing, enclosure, 2.87, -0.43, 0.64 + Math.sin(drift) * 0.028, silver, housing);
      ring(thinRing, enclosure, 3.04, -0.43, 0.64 + Math.sin(drift) * 0.028, blue, housing * 0.85);
      ring(bigRing, [-0.18, 0.11, -12.6 - 1.8 * extract], 2.25, 0.75, -0.56 + Math.cos(drift) * 0.035, blue, housing);
      ring(thinRing, [-0.18, 0.11, -12.6 - 1.8 * extract], 2.43, 0.75, -0.56 + Math.cos(drift) * 0.035, silver, housing * 0.86);
      ring(thinRing, [1.40, -0.98, -21], 5.2, 0.84, 0.36, violet, housing * 0.52);
      ring(thinRing, [-1.60, 0.95, -25], 6.2, -0.61, 0.65, silver, 0.25 * housing);
      ring(thinRing, [-1.60, 0.95, -25], 6.32, -0.61, 0.65, blue, 0.28 * housing);

      // The camera physically crosses these planes. Near edges are clipped by WebGL.
      const homeRig = [mobile ? 0.84 : 3.18, mobile ? 1.45 : 0.65, -0.7];
      const homeYaw = 0.53 + Math.sin(drift * 3) * 0.24;
      const homePitch = -0.42 + Math.cos(drift * 2.4) * 0.13;
      const homeRadius = mobile ? 2.65 : 3.20;
      ring(chromeBand, homeRig, homeRadius, homePitch, homeYaw, blue, homeOrbit * 0.62);
      ring(thinRing, homeRig, homeRadius * 1.12, homePitch, homeYaw, silver, homeOrbit * 0.72);
      ring(bigRing, [0.72, 0.22, -1.5], 2.42, -0.43, -0.54, violet, showScene);
      ring(thinRing, [0.72, 0.22, -1.5], 2.65, -0.43, -0.54, silver, showScene * 0.87);
      const lean = mobile ? -0.27 : -0.12;
      ring(chromeBand, nearCenter, 2.84, 0.54, -0.72, [0.34, 0.39, 0.56], fore, lean);
      ring(thinRing, nearCenter, 2.60, 0.54, -0.72, silver, fore, lean);
      ring(thinRing, nearCenter, 3.10, 0.54, -0.72, [0.58, 0.55, 0.85], fore, lean);
      ring(thinRing, nearCenter, 3.23, 0.54, -0.72, blue, fore * 0.9, lean);
      ring(thinRing, nearCenter, 3.35, 0.54, -0.72, [0.39, 0.46, 0.8], fore * 0.66, lean);
      gl.depthMask(false);
      ring(glassBand, nearCenter, 2.90, 0.54, -0.72, [0.29, 0.45, 0.87], fore * 0.24, lean);
      const lightAxes = [scale(right, 4.0), scale(up, 0.92), forward];
      draw(frame, key, lightAxes, [0.50, 0.68, 1.0], keyStrength * 0.61, 3);
      draw(frame, innerLight, [scale(right, 5.1), scale(up, 3.0), forward],
        [0.44, 0.19, 1.0], (0.22 * reveal + 0.39 * reflection) * (1 - nextScene), 3);
      gl.depthMask(true);
      renderChapters(chapter, time, mobile, right, up, forward, nextScene);
      if (p < 0.34 || p > 0.72) ambientTimer = setTimeout(schedule, 33);

    }

    function schedule() {
      if (!raf) raf = requestAnimationFrame(paint);
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', sizeStage);
    window.addEventListener('pointermove', aim, { passive: true });
    portraitGallery?.addEventListener('pointermove', lightPortrait, { passive: true });
    portraitGallery?.addEventListener('pointerdown', lightPortrait, { passive: true });
    portraitGallery?.addEventListener('pointerleave', resetPortraitLight);
    portraitGallery?.addEventListener('pointercancel', resetPortraitLight);
    bookingWordmark?.addEventListener('pointermove', lightSignature, { passive: true });
    bookingWordmark?.addEventListener('pointerleave', resetSignatureLight);
    bookingWordmark?.addEventListener('pointerup', pulseSignature, { passive: true });
    document.addEventListener('visibilitychange', schedule);
    motion.addEventListener('change', motionChanged);
    canvas.addEventListener('webglcontextlost', restore, { once: true });
    sizeStage();
    const linkedSection = [markers[1], ...chapters].find(section => '#' + section.id === location.hash);
    if (linkedSection) requestAnimationFrame(() => linkedSection.scrollIntoView({ behavior: 'instant' }));
  }

  if (cover.complete) start();
  else cover.addEventListener('load', start, { once: true });
})();
