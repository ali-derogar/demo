import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { JSDOM, VirtualConsole } from 'jsdom';
import { cleanSelection, defaultSelection, money, normalizePhone, orderErrors, pricePizza } from '../../public/demos/pizza/builder.js';
import { source } from './helpers.mjs';

const html = await readFile(new URL('../../public/demos/pizza/index.html', import.meta.url), 'utf8');
const script = await build({ entryPoints: [new URL('../../public/demos/pizza/app.js', import.meta.url).pathname], bundle: true, write: false, platform: 'browser', format: 'iife', globalName: 'Pizza' });

function pizza(t) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => errors.push(error));
  const dom = new JSDOM(html, { url: 'http://localhost/demos/pizza/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole });
  const w = dom.window;
  w.__PIZZA_NO_AUTOBOOT__ = true;
  w.__PIZZA_NO_SCENE__ = true;
  w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); };
  let fetchCalls = 0;
  w.fetch = () => { fetchCalls += 1; throw new Error('The demo must not send data'); };
  w.localStorage.clear();
  w.eval(script.outputFiles[0].text);
  const app = w.Pizza.mountPizza();
  const q = (selector) => w.document.querySelector(selector);
  const click = (selector) => { const element = q(selector); assert.ok(element, selector); element.click(); return element; };
  const fill = (selector, value) => { const element = q(selector); element.value = value; return element; };
  t.after(() => { app.dispose(); assert.deepEqual(errors, []); assert.equal(fetchCalls, 0); w.close(); });
  return { w, q, click, fill, app };
}

test('Pizza is registered between Roban and Nabz with a rendered Three.js preview', async () => {
  const { projects } = await source('src/data/projects.ts');
  assert.deepEqual(projects.slice(0, 4).map((project) => project.id), ['vector', 'roban', 'pizza', 'nabz']);
  const project = projects.find((item) => item.id === 'pizza');
  assert.equal(project.url, '/demos/pizza/');
  assert.equal(project.preview, '/images/previews/pizza.webp');
  assert.equal(project.visual.layout, 'pizza');
  const manifest = JSON.parse(await readFile(new URL('../../public/images/previews/ATTRIBUTION.json', import.meta.url), 'utf8'));
  const preview = manifest.find((item) => item.demo === 'pizza');
  assert.equal(preview.origin, 'rendered');
  assert.equal(preview.generator, 'scripts/generate-previews.mjs');
  assert.equal(preview.width, 1200);
  assert.equal(preview.height, 800);
  assert.ok(preview.derivedFrom.includes('public/demos/pizza/assets/img/pizza-poster.webp'));
  assert.match(preview.license, /MIT/);
});

test('Pizza ships a local procedural WebGL scene, a real poster and an accessible SVG fallback', async () => {
  const sceneSource = await readFile(new URL('../../scripts/pizza-scene.js', import.meta.url), 'utf8');
  const sceneBundle = await readFile(new URL('../../public/demos/pizza/assets/pizza-scene.js', import.meta.url));
  const poster = await readFile(new URL('../../public/demos/pizza/assets/img/pizza-poster.webp', import.meta.url));
  const license = await readFile(new URL('../../public/demos/pizza/assets/Three-LICENSE.txt', import.meta.url), 'utf8');
  const attribution = JSON.parse(await readFile(new URL('../../public/demos/pizza/assets/ATTRIBUTION.json', import.meta.url), 'utf8'));
  assert.match(sceneSource, /export function mountPizzaScene/);
  assert.match(sceneSource, /new THREE\.WebGLRenderer/);
  assert.match(sceneSource, /IntersectionObserver/);
  assert.match(sceneSource, /pointerdown/);
  assert.ok(sceneBundle.length > 100000);
  assert.ok(poster.length > 20000);
  assert.match(license, /The MIT License/);
  const rendered = attribution.find((item) => item.file === 'img/pizza-poster.webp');
  assert.equal(rendered.origin, 'rendered');
  assert.equal(rendered.generator, 'scripts/render-pizza-poster.mjs');
  assert.ok(rendered.derivedFrom.includes('scripts/pizza-scene.js'));
  assert.match(html, /id="pizza-canvas"/);
  assert.match(html, /id="pizza-poster"/);
  assert.match(html, /id="pizza-svg"/);
});

