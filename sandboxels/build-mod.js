/* Sandboxels Bauwerkstatt · Anton. Companion mod for Sandboxels by R74n. */
(() => {
  'use strict';

  const materials = ['wall', 'brick', 'rock_wall', 'glass', 'wood', 'sand', 'water', 'dirt', 'plant', 'concrete', 'steel', 'snow', 'ice'];
  const coordinate = { type: 'integer', minimum: 0, maximum: 100 };
  const schema = {
    type: 'object',
    additionalProperties: false,
    required: ['shapes'],
    properties: {
      shapes: {
        type: 'array', minItems: 1, maxItems: 100,
        items: {
          type: 'object', additionalProperties: false,
          required: ['shape', 'element', 'x1', 'y1', 'x2', 'y2'],
          properties: {
            shape: { enum: ['rect', 'line'] },
            element: { enum: materials },
            x1: coordinate, y1: coordinate, x2: coordinate, y2: coordinate,
          },
        },
      },
    },
  };
  const demo = {
    shapes: [
      { shape: 'rect', element: 'rock_wall', x1: 11, y1: 87, x2: 89, y2: 92 },
      { shape: 'rect', element: 'brick', x1: 23, y1: 57, x2: 25, y2: 86 },
      { shape: 'rect', element: 'brick', x1: 74, y1: 57, x2: 76, y2: 86 },
      { shape: 'rect', element: 'glass', x1: 26, y1: 57, x2: 73, y2: 59 },
      { shape: 'line', element: 'wood', x1: 20, y1: 56, x2: 50, y2: 31 },
      { shape: 'line', element: 'wood', x1: 50, y1: 31, x2: 79, y2: 56 },
      { shape: 'rect', element: 'concrete', x1: 31, y1: 82, x2: 68, y2: 86 },
      { shape: 'rect', element: 'sand', x1: 32, y1: 68, x2: 46, y2: 81 },
      { shape: 'rect', element: 'water', x1: 53, y1: 67, x2: 67, y2: 81 },
    ],
  };

  function world() {
    if (typeof pixelMap === 'undefined' || !pixelMap?.length || typeof outOfBounds !== 'function') {
      throw new Error('Das Spiel lädt noch.');
    }
    const right = pixelMap.length - 1;
    const bottom = pixelMap[0].length - 1;
    let x = 0;
    let y = 0;
    while (x <= right && outOfBounds(x, Math.floor(bottom / 2))) x += 1;
    while (y <= bottom && outOfBounds(Math.floor(right / 2), y)) y += 1;
    let endX = right;
    let endY = bottom;
    while (endX >= x && outOfBounds(endX, y)) endX -= 1;
    while (endY >= y && outOfBounds(x, endY)) endY -= 1;
    if (x > endX || y > endY) throw new Error('Die Spielfläche ist noch nicht bereit.');
    return { x, y, width: endX - x + 1, height: endY - y + 1 };
  }

  function build(plan) {
    if (!Array.isArray(plan?.shapes) || plan.shapes.length < 1 || plan.shapes.length > 100) {
      throw new Error('Der Bauplan braucht zwischen 1 und 100 Formen.');
    }
    for (const [index, shape] of plan.shapes.entries()) {
      if (!shape || !['rect', 'line'].includes(shape.shape) ||
          !materials.includes(shape.element) || !Object.hasOwn(elements, shape.element) ||
          !['x1', 'y1', 'x2', 'y2'].every((key) => Number.isInteger(shape[key]) && shape[key] >= 0 && shape[key] <= 100)) {
        throw new Error(`Form ${index + 1} enthält ein unbekanntes Material oder ungültige Koordinaten.`);
      }
    }
    const area = world();
    const planned = new Map();
    const project = (value, start, size) => start + Math.round((size - 1) * value / 100);
    for (const shape of plan.shapes) {
      const x1 = project(shape.x1, area.x, area.width);
      const x2 = project(shape.x2, area.x, area.width);
      const y1 = project(shape.y1, area.y, area.height);
      const y2 = project(shape.y2, area.y, area.height);
      const mark = (x, y) => planned.set(y * pixelMap.length + x, { x, y, element: shape.element });
      if (shape.shape === 'rect') {
        for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y += 1) {
          for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x += 1) mark(x, y);
        }
      } else {
        const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
        for (let i = 0; i <= steps; i += 1) mark(Math.round(x1 + (x2 - x1) * i / steps), Math.round(y1 + (y2 - y1) * i / steps));
      }
    }
    if (planned.size > 20000) throw new Error('Der Bauplan überschreitet das Limit von 20.000 Pixeln.');

    if (typeof paused === 'boolean' && !paused && typeof togglePause === 'function') togglePause();
    let placed = 0;
    let occupied = 0;
    let limitReached = false;
    for (const { x, y, element } of planned.values()) {
      if (typeof maxPixelCount === 'number' && currentPixels.length >= maxPixelCount) {
        limitReached = true;
        break;
      }
      if (!isEmpty(x, y)) {
        occupied += 1;
        continue;
      }
      createPixel(element, x, y);
      placed += 1;
    }
    return { placed, occupied, limitReached, ...area };
  }

  function install() {
    if (document.getElementById('anton-builder')) return;
    const canvas = document.querySelector('canvas#game, #game canvas, canvas#gameCanvas');
    if (!canvas) return;
    const panel = document.createElement('details');
    panel.id = 'anton-builder';
    panel.style.cssText = 'box-sizing:border-box;max-width:760px;margin:12px auto;padding:10px 14px;text-align:left;background:#151b20;color:#fff;border:1px solid #54636b;border-radius:10px;font:15px/1.5 system-ui';
    panel.innerHTML = `
      <summary style="cursor:pointer;font-weight:700">Bauwerkstatt</summary>
      <p>Ziehe einen Bauplan aus dem Chat hier hinein oder füge ihn ein. Die Koordinaten reichen von 0 bis 100. Bebaut werden freie Felder.</p>
      <label for="anton-plan">Bauplan (JSON)</label>
      <textarea id="anton-plan" rows="9" spellcheck="false" style="display:block;width:100%;box-sizing:border-box;margin:6px 0;background:#080e13;color:#fff;font:14px/1.4 monospace"></textarea>
      <button type="button" id="anton-build">Bauplan anwenden</button>
      <button type="button" id="anton-demo">Demo einfügen</button>
      <p id="anton-result" role="status" aria-live="polite"></p>`;
    canvas.closest('#gameDiv, #game')?.before(panel);
    if (!panel.isConnected) canvas.parentElement.before(panel);
    const input = panel.querySelector('#anton-plan');
    const status = panel.querySelector('#anton-result');
    const apply = (plan) => {
      const result = build(plan);
      status.textContent = `${result.placed} Pixel gebaut. ${result.occupied} belegte Felder übersprungen.${result.limitReached ? ' Das Pixellimit wurde erreicht.' : ''}`;
      return result;
    };
    panel.querySelector('#anton-build').addEventListener('click', () => {
      try {
        if (input.value.length > 20000) throw new Error('Der Bauplan ist zu groß.');
        apply(JSON.parse(input.value));
      } catch (error) {
        status.textContent = `Bauplan konnte nicht ausgeführt werden. ${error.message}`;
      }
    });
    panel.querySelector('#anton-demo').addEventListener('click', () => {
      input.value = JSON.stringify(demo, null, 2);
    });
    input.addEventListener('keydown', (event) => event.stopPropagation());
    const readLink = () => {
      const text = new URLSearchParams(location.hash.slice(1)).get('bauplan');
      if (text && text.length <= 20000) {
        input.value = text;
        panel.open = true;
      }
    };
    readLink();
    window.addEventListener('hashchange', readLink);

    const registry = document.modelContext ?? navigator.modelContext;
    if (typeof registry?.registerTool !== 'function') return;
    const register = (tool) => {
      try {
        Promise.resolve(registry.registerTool(tool)).catch((error) => console.warn('Bauwerkstatt WebMCP', error));
      } catch (error) {
        console.warn('Bauwerkstatt WebMCP', error);
      }
    };
    register({
      name: 'sandboxels_world',
      description: 'Read the dimensions and paused state of this active Sandboxels world.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: () => ({ ...world(), paused }),
    });
    register({
      name: 'sandboxels_build',
      description: 'Build filled rectangles and lines in the active Sandboxels world. Coordinates are percentage points from the upper left. Occupied cells are kept. Pauses the simulation.',
      inputSchema: schema,
      execute: apply,
    });
  }

  if (typeof runAfterLoad === 'function') runAfterLoad(install);
  if (document.readyState === 'complete') install();
  else window.addEventListener('load', install, { once: true });
})();
