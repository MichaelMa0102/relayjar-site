'use strict';

const tau = Math.PI * 2;
const rise = { base: 0, assist: 56, grip: 63, cam: 89, cap: 119 };
const paint = {
  sole: [41, 58, 50], housing: [49, 82, 67], housingEdge: [91, 116, 100],
  grip: [125, 156, 126], gripEdge: [159, 184, 148], lid: [219, 218, 191],
  lidTop: [235, 231, 204], guide: [181, 136, 78], dial: [168, 102, 62],
  black: [19, 33, 30], screen: [28, 56, 44], amber: [247, 223, 133],
  text: [223, 240, 180], accent: [229, 154, 91]
};
const mesh = [];

function face(part, points, color, light = 1, surface = part, border = false) {
  mesh.push({ part, points, color, light, surface, border });
}

function rings(part, sections, texture = () => 0, surface = part) {
  const slices = 96;
  const rows = sections.map(([y, radius, color]) => Array.from({ length: slices }, (_, i) => {
    const angle = tau * i / slices;
    const r = Math.max(0, radius + texture(angle, y, radius));
    return { point: [Math.sin(angle) * r, y, Math.cos(angle) * r], color };
  }));
  for (let row = 0; row < rows.length - 1; row += 1) {
    for (let i = 0; i < slices; i += 1) {
      const next = (i + 1) % slices;
      const angle = tau * (i + .5) / slices;
      const [y0, r0] = sections[row];
      const [y1, r1] = sections[row + 1];
      const normalUp = r0 - r1;
      const normalAcross = y1 - y0;
      const normalLength = Math.hypot(normalAcross, normalUp) || 1;
      const textureShade = .09 * (texture(angle - .025, y1, r1) - texture(angle + .025, y1, r1));
      const light = .79 + .31 * (normalAcross * Math.cos(angle + .9) + normalUp * .95) / normalLength + textureShade;
      const upper = rows[row + 1];
      const lower = rows[row];
      face(part, [lower[i].point, lower[next].point, upper[next].point, upper[i].point], upper[i].color, light, surface);
    }
  }
}

function plate(part, bounds, color, side = 'front', border = false) {
  const [left, bottom, right, top, depth] = bounds;
  const coord = side === 'front' ? depth : -depth;
  face(part, [[left, bottom, coord], [right, bottom, coord], [right, top, coord], [left, top, coord]], color, 1, side, border);
}

rings('base', [[0, 0, paint.sole], [0, 46, paint.sole], [2, 49, paint.sole], [5, 50, paint.sole], [8, 50, paint.housing], [20, 50, paint.housing], [43, 44, paint.housing], [53, 39, paint.housingEdge], [53, 0, paint.housingEdge]]);
rings('assist', [[25, 16, paint.sole], [25, 27, paint.dial], [26, 28, paint.dial], [30, 28, paint.dial], [31, 27, paint.dial], [31, 16, paint.dial], [26, 16, paint.sole]]);
rings('grip', [[55, 0, paint.sole], [55, 31, paint.sole], [59, 35, paint.grip], [66, 38, paint.grip], [114, 38, paint.grip], [122, 35, paint.grip], [126, 32, paint.gripEdge], [126, 0, paint.gripEdge]], (angle, y, radius) => y >= 66 && y <= 114 && radius > 35 ? -.7 * (1 + Math.cos(angle * 32)) : 0);
rings('cam', [[122, 17, paint.sole], [122, 27, paint.guide], [125, 32, paint.guide], [130, 32, paint.guide], [131, 29, paint.guide], [131, 19, paint.guide], [125, 17, paint.guide]], (angle, y, radius) => radius > 26 ? -1.25 * (1 + Math.cos(angle * 8)) : 0);
rings('cap', [[128, 0, paint.lid], [128, 36, paint.lid], [131, 41, paint.lid], [143, 41, paint.lid], [148, 38, paint.lidTop], [150, 35, paint.lidTop], [150, 0, paint.lidTop]], (angle, y, radius) => y >= 131 && y <= 143 && radius >= 40 ? -1.25 * ((1 + Math.cos(angle * 8)) / 2) ** 2 : 0);
plate('cap', [-2, 139, 2, 144, 41.1], paint.dial, 'front', true);