test('Pizza pricing combines size, dough, sauce, cheese, toppings and quantity', () => {
  const base = pricePizza(defaultSelection());
  assert.equal(base.unit, 434000);
  assert.equal(base.total, 434000);
  assert.equal(base.lines.find((line) => line.id === 'size').amount, 359000);
  assert.equal(pricePizza({ ...defaultSelection(), size: 'large' }).unit, 504000);
  assert.equal(pricePizza({ ...defaultSelection(), dough: 'stuffed' }).unit, 469000);
  assert.equal(pricePizza({ ...defaultSelection(), sauce: 'pesto', cheese: 'blend' }).unit, 514000);
  assert.equal(pricePizza({ ...defaultSelection(), quantity: 3 }).total, 1302000);
  assert.equal(pricePizza({ ...defaultSelection(), size: 'small', dough: 'stuffed', sauce: 'pesto', cheese: 'blend', toppings: ['pepperoni', 'mushroom', 'olive', 'corn'], quantity: 2 }).total, 1048000);
});

test('Pizza selection cleaning rejects forged and duplicate options and clamps quantity', () => {
  const cleaned = cleanSelection({ size: '__proto__', dough: 'unknown', sauce: 'tomato', cheese: 'none', toppings: ['olive', 'olive', 'unknown'], quantity: 99 });
  assert.deepEqual(cleaned, { size: 'medium', dough: 'classic', sauce: 'tomato', cheese: 'none', toppings: ['olive'], quantity: 6 });
  assert.equal(cleanSelection({ ...defaultSelection(), quantity: 0 }).quantity, 1);
  assert.equal(cleanSelection({ ...defaultSelection(), quantity: 2.9 }).quantity, 2);
  assert.equal(cleanSelection(null).size, 'medium');
});

test('Demo order validation accepts Persian and Arabic phone digits with simple separators', () => {
  assert.equal(normalizePhone('۰۹۱۲ ۳۴۵ ۶۷۸۹'), '09123456789');
  assert.equal(normalizePhone('٠٩١٢-٣٤٥-٦٧٨٩'), '09123456789');
  assert.equal(normalizePhone('+98 912 345 6789'), '09123456789');
  assert.deepEqual(orderErrors({ name: 'علی', phone: '۰۹۱۲۳۴۵۶۷۸۹' }), {});
  assert.ok(orderErrors({ name: 'ع', phone: '123' }).name);
  assert.ok(orderErrors({ name: 'علی', phone: '123' }).phone);
  assert.equal(money(434000), '۴۳۴٬۰۰۰');
});

