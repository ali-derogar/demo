#!/usr/bin/env node
/**
 * بررسی خروجی build: وجود همه‌ی دموهای ثبت‌شده، تصاویر پیش‌نمایش و سلامت فایل‌ها.
 */
import { readFile, access, stat, readdir } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoIds } from './lib/demos.mjs';

const DIST = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const DEMOS = await demoIds();
const PREVIEW_SLOTS = DEMOS;

const problems = [];

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function countImages(dir) {
  let total = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) total += await countImages(join(dir, entry.name));
    else if (/\.(webp|jpe?g|png|avif)$/i.test(entry.name)) total += 1;
  }
  return total;
}

// ۱) صفحه‌ی گالری
if (!(await exists(join(DIST, 'index.html')))) problems.push('dist/index.html یافت نشد');

// ۲) هر دمو باید index.html داشته باشد
const demoReport = [];
for (const slug of DEMOS) {
  const dir = join(DIST, 'demos', slug);
  if (!(await exists(join(dir, 'index.html')))) {
    problems.push(`dist/demos/${slug}/index.html وجود ندارد`);
    continue;
  }
  if (slug === 'roban') for (const file of ['app.js', 'products.js', 'scene.js']) {
    if (!(await exists(join(dir, file)))) problems.push(`roban: ${file} در خروجی build نیست`);
  }
  if (slug === 'aura') for (const file of ['app.js', 'services.js', 'scene.js']) {
    if (!(await exists(join(dir, file)))) problems.push(`aura: ${file} در خروجی build نیست`);
  }
  if (slug === 'vector') for (const file of ['app.js', 'products.js', 'scene.js']) {
    if (!(await exists(join(dir, file)))) problems.push(`vector: ${file} در خروجی build نیست`);
  }
  if (slug === 'pizza') for (const file of ['app.js', 'assets/pizza-scene.js', 'assets/img/pizza-poster.webp', 'assets/Three-LICENSE.txt']) {
    if (!(await exists(join(dir, file)))) problems.push(`pizza: ${file} در خروجی build نیست`);
  }
  if (slug === 'vector') {
    try {
      const manifest = JSON.parse(await readFile(join(dir, 'assets/collection/ATTRIBUTION.json'), 'utf8'));
      for (const entry of manifest.files) if (!(await exists(join(dir, 'assets/collection', entry.file)))) problems.push(`vector: دارایی کالکشن ${entry.file} در خروجی نیست`);
      for (const file of ['draco_decoder.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm']) if (!(await exists(join(dir, 'assets/collection/draco', file)))) problems.push(`vector: رمزگشای محلی ${file} در خروجی نیست`);
    } catch { problems.push('vector: فهرست دارایی‌های کالکشن در خروجی موجود یا معتبر نیست'); }
  }
  const html = await readFile(join(dir, 'index.html'), 'utf8');
  const images = await countImages(join(dir, 'assets'));
  if (!/<html[^>]*\blang=["']fa["']/i.test(html)) problems.push(`${slug}: lang="fa" ندارد`);
  if (!/<html[^>]*\bdir=["']rtl["']/i.test(html)) problems.push(`${slug}: dir="rtl" ندارد`);
  if (/github\.com|github|گیت‌هاب/i.test(html)) problems.push(`${slug}: نشانی گیت‌هاب در HTML عمومی است`);
  if (/https?:\/\/(?!fonts\.)[^"')\s]*\.(jpe?g|png|webp|avif)/i.test(html))
    problems.push(`${slug}: تصویر دوربردی (URL بیرونی) در HTML استفاده شده`);
  const returnNav = html.match(/<nav\b[^>]*\bclass="demo-return"[^>]*>([\s\S]*?)<\/nav>/i)?.[1] ?? '';
  if (!/<a\b[^>]*\bhref="\/#demos"[^>]*>[\s\S]*?بازگشت به صفحه اصلی/.test(returnNav))
    problems.push(`${slug}: لینک بازگشت به صفحه‌ی اصلی در نوار ثابت وجود ندارد`);
  if (!html.includes('href="../shared/navigation.css"'))
    problems.push(`${slug}: استایل نوار بازگشت بارگذاری نمی‌شود`);
  demoReport.push({ slug, images });
}

if (!(await exists(join(DIST, 'demos', 'shared', 'navigation.css'))))
  problems.push('استایل مشترک نوار بازگشت در خروجی build وجود ندارد');

// ۳) تصاویر پیش‌نمایش گالری
for (const slug of PREVIEW_SLOTS) {
  const file = join(DIST, 'images', 'previews', `${slug}.webp`);
  if (!(await exists(file))) {
    problems.push(`پیش‌نمایش dist/images/previews/${slug}.webp وجود ندارد`);
    continue;
  }
  const { size } = await stat(file);
  if (size < 4000) problems.push(`پیش‌نمایش ${slug}.webp غیرمنطقی کوچک است (${size}B)`);
}

console.log('\n── خلاصه‌ی build ──');
for (const item of demoReport) console.log(`  ✔ /demos/${item.slug}/  (${item.images} تصویر محلی)`);

if (problems.length) {
  console.error('\n✖ مشکلات:');
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log('  ✔ همه‌ی بررسی‌های ساختاری پاس شد\n');
