import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { copy } from './content.js';

const root = dirname(fileURLToPath(import.meta.url));
const read = file => readFileSync(resolve(root, file), 'utf8');
const html = read('index.html');
const app = read('app.js');
const css = read('styles.css');
const info = JSON.parse(read('app-info.json'));
const expectedScreens = info.screenshotCount;
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(new Set(ids).size, ids.length, 'Duplicate HTML IDs');
const siteLanguages = ['de', 'ar', 'en'];
const screenTypes = ['exam', 'library', 'progress', 'home', 'language'];
assert.deepEqual(Object.keys(copy).sort(), [...siteLanguages].sort());
for (const lang of siteLanguages) {
  assert(html.includes('data-lang="' + lang + '"'), 'Missing locale control ' + lang);
  assert.deepEqual(Object.keys(copy[lang]).sort(), Object.keys(copy.de).sort(), 'Missing locale keys for ' + lang);
  for (const match of html.matchAll(/data-(?:t|placeholder|aria)="([^"]+)"/g)) {
    assert.equal(typeof copy[lang][match[1]], 'string', `${lang}: ${match[1]}`);
  }
  assert.equal(copy[lang].demoQs.length, 3);
  assert.equal(copy[lang].screenshotNames.length, screenTypes.length);
  assert.equal(copy[lang].screenshotNotes.length, screenTypes.length);
  for (const q of copy[lang].demoQs) {
    assert(q.good.length && q.good.every(index => index < q.answers.length));
  }
}
for (const match of app.matchAll(/\$\('#([\w-]+)'\)/g)) {
  assert(ids.includes(match[1]), `Missing controller target: ${match[1]}`);
}
for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
  const target = match[1];
  if (!/^(https?:|mailto:)/.test(target)) assert(existsSync(resolve(root, target)), `Missing asset: ${target}`);
}
for (const match of html.matchAll(/href="#([\w-]+)"/g)) {
  assert(ids.includes(match[1]), `Missing internal anchor: ${match[1]}`);
}
for (const match of css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)) {
  assert(existsSync(resolve(root, match[1])), `Missing font: ${match[1]}`);
}
function files(dir) {
  return readdirSync(dir).flatMap(name => {
    const file = resolve(dir, name);
    return statSync(file).isDirectory() ? files(file) : [file];
  });
}
const all = files(root);
for (const file of all) {
  assert(!/\.(apk|mp4|sqlite|db|keystore|jks|pem|key)$/i.test(file), `Private app material in site: ${file}`);
  assert(!/(credentials|question-bank)/i.test(file), `Private file in site: ${file}`);
}
assert.equal(all.filter(file => /screens\/.*\.jpg$/.test(file)).length, expectedScreens);
const provenance = JSON.parse(read('screenshots.json'));
assert.equal(provenance.length, expectedScreens);
for (const lang of siteLanguages) {
  for (const screen of screenTypes) {
    const file = 'assets/screens/' + screen + '-' + lang + '.jpg';
    assert(provenance.some(shot => shot.file === file && shot.language === lang), 'Missing Android capture ' + file);
  }
}
assert.match(info.catalogueDate, /^\d{4}-\d{2}-\d{2}$/);
for (const shot of provenance) {
  const digest = createHash('sha256').update(readFileSync(resolve(root, shot.file))).digest('hex');
  assert.equal(digest, shot.sha256, 'Screenshot differs from recorded capture: ' + shot.file);
  assert.equal(shot.origin, 'Android app screenshot');
}
assert.equal(info.languages.length, 13);
assert.equal(new Set(info.languages.map(language => language.code)).size, info.languages.length);
assert(Number.isFinite(info.subscription.monthlyPrice) && info.subscription.monthlyPrice > 0);
assert.match(info.subscription.currency, /^[A-Z]{3}$/);
assert.equal(info.subscription.billingPeriod, 'month');
const productConfig = resolve(root, '../product.json');
if (existsSync(productConfig)) {
  const product = JSON.parse(readFileSync(productConfig));
  assert.deepEqual(info.subscription, product.subscription, 'Refresh pricing from product.json');
  assert.equal(info.freeQuestionLimit, product.monetization.freeQuestionLimit);
}
assert.equal(info.questions, 1169);
assert.equal(info.videos, 168);
assert.equal(info.basicTopics + info.classBTopics, info.topics);
assert.match(info.version, /^\d+\.\d+\.\d+$/);
const parentConfig = resolve(root, '../app.json');
if (existsSync(parentConfig)) {
  const config = JSON.parse(readFileSync(parentConfig)).expo;
  assert.equal(info.version, config.version, 'Refresh website version metadata');
  assert.equal(info.build, config.android.versionCode, 'Refresh website build metadata');
}
console.log(`Showcase OK: ${siteLanguages.length} complete locales, ${expectedScreens} real screenshots, shared pricing, ${all.length} website-only files, app ${info.version}`);
