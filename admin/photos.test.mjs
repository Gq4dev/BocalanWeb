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
  for (const file of ['assistance', 'courses', 'collaborate']) put(`${file}.json`, {});
  put('home.json', { hero: { title: 'Portada', image: { src: '/images/a.webp', alt: 'A' } } });
  put('about.json', { team: { title: 'Equipo', items: [{ name: 'Ana', src: '/images/a.webp' }] } });
  put('programs.json', { items: [{ slug: 'terapia', title: 'Terapia', image: { src: '/images/a.webp', alt: 'A' } }] });
  put('news.json', { articles: [{ title: 'Vieja', source: 'Diario', url: 'https://a.test/', src: '/images/a.webp' }] });
  put('videos.json', {});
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
    ['Noticias y prensa', 'Vieja', '/noticias/'],
  ]);
  assert.equal(photos.find((p) => p.src === '/images/a.webp').uses.length, 4);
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

const team = 'about.json:team.items';
const ana = { name: 'Ana', src: '/images/a.webp' };

test('adds, edits, moves and removes people', async () => {
  await library.saveItem({ list: team, values: { name: ' Beto ', role: 'Entrenador' }, src: '/images/b.webp' });
  const beto = { name: 'Beto', role: 'Entrenador', src: '/images/b.webp' };
  assert.deepEqual(json('about.json').team.items, [ana, beto]);
  library.moveItem({ list: team, index: 1, was: beto, by: -1 });
  assert.deepEqual(json('about.json').team.items, [beto, ana]);
  await library.saveItem({ list: team, index: 0, was: beto, values: { name: 'Beto', role: 'Instructor' }, src: '/images/a.webp' });
  assert.deepEqual(json('about.json').team.items[0], { name: 'Beto', role: 'Instructor', src: '/images/a.webp' });
  library.removeItem({ list: team, index: 1, was: ana });
  assert.deepEqual(json('about.json').team.items.map((p) => p.name), ['Beto']);
  assert.throws(() => library.removeItem({ list: team, index: 0, was: json('about.json').team.items[0] }), /al menos uno/);
});

test('new articles go first and need a web link', async () => {
  const values = { title: 'Nueva', source: 'Radio', url: 'https://b.test/' };
  await assert.rejects(library.saveItem({ list: 'news.json:articles', values: { ...values, url: 'javascript:alert(1)' }, src: '/images/b.webp' }), /https/);
  await assert.rejects(library.saveItem({ list: 'news.json:articles', values: { ...values, title: '' }, src: '/images/b.webp' }), /Título/);
  await library.saveItem({ list: 'news.json:articles', values, src: '/images/b.webp' });
  assert.deepEqual(json('news.json').articles.map((a) => a.title), ['Nueva', 'Vieja']);
});

test('a dog keeps its framing until the photo changes', async () => {
  fs.writeFileSync(path.join(root, 'src/data/about.json'), JSON.stringify({ dogs: { items: [{ name: 'Uno', src: '/images/b.webp' }] } }));
  const dog = () => json('about.json').dogs.items[0];
  const save = (change) => library.saveItem({ list: 'about.json:dogs.items', index: 0, was: dog(), values: { name: 'Uno' }, src: '/images/b.webp', ...change });
  await save({ focus: { x: 0.41234, y: 0.2, zoom: 1.1 } });
  assert.deepEqual(dog().focus, { x: 0.412, y: 0.2, zoom: 1.1 });
  await save({ values: { name: 'Dos' } });
  assert.equal(dog().focus.x, 0.412);
  await assert.rejects(save({ focus: { x: 'a', y: 0, zoom: 1 } }), /encuadre/);
  const other = json('image-sizes.json');
  await save({ src: await library.add('otra.png', fs.readFileSync(path.join(root, 'public/images/b.webp'))) });
  assert.equal(dog().focus, undefined);
  assert.ok(Object.keys(json('image-sizes.json')).length > Object.keys(other).length);
});

test('Instagram videos need an Instagram link', async () => {
  fs.writeFileSync(path.join(root, 'src/data/videos.json'), JSON.stringify({ instagram: { items: [] } }));
  const item = { list: 'videos.json:instagram.items', src: '/images/b.webp' };
  await assert.rejects(library.saveItem({ ...item, values: { title: 'Uno', url: 'https://youtube.com/watch?v=1' } }), /Instagram/);
  await library.saveItem({ ...item, values: { title: 'Uno', url: 'https://www.instagram.com/reel/Abc-123/' } });
  assert.equal(json('videos.json').instagram.items[0].url, 'https://www.instagram.com/reel/Abc-123/');
});

test('a program without extra photos can gain and lose them', async () => {
  const list = 'programs.json:items.0.photos';
  await library.saveItem({ list, values: { alt: 'Un perro' }, src: '/images/b.webp' });
  assert.deepEqual(json('programs.json').items[0].photos, [{ alt: 'Un perro', src: '/images/b.webp' }]);
  library.removeItem({ list, index: 0, was: { alt: 'Un perro', src: '/images/b.webp' } });
  assert.equal('photos' in json('programs.json').items[0], false);
});

test('an outdated panel cannot change another item', () => {
  assert.throws(() => library.removeItem({ list: team, index: 0, was: { name: 'Otra' } }), /Recargá/);
  assert.throws(() => library.removeItem({ list: 'about.json:team', index: 0, was: ana }), /no existe/);
  assert.equal(json('about.json').team.items.length, 1);
});

test('answers only this computer and this page', () => {
  const ok = { address: '127.0.0.1', method: 'PUT', headers: { host: 'localhost:4321', origin: 'http://localhost:4321', 'x-admin': '1' } };
  assert.equal(isAllowed(ok), true);
  assert.equal(isAllowed({ ...ok, address: '192.168.1.9' }), false);
  assert.equal(isAllowed({ ...ok, headers: { ...ok.headers, host: 'evil.test' } }), false);
  assert.equal(isAllowed({ ...ok, headers: { ...ok.headers, origin: 'http://evil.test' } }), false);
  assert.equal(isAllowed({ ...ok, headers: { host: 'localhost:4321' } }), false);
});
