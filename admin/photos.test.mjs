import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import sharp from 'sharp';
import { isAllowed } from './integration.mjs';
import { createLibrary } from './photos.mjs';

let root, library;
const json = (file) => JSON.parse(fs.readFileSync(path.join(root, 'src/data', file), 'utf8'));
const picture = (width, height) => sharp({ create: { width, height, channels: 3, background: '#fc2' } });

beforeEach(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'bocalan-admin-'));
  fs.mkdirSync(path.join(root, 'src/data'), { recursive: true });
  fs.mkdirSync(path.join(root, 'public/images'), { recursive: true });
  const put = (file, data) => fs.writeFileSync(path.join(root, 'src/data', file), JSON.stringify(data));
  for (const file of ['assistance', 'courses', 'collaborate', 'news']) put(`${file}.json`, {});
  put('home.json', { hero: { title: 'Portada', image: { src: '/images/a.webp', alt: 'A' } } });
  put('about.json', { team: { title: 'Equipo', items: [{ name: 'Ana', src: '/images/a.webp' }] } });
  put('programs.json', { items: [{ slug: 'terapia', title: 'Terapia', image: { src: '/images/a.webp', alt: 'A' } }] });
  put('image-sizes.json', { '/images/a.webp': [20, 10], '/images/b.webp': [30, 10] });
  await picture(20, 10).webp().toFile(path.join(root, 'public/images/a.webp'));
  await picture(30, 10).webp().toFile(path.join(root, 'public/images/b.webp'));
  library = createLibrary(root);
});

test('lists every slot with its page, and where each photo is used', async () => {
  const { slots, photos } = await library.list();
  assert.deepEqual(slots.map((s) => [s.page, s.label, s.url]), [
    ['Inicio', 'Portada', '/'],
    ['Terapia', 'Foto del encabezado', '/terapia/'],
    ['Nosotros', 'Equipo · Ana', '/nosotros/'],
  ]);
  assert.equal(photos.find((p) => p.src === '/images/a.webp').uses.length, 3);
  assert.deepEqual(photos.find((p) => p.src === '/images/b.webp').uses, []);
});

test('changes only the chosen slot and its description', async () => {
  await library.assign({ file: 'home.json', path: ['hero', 'image'], src: '/images/b.webp', alt: ' Nueva ' });
  assert.deepEqual(json('home.json').hero, { title: 'Portada', image: { src: '/images/b.webp', alt: 'Nueva' } });
  assert.equal(json('about.json').team.items[0].src, '/images/a.webp');
});

test('rejects unknown sections, unknown photos and empty descriptions', async () => {
  const base = { file: 'home.json', path: ['hero', 'image'], src: '/images/b.webp', alt: 'x' };
  await assert.rejects(library.assign({ ...base, file: '../../package.json' }), /sección/);
  await assert.rejects(library.assign({ ...base, path: ['hero'] }), /sección/);
  await assert.rejects(library.assign({ ...base, src: '/images/../../x.webp' }), /galería/);
  await assert.rejects(library.assign({ ...base, alt: ' ' }), /descripción/);
  assert.equal(json('home.json').hero.image.src, '/images/a.webp');
});

test('uploads are resized to WebP and never overwrite a photo', async () => {
  const big = await picture(4000, 2000).jpeg().toBuffer();
  assert.equal(await library.add('Mí Foto (1).JPG', big), '/images/fotos/mi-foto-1.webp');
  assert.equal(await library.add('Mí Foto (1).JPG', big), '/images/fotos/mi-foto-1-2.webp');
  assert.deepEqual(json('image-sizes.json')['/images/fotos/mi-foto-1.webp'], [1920, 960]);
  await assert.rejects(library.add('x.jpg', Buffer.from('no')), /JPG/);
});

test('deletes only photos that are not in use', async () => {
  await assert.rejects(library.remove('/images/a.webp'), /usando/);
  await assert.rejects(library.remove('/images/../../src/data/home.json'), /galería/);
  await library.remove('/images/b.webp');
  assert.equal(fs.existsSync(path.join(root, 'public/images/b.webp')), false);
  assert.equal('/images/b.webp' in json('image-sizes.json'), false);
});

test('answers only this computer and this page', () => {
  const ok = { address: '127.0.0.1', method: 'PUT', headers: { host: 'localhost:4321', origin: 'http://localhost:4321', 'x-admin': '1' } };
  assert.equal(isAllowed(ok), true);
  assert.equal(isAllowed({ ...ok, address: '192.168.1.9' }), false);
  assert.equal(isAllowed({ ...ok, headers: { ...ok.headers, host: 'evil.test' } }), false);
  assert.equal(isAllowed({ ...ok, headers: { ...ok.headers, origin: 'http://evil.test' } }), false);
  assert.equal(isAllowed({ ...ok, headers: { host: 'localhost:4321' } }), false);
});
