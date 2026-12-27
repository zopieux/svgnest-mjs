import { describe, it, expect, beforeAll } from 'vitest';
import SvgNest, { initClipper } from '../src/index.ts';

// Initialize clipper WASM before tests
beforeAll(async () => {
  await initClipper();
});
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outputDir = path.resolve(__dirname, 'outputs');

if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

describe('Core Algorithm', () => {
  const readSvg = (filename) => {
    return fs.readFileSync(path.resolve(__dirname, filename), 'utf8');
  };

  const writeOutput = (name, svgList) => {
      if (!svgList) return;
      svgList.forEach((svg, index) => {
          const filename = `${name}_${index}.svg`;
          const filepath = path.join(outputDir, filename);
          // svg is a DOM element in JSDOM environment
          const content = svg.outerHTML; 
          fs.writeFileSync(filepath, content);
      });
  };

  it('should place all simple rectangles in a larger bin', async () => {
    const svg = `
      <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <rect id="bin" x="0" y="0" width="100" height="100" fill="none" stroke="black" />
        <rect x="0" y="0" width="20" height="20" fill="red" />
        <rect x="0" y="0" width="20" height="20" fill="green" />
        <rect x="0" y="0" width="20" height="20" fill="blue" />
      </svg>
    `;
    const nest = new SvgNest();
    const root = nest.parseSvg(svg);
    nest.setBin(root.querySelector('#bin'));
    
    const workerUrl = path.resolve(__dirname, '../dist/worker.js');
    nest.config({
        populationSize: 2,
        rotations: 1,
        workerUrl
    });

    const result = await new Promise((resolve) => {
        nest.start(() => {}, (svgList, efficiency, placedParts, totalParts) => {
            if (svgList) {
                nest.stop();
                resolve({ svgList, placedParts, totalParts, efficiency });
            }
        });
    });

    writeOutput('simple_rects', result.svgList);

    expect(result.placedParts).toBe(3);
    expect(result.totalParts).toBe(3);
    expect(result.svgList.length).toBe(1);
    expect(result.svgList[0].children.length).toBe(4); // 3 parts + 1 bin rect
  });

  it('should place many shapes (stress test)', async () => {
    const svg = readSvg('stress.svg');
    const nest = new SvgNest();
    const root = nest.parseSvg(svg);
    nest.setBin(root.querySelector('#bin'));
    
    const workerUrl = path.resolve(__dirname, '../dist/worker.js');
    nest.config({
      spacing: 0,
      curveTolerance: 0.3,
      rotations: 4,
      populationSize: 10,
      mutationRate: 10,
      useHoles: false,
      exploreConcave: false,
      workerUrl
    });

    const result = await new Promise((resolve) => {
        nest.start(() => {}, (svgList, efficiency, placedParts, totalParts) => {
            if (svgList) {
                resolve({ svgList, placedParts, totalParts, efficiency });
            }
        });
    });

    writeOutput('stress_test', result.svgList);

    expect(result.placedParts).toBe(142);
    expect(result.totalParts).toBe(142);
    expect(result.efficiency).toBeGreaterThan(0.528 * 0.95);
    expect(result.efficiency).toBeLessThan(0.528 * 1.05);
    expect(result.svgList.length).toBe(2);
    // Baseline: Bin 0 has ~88 parts (+1 rect), Bin 1 has ~54 parts (+1 rect). GA variance observed.
    const bin0Count = result.svgList[0].children.length;
    const bin1Count = result.svgList[1].children.length;
    // Wider bounds due to GA randomness
    expect(bin0Count).toBeGreaterThanOrEqual(75);
    expect(bin0Count).toBeLessThanOrEqual(100);
    expect(bin1Count).toBeGreaterThanOrEqual(45);
    expect(bin1Count).toBeLessThanOrEqual(70);
  }, 20000);

  it('should handle concave shapes (L-shape)', async () => {
    const svg = `
      <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <rect id="bin" x="0" y="0" width="100" height="100" fill="none" stroke="black" />
        <polygon points="0,0 20,0 20,10 10,10 10,20 0,20" />
        <polygon points="0,0 20,0 20,10 10,10 10,20 0,20" />
        <polygon points="0,0 20,0 20,10 10,10 10,20 0,20" />
      </svg>
    `;
    const nest = new SvgNest();
    const root = nest.parseSvg(svg);
    nest.setBin(root.querySelector('#bin'));
    
    const workerUrl = path.resolve(__dirname, '../dist/worker.js');
    nest.config({ populationSize: 2, rotations: 4, exploreConcave: true, workerUrl });

    const result = await new Promise((resolve) => {
        nest.start(() => {}, (svgList, efficiency, placedParts, totalParts) => {
            if (svgList) {
                nest.stop();
                resolve({ svgList, placedParts, totalParts, efficiency });
            }
        });
    });

    writeOutput('concave_shapes', result.svgList);

    expect(result.placedParts).toBe(3);
    expect(result.efficiency).toBeGreaterThan(0.09 * 0.95);
    expect(result.efficiency).toBeLessThan(0.09 * 1.05);
    expect(result.svgList[0].children.length).toBe(4); // 3 parts + 1 bin rect
  });

  it('should use multiple bins if shapes do not fit in one', async () => {
    const svg = `
      <svg viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <rect id="bin" x="0" y="0" width="30" height="30" fill="none" stroke="black" />
        <rect x="0" y="0" width="25" height="25" />
        <rect x="0" y="0" width="25" height="25" />
      </svg>
    `;
    const nest = new SvgNest();
    const root = nest.parseSvg(svg);
    nest.setBin(root.querySelector('#bin'));
    
    const workerUrl = path.resolve(__dirname, '../dist/worker.js');
    nest.config({ populationSize: 2, rotations: 1, workerUrl });

    const result = await new Promise((resolve) => {
        nest.start(() => {}, (svgList, efficiency, placedParts, totalParts) => {
            if (svgList) {
                nest.stop();
                resolve({ svgList, placedParts, totalParts, efficiency });
            }
        });
    });

    writeOutput('multiple_bins', result.svgList);

    expect(result.svgList.length).toBe(2);
    expect(result.placedParts).toBe(2);
    expect(result.efficiency).toBeGreaterThan(0.694 * 0.95);
    expect(result.efficiency).toBeLessThan(0.694 * 1.05);
    expect(result.svgList[0].children.length).toBe(2); // 1 part + 1 bin rect
    expect(result.svgList[1].children.length).toBe(2); // 1 part + 1 bin rect
  });

  it('should handle path elements (paths.svg)', async () => {
    let svg = readSvg('paths.svg');
    svg = svg.replace('</svg>', '<rect id="bin" x="0" y="0" width="500" height="500" fill="none" stroke="black" /></svg>');
    
    const nest = new SvgNest();
    const root = nest.parseSvg(svg);
    nest.setBin(root.querySelector('#bin'));
    
    const workerUrl = path.resolve(__dirname, '../dist/worker.js');
    nest.config({
      spacing: 0,
      curveTolerance: 0.3,
      rotations: 1,
      populationSize: 4,
      workerUrl
    });

    const result = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Test timed out')), 10000);
        nest.start(() => {}, (svgList, efficiency, placedParts, totalParts) => {
            if (svgList) {
                clearTimeout(timeout);
                nest.stop();
                resolve({ svgList, placedParts, totalParts, efficiency });
            }
        });
    });

    writeOutput('paths', result.svgList);

    expect(result.placedParts).toBe(6);
    expect(result.totalParts).toBe(6);
    expect(result.efficiency).toBeGreaterThan(0.062 * 0.95);
    expect(result.efficiency).toBeLessThan(0.062 * 1.05);
    expect(result.svgList[0].children.length).toBe(7); // 6 parts + 1 bin rect
  });

  it('should place small parts inside holes when useHoles is true', async () => {
    const svg = `
      <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <rect id="bin" x="0" y="0" width="100" height="100" fill="none" stroke="black" />
        <polygon points="0,0 80,0 80,80 0,80" />
        <polygon points="15,15 65,15 65,65 15,65" />
        <polygon points="120,0 145,0 145,25 120,25" />
      </svg>
    `;
    const workerUrl = path.resolve(__dirname, '../dist/worker.js');

    const runWith = async (useHoles) => {
      const nest = new SvgNest();
      const root = nest.parseSvg(svg);
      nest.setBin(root.querySelector('#bin'));
      nest.config({
        spacing: 1,
        rotations: 1,
        populationSize: 2,
        useHoles,
        workerUrl
      });
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          nest.stop();
          reject(new Error('Test timed out'));
        }, 10000);
        nest.start(() => {}, (svgList, efficiency, placedParts, totalParts) => {
          if (svgList) {
            clearTimeout(timeout);
            nest.stop();
            resolve({ svgList, placedParts, totalParts, efficiency });
          }
        });
      });
    };

    const withHoles = await runWith(true);
    expect(withHoles.placedParts).toBe(2);
    expect(withHoles.svgList.length).toBe(1);

    const withoutHoles = await runWith(false);
    expect(withoutHoles.placedParts).toBe(2);
    expect(withoutHoles.svgList.length).toBe(2);
  });

  it('should nest small curved parts with zero or small spacing without raw overlap (degenerate.svg)', async () => {
    const rawSvg = fs.readFileSync(path.resolve(__dirname, 'degenerate.svg'), 'utf8');
    const svgWithBin = rawSvg.replace('</svg>', '<rect id="bin" x="0" y="0" width="200" height="300"/></svg>');
    const workerUrl = path.resolve(__dirname, '../dist/worker.js');

    const parsePathRing = (d) => {
      const nums = d.replace(/[MLZz]/g, ' ').trim().split(/[\s,]+/).filter(Boolean).map(Number);
      const pts = [];
      for (let i = 0; i < nums.length; i += 2) pts.push({ X: nums[i], Y: nums[i + 1] });
      return pts;
    };
    const pointInPoly = (pt, poly) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].X, yi = poly[i].Y, xj = poly[j].X, yj = poly[j].Y;
        if (((yi > pt.Y) !== (yj > pt.Y)) && (pt.X < (xj - xi) * (pt.Y - yi) / (yj - yi) + xi)) {
          inside = !inside;
        }
      }
      return inside;
    };
    const inSolid = (pt, shape) => pointInPoly(pt, shape.outer) && !shape.holes.some(h => pointInPoly(pt, h));
    const segInter = (a, b, c, d) => {
      const ccw = (p, q, r) => (r.Y - p.Y) * (q.X - p.X) > (q.Y - p.Y) * (r.X - p.X);
      return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
    };
    const ringBounds = (pts) => {
      let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
      for (const p of pts) {
        if (p.X < xmin) xmin = p.X;
        if (p.X > xmax) xmax = p.X;
        if (p.Y < ymin) ymin = p.Y;
        if (p.Y > ymax) ymax = p.Y;
      }
      return { xmin, xmax, ymin, ymax };
    };
    const ringsCross = (a, b) => {
      for (let i = 0; i < a.length; i++) {
        const a1 = a[i], a2 = a[(i + 1) % a.length];
        for (let j = 0; j < b.length; j++) {
          if (segInter(a1, a2, b[j], b[(j + 1) % b.length])) return true;
        }
      }
      return false;
    };
    const distToSeg = (p, a, b) => {
      const dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy;
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.X - a.X) * dx + (p.Y - a.Y) * dy) / l2));
      return Math.hypot(p.X - (a.X + t * dx), p.Y - (a.Y + t * dy));
    };
    const maxPen = (a, b) => {
      let mx = 0;
      const bRings = [b.outer, ...b.holes];
      for (const p of a.outer) {
        if (!inSolid(p, b)) continue;
        let md = Infinity;
        for (const r of bRings) {
          for (let i = 0; i < r.length; i++) {
            md = Math.min(md, distToSeg(p, r[i], r[(i + 1) % r.length]));
          }
        }
        mx = Math.max(mx, md);
      }
      return mx;
    };

    for (const spacing of [0.2, 0]) {
      const nest = new SvgNest();
      const root = nest.parseSvg(svgWithBin);
      nest.setBin(root.querySelector('#bin'));
      nest.config({
        spacing,
        curveTolerance: 0.3,
        rotations: 4,
        populationSize: 6,
        useHoles: true,
        workerUrl
      });

      const result = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          nest.stop();
          reject(new Error('Test timed out'));
        }, 15000);
        let evals = 0;
        let latest = null;
        nest.start(() => {}, (svgList, efficiency, placedParts, totalParts) => {
          evals++;
          if (svgList) {
            latest = { svgList, efficiency, placedParts, totalParts };
          }
          if (evals >= 3 && latest) {
            clearTimeout(timeout);
            nest.stop();
            resolve(latest);
          }
        });
      });

      expect(result.placedParts).toBe(26);
      expect(result.totalParts).toBe(26);
      expect(result.svgList.length).toBeGreaterThanOrEqual(1);

      let rawOverlaps = 0;
      let maxPenetration = 0;
      for (const binSvg of result.svgList) {
        const groups = Array.from(binSvg.querySelectorAll('g'));
        const shapes = groups.map((g) => {
          const m = /translate\(([-\d.e+]+)\s+([-\d.e+]+)\)\s*rotate\(([-\d.e+]+)\)/.exec(g.getAttribute('transform'));
          const tx = +m[1], ty = +m[2], rad = (+m[3]) * Math.PI / 180;
          const c = Math.cos(rad), s = Math.sin(rad);
          const transform = (pts) => pts.map(p => ({ X: p.X * c - p.Y * s + tx, Y: p.X * s + p.Y * c + ty }));
          const outer = transform(parsePathRing(g.children[0].getAttribute('d')));
          const holes = Array.from(g.children).slice(1).map(h => transform(parsePathRing(h.getAttribute('d'))));
          return { outer, holes, bounds: ringBounds(outer) };
        });

        for (let i = 0; i < shapes.length; i++) {
          for (let j = i + 1; j < shapes.length; j++) {
            const a = shapes[i], b = shapes[j];
            if (a.bounds.xmax <= b.bounds.xmin || b.bounds.xmax <= a.bounds.xmin ||
                a.bounds.ymax <= b.bounds.ymin || b.bounds.ymax <= a.bounds.ymin) {
              continue;
            }
            if (spacing > 0) {
              const aRings = [a.outer, ...a.holes];
              const bRings = [b.outer, ...b.holes];
              const boundaryCross = aRings.some(ar => bRings.some(br => ringsCross(ar, br)));
              const solidInside = a.outer.some(p => inSolid(p, b)) || b.outer.some(p => inSolid(p, a));
              if (boundaryCross || solidInside) {
                rawOverlaps++;
              }
            } else {
              maxPenetration = Math.max(maxPenetration, maxPen(a, b), maxPen(b, a));
            }
          }
        }
      }
      if (spacing > 0) {
        expect(rawOverlaps).toBe(0);
      } else {
        expect(maxPenetration).toBeLessThan(1e-4);
      }
    }
  }, 15000);
});

describe('SvgNest API Edge Cases', () => {
  it('should return false if starting without SVG or bin', () => {
    const nest = new SvgNest();
    expect(nest.start()).toBe(false);
  });

  it('should throw error on invalid SVG string', () => {
    const nest = new SvgNest();
    expect(() => nest.parseSvg('not an svg')).toThrow();
  });
});