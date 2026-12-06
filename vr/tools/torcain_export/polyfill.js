import { createCanvas, Canvas, ImageData, Image } from '@napi-rs/canvas';
globalThis.ImageData = ImageData;
globalThis.Image = Image;
globalThis.window = globalThis;
globalThis.self = globalThis;
globalThis.HTMLCanvasElement = Canvas;
Canvas.prototype.toBlob = function (cb, type) { cb(new Blob([this.toBuffer(type || 'image/png')], { type: type || 'image/png' })); };
Canvas.prototype.addEventListener = function () {};
Canvas.prototype.style = {};
globalThis.document = {
  createElement: (t) => (t === 'canvas' ? createCanvas(64, 64) : { style: {}, appendChild() {}, setAttribute() {}, addEventListener() {} }),
  createElementNS: (ns, t) => globalThis.document.createElement(t),
  body: { appendChild() {} }, addEventListener() {},
};
globalThis.requestAnimationFrame = (f) => setTimeout(f, 16);
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
try { Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true }); } catch (e) {}
globalThis.FileReader = class {
  readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); this.onload && this.onload({ target: this }); }); }
  readAsDataURL(b) { b.arrayBuffer().then(r => { this.result = 'data:' + (b.type || 'application/octet-stream') + ';base64,' + Buffer.from(r).toString('base64'); this.onloadend && this.onloadend(); this.onload && this.onload({ target: this }); }); }
};
// builders that pick looks at random get the same look every run
let s = 12345;
export function seedRandom(v) { s = v >>> 0 || 1; }
Math.random = function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
Canvas.prototype.convertToBlob = function (o) { const t = (o && o.type) || 'image/png'; return Promise.resolve(new Blob([this.toBuffer(t)], { type: t })); };
{
  const P = Object.getPrototypeOf(createCanvas(1, 1));
  P.toBlob = function (cb, type) { cb(new Blob([this.toBuffer(type || 'image/png')], { type: type || 'image/png' })); };
  P.convertToBlob = function (o) { const t = (o && o.type) || 'image/png'; return Promise.resolve(new Blob([this.toBuffer(t)], { type: t })); };
  if (!P.addEventListener) P.addEventListener = function () {};
  globalThis.HTMLCanvasElement = P.constructor;
}