test('Pizza controls update the SVG, itemized summary, quantity and both live totals without replacing inputs', (t) => {
  const { w, q, click, app } = pizza(t);
  assert.equal(q('#pizza-art').dataset.scene, 'fallback');
  const sizeInput = q('input[name="size"][value="small"]');
  sizeInput.focus();
  sizeInput.click();
  assert.equal(w.document.activeElement, sizeInput);
  assert.equal(q('#preview-size').textContent, '۲۴ سانتی‌متر');
  assert.equal(q('#pizza-art').dataset.size, 'small');
  assert.match(q('#unit-total').textContent, /۳۶۴٬۰۰۰/);
  click('input[name="dough"][value="stuffed"]');
  assert.equal(q('#stuffed-crust').hasAttribute('hidden'), false);
  click('input[name="sauce"][value="pesto"]');
  assert.equal(q('#sauce-layer').getAttribute('fill'), 'url(#pesto-fill)');
  click('input[name="cheese"][value="blend"]');
  assert.equal(q('#cheese-blend-layer').hasAttribute('hidden'), false);
  click('input[name="toppings"][value="olive"]');
  assert.equal(q('#topping-olive').hasAttribute('hidden'), false);
  click('#quantity-plus'); click('#quantity-plus');
  assert.equal(q('#quantity-value').textContent, '۳');
  assert.match(q('#order-total').textContent, /۱٬۵۱۲٬۰۰۰/);
  assert.match(q('#mobile-total').textContent, /۱٬۵۱۲٬۰۰۰/);
  assert.equal(q('#order-total').getAttribute('aria-live'), 'polite');
  assert.match(q('#price-lines').textContent, /پپرونی/);
  assert.match(q('#price-lines').textContent, /قارچ/);
  click('input[name="toppings"][value="pepperoni"]');
  click('input[name="toppings"][value="mushroom"]');
  click('input[name="toppings"][value="olive"]');
  click('input[name="cheese"][value="none"]');
  assert.equal(q('#cheese-layer').hasAttribute('hidden'), true);
  assert.equal(q('#cheese-blend-layer').hasAttribute('hidden'), true);
  assert.equal(q('#topping-pepperoni').hasAttribute('hidden'), true);
  assert.equal(q('#preview-toppings').textContent, 'بدون مواد اضافه');
  assert.match(q('#order-total').textContent, /۱٬۱۰۷٬۰۰۰/);
  click('#quantity-minus'); click('#quantity-minus');
  assert.equal(q('#quantity-minus').disabled, true);
  for (let index = 0; index < 8; index++) click('#quantity-plus');
  assert.equal(q('#quantity-value').textContent, '۶');
  assert.equal(q('#quantity-plus').disabled, true);
  assert.equal(app.getState().selection.quantity, 6);
});

test('Pizza order validates, reviews, edits and confirms a non-persistent demo receipt', (t) => {
  const { w, q, click, fill, app } = pizza(t);
  q('#order-button').focus();
  click('#order-button');
  assert.equal(q('#order-dialog').open, true);
  assert.equal(q('#customer-view').hidden, false);
  assert.equal(w.document.activeElement, q('#customer-name'));
  click('#customer-form button[type="submit"]');
  assert.equal(q('#customer-name').getAttribute('aria-invalid'), 'true');
  assert.equal(q('#customer-phone').getAttribute('aria-invalid'), 'true');
  assert.equal(w.document.activeElement, q('#customer-name'));
  fill('#customer-name', 'علی');
  fill('#customer-phone', '۰۹۱۲۳۴۵۶۷۸۹');
  click('#customer-form button[type="submit"]');
  assert.equal(q('#review-view').hidden, false);
  assert.equal(q('#customer-view').hidden, true);
  assert.match(q('#review-lines').textContent, /متوسط · ۳۰ سانتی‌متر/);
  assert.match(q('#review-lines').textContent, /پپرونی/);
  assert.match(q('#review-contact').textContent, /علی/);
  assert.match(q('#review-total').textContent, /۴۳۴٬۰۰۰/);
  assert.equal(q('#order-dialog').getAttribute('aria-labelledby'), 'review-title');
  click('#edit-order');
  assert.equal(q('#customer-view').hidden, false);
  assert.equal(q('#customer-name').value, 'علی');
  fill('#customer-name', 'علی رضایی');
  click('#customer-form button[type="submit"]');
  click('#confirm-order');
  assert.equal(q('#success-view').hidden, false);
  assert.match(q('#success-view').textContent, /هیچ سفارش واقعی/);
  assert.match(q('#receipt-total').textContent, /۴۳۴٬۰۰۰/);
  assert.equal(w.localStorage.length, 0);
  const receipt = q('#receipt-total').textContent;
  click('#confirm-order');
  assert.equal(q('#receipt-total').textContent, receipt);
  click('#success-view [data-close-dialog]');
  assert.equal(q('#order-dialog').open, false);
  assert.equal(q('#customer-name').value, '');
  assert.equal(q('#customer-phone').value, '');
  assert.equal(w.document.activeElement, q('#order-button'));
  click('#order-button');
  assert.equal(q('#customer-view').hidden, false);
  assert.equal(q('#customer-name').value, '');
  assert.equal(app.getState().snapshot, null);
});