function loadCad(parts) {
  if (!Array.isArray(parts)) return [];
  const finishes = {
    G05: [160, 185, 195], G06: [157, 181, 190], C11: [237, 237, 221], C06: [133, 170, 182],
    C07: [154, 174, 180], G01: [81, 142, 160], G02: [78, 135, 152], G07: [101, 146, 159]
  };
  return parts.map(part => {
    const vertices = part.vertices.map(([x, y, z]) => [x, z, -y]);
    const [x, y, z] = part.offset;
    const anchor = part.anchor ? [part.anchor[0], part.anchor[2], -part.anchor[1]] : null;
    return { name: part.name, vertices, triangles: part.triangles, offset: [x, z, -y], anchor,
      color: finishes[part.name.slice(0, 3)] || part.color.map(channel => Math.round(channel * 255)), group: part.group };
  });
}

const cad = loadCad(window.relayJarWiredCad);
const cadLabels = ['cap', 'cam', 'grip', 'assist', 'base'].map(group => {
  const part = cad.find(item => item.group === group && item.anchor);
  return part ? { part, anchor: part.anchor } : null;
}).filter(Boolean);

function polygon(ctx, points) {
  ctx.beginPath();
  points.forEach(({ x, y }, index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
}

function renderer(canvas) {
  let spread = 0;
  let angle = -24;
  let selection = '';
  let zoom = 1;
  const engineered = cad.length > 0;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { update() {} };

  function draw() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const radians = angle * Math.PI / 180;
    const yaw = Math.sin(radians);
    const front = Math.cos(radians);
    const pitch = .34 - .12 * spread;
    const tilt = Math.sin(pitch);
    const up = Math.cos(pitch);
    const fitScale = Math.min((width - 32) / (engineered ? 150 + spread * 60 : 155),
      (height - 76) / (190 + spread * (engineered ? 220 : 100)));
    const scale = fitScale * zoom;
    const centerX = width / 2;
    const centerY = height * .49;
    const centerHeight = (150 + (engineered ? 210 : rise.cap) * spread) / 2;

    function transform(x, y, z) {
      const depth = z * front - x * yaw;
      const vertical = y - centerHeight;
      return {
        x: centerX + (x * front + z * yaw) * scale,
        y: centerY - (vertical * up - depth * tilt) * scale,
        depth: depth * up + vertical * tilt
      };
    }
    function project([x, y, z], part = 'base') {
      return transform(x, y + rise[part] * spread, z);
    }

    const floor = project([0, 1, 1]);
    ctx.save();
    ctx.translate(floor.x - 3, floor.y + scale * 7);
    ctx.scale(1, .28);
    const shadow = ctx.createRadialGradient(0, 0, 1, 0, 0, scale * 66);
    shadow.addColorStop(0, '#41667b81');
    shadow.addColorStop(.55, '#50768b42');
    shadow.addColorStop(1, '#60879c00');
    ctx.fillStyle = shadow;
    ctx.fillRect(-scale * 70, -scale * 70, scale * 140, scale * 140);
    ctx.restore();

    if (spread > .05) {
      const top = transform(0, 150 + (engineered ? 210 : rise.cap) * spread, 0);
      ctx.strokeStyle = `rgba(71, 114, 132, ${.38 * spread})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(floor.x, floor.y);
      ctx.lineTo(top.x, top.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (engineered) {
      const surfaces = [];
      for (const part of cad) {
        const [dx, dy, dz] = part.offset;
        const vertices = part.vertices.map(([x, y, z]) => transform(x + dx * spread, y + dy * spread, z + dz * spread));
        const bright = selection === part.group ? 1.17 : selection ? .72 : 1;
        const shades = Array.from({ length: 24 }, (_, i) => `rgb(${part.color.map(channel => Math.min(255, Math.round(channel * (.42 + i * .035) * bright))).join(',')})`);
        for (const [a, b, c] of part.triangles) {
          const first = vertices[a];
          const second = vertices[b];
          const third = vertices[c];
          const ax = second.x - first.x;
          const ay = second.y - first.y;
          const az = (second.depth - first.depth) * scale;
          const bx = third.x - first.x;
          const by = third.y - first.y;
          const bz = (third.depth - first.depth) * scale;
          const nz = ax * by - ay * bx;
          if (nz >= -.001) continue;
          const nx = ay * bz - az * by;
          const ny = az * bx - ax * bz;
          const light = (.45 * nx + .62 * ny - .62 * nz) / Math.hypot(nx, ny, nz);
          const shade = shades[Math.min(23, Math.max(0, Math.round(12 + light * 9)))];
          surfaces.push({ points: [first, second, third], depth: first.depth + second.depth + third.depth, shade });
        }
      }
      surfaces.sort((a, b) => a.depth - b.depth);
      ctx.lineWidth = .54;
      for (const face of surfaces) {
        ctx.fillStyle = face.shade;
        ctx.strokeStyle = face.shade;
        polygon(ctx, face.points);
        ctx.fill();
        ctx.stroke();
      }
      if (spread >= .86) {
        cadLabels.forEach(({ part, anchor }, index) => {
          const [x, y, z] = part.offset;
          const point = transform(anchor[0] + x * spread, anchor[1] + y * spread, anchor[2] + z * spread);
          const active = selection === part.group;
          const end = Math.min(width - 33, point.x + scale * 53);
          ctx.globalAlpha = Math.min(1, (spread - .86) / .14) * (active || !selection ? 1 : .65);
          ctx.strokeStyle = active ? '#205971' : '#668b9b';
          ctx.fillStyle = active ? '#123644' : '#35586b';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(end - 17, point.y);
          ctx.lineTo(end, point.y);
          ctx.stroke();
          ctx.font = '11px Consolas, monospace';
          ctx.fillText(String(index + 1).padStart(2, '0'), end + 5, point.y + 4);
          ctx.globalAlpha = 1;
        });
      }
      return;
    }

    const projected = mesh.filter(item => {
      if (item.surface === 'front') return front > .08;
      if (item.surface === 'back') return front < -.08;
      return spread > .18 || !['cam', 'assist'].includes(item.part);
    }).map(item => {
      const points = item.points.map(point => project(point, item.part));
      const depth = points.reduce((sum, point) => sum + point.depth, 0) / points.length;
      return { ...item, points, depth };
    }).sort((a, b) => a.depth - b.depth);

    for (const item of projected) {
      const highlight = selection === item.part;
      const light = item.light * (highlight ? 1.16 : selection ? .81 : 1);
      const color = item.color.map(channel => Math.min(255, Math.round(channel * light)));
      ctx.fillStyle = `rgb(${color.join(',')})`;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = item.border ? .25 : .65;
      polygon(ctx, item.points);
      ctx.fill();
      ctx.stroke();
    }

    function panel(outline, color, opacity = 1) {
      ctx.globalAlpha = opacity;
      ctx.fillStyle = color;
      polygon(ctx, outline.map(point => project(point)));
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (front < -.42) {
      panel([[-5.8, 10, -50.1], [5.8, 10, -50.1], [5.8, 16, -50.1], [-5.8, 16, -50.1]], '#172923');
      panel([[-3.8, 12, -50.3], [3.8, 12, -50.3], [3.8, 14, -50.3], [-3.8, 14, -50.3]], '#809d88');
    }
    if (yaw < -.25 && spread < .35) {
      panel([[49.8, 18, -7], [49.8, 18, 7], [48.6, 26, 7], [48.6, 26, -7]], '#243931');
      panel([[50, 20.4, -3.5], [50, 20.4, 3.5], [49.4, 24.4, 3.5], [49.4, 24.4, -3.5]], '#c1875b');
    }

    if (spread >= .86) {
      const anchors = [['cap', 146], ['cam', 128], ['grip', 101], ['assist', 29], ['base', 28]];
      anchors.forEach(([part, height], index) => {
        const point = project([0, height, 0], part);
        const x = Math.min(width - 34, point.x + scale * (index % 2 ? 70 : 58));
        const active = selection === part;
        ctx.globalAlpha = (spread - .86) / .14 * (active || !selection ? 1 : .65);
        ctx.strokeStyle = active ? '#205971' : '#668b9b';
        ctx.fillStyle = active ? '#123644' : '#35586b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 22, point.y);
        ctx.lineTo(x, point.y);
        ctx.stroke();
        ctx.font = '11px Consolas, monospace';
        ctx.fillText(String(index + 1).padStart(2, '0'), x + 5, point.y + 4);
        ctx.globalAlpha = 1;
      });
    }
  }

  new ResizeObserver(draw).observe(canvas);
  return { update(nextSpread, nextAngle, nextSelection, nextZoom) {
    spread = nextSpread;
    angle = nextAngle;
    selection = nextSelection;
    zoom = nextZoom;
    draw();
  } };
}

const model = renderer(document.querySelector('#exploded-model'));
const spreadControl = document.querySelector('#spread');
const orbit = document.querySelector('#orbit');
const zoomControl = document.querySelector('#zoom');
const zoomValue = document.querySelector('#zoom-value');
const assembled = document.querySelector('#assembled');
const separated = document.querySelector('#separated');
const indicator = document.querySelector('#assembly-indicator');
const revision = document.querySelector('#assembly-revision');
const partButtons = [...document.querySelectorAll('[data-part]')];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const assemblyText = {
  en: {
    sketch: 'Assembly sketch',
    assembled: 'ASSEMBLED',
    exploded: 'EXPLODED',
    status: percent => `${percent}% SEPARATED`,
    separation: percent => `${percent}% separated`
  },
  zh: {
    sketch: '装配示意图',
    assembled: '已组装',
    exploded: '已拆解',
    status: percent => `拆解 ${percent}%`,
    separation: percent => `拆解程度 ${percent}%`
  }
};
let spread = 0;
let selection = '';
let motion = 0;

function render() {
  const text = document.documentElement.lang.toLowerCase().startsWith('zh') ? assemblyText.zh : assemblyText.en;
  const zoomPercent = zoomControl?.valueAsNumber ?? 100;
  model.update(spread, orbit.valueAsNumber, selection, zoomPercent / 100);
  const percent = spread === 0 ? 0 : spread === 1 ? 100 : Math.min(99, Math.max(1, Math.round(spread * 100)));
  spreadControl.value = String(percent);
  spreadControl.setAttribute('aria-valuetext', text.separation(percent));
  assembled.setAttribute('aria-pressed', String(spread === 0));
  separated.setAttribute('aria-pressed', String(spread === 1));
  indicator.textContent = spread === 0 ? text.assembled : spread === 1 ? text.exploded : text.status(percent);
  if (!cad.length && revision) revision.textContent = text.sketch;
  partButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.part === selection)));
}

function moveTo(target) {
  cancelAnimationFrame(motion);
  if (reduceMotion.matches || spread === target) {
    spread = target;
    render();
    return;
  }
  const from = spread;
  const start = performance.now();
  function frame(now) {
    const progress = Math.min(1, (now - start) / 720);
    const ease = progress * progress * (3 - 2 * progress);
    spread = progress === 1 ? target : from + (target - from) * ease;
    render();
    if (progress < 1) motion = requestAnimationFrame(frame);
  }
  motion = requestAnimationFrame(frame);
}

assembled.addEventListener('click', () => { selection = ''; moveTo(0); });
separated.addEventListener('click', () => moveTo(1));
spreadControl.addEventListener('input', () => {
  cancelAnimationFrame(motion);
  spread = Number(spreadControl.value) / 100;
  render();
});
orbit.addEventListener('input', render);
document.addEventListener('relay-language-change', render);
if (zoomControl) {
  const updateZoom = () => {
    const percent = `${zoomControl.valueAsNumber}%`;
    zoomControl.setAttribute('aria-valuetext', percent);
    if (zoomValue) zoomValue.textContent = percent;
    render();
  };
  zoomControl.addEventListener('input', updateZoom);
  updateZoom();
} else {
  render();
}
partButtons.forEach(button => button.addEventListener('click', () => {
  selection = selection === button.dataset.part ? '' : button.dataset.part;
  if (selection && spread < .86) moveTo(1);
  else render();
}));
