// Photo library: which photos exist, where each one is used, and the operations the panel offers.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const PAGES = {
  'home.json': ['Inicio', '/'],
  'assistance.json': ['Perros de asistencia', '/perros-de-asistencia/'],
  'programs.json': ['Programas', '/programas/'],
  'courses.json': ['Cursos', '/capacitacion/'],
  'collaborate.json': ['Colaborá', '/colabora/'],
  'about.json': ['Nosotros', '/nosotros/'],
  'news.json': ['Noticias y prensa', '/noticias/'],
  'videos.json': ['Noticias y prensa', '/noticias/#instagram'],
};
const MAX_SIDE = 1920;

const NAME = { key: 'name', label: 'Nombre', required: true };
const TEXT = { key: 'text', label: 'Texto', required: true, long: true };
const URL_FIELD = { key: 'url', label: 'Link', type: 'url' };
const ALT = { key: 'alt', label: 'Descripción de la foto', required: true, long: true, help: 'La leen las personas ciegas con su lector de pantalla. Contá qué se ve.' };

/** Lists whose items can be added, edited, moved and removed. New news go first, everything else last. */
const LISTS = [
  { file: 'home.json', path: ['sponsors', 'items'], title: 'Sponsors', add: 'Agregar sponsor', fields: [NAME, URL_FIELD] },
  { file: 'about.json', path: ['team', 'items'], title: 'Equipo profesional', add: 'Agregar persona', fields: [NAME, { key: 'role', label: 'Rol', required: true, long: true }] },
  { file: 'about.json', path: ['dogs', 'items'], title: 'Staff canino', add: 'Agregar perro', frame: true, fields: [NAME] },
  { file: 'about.json', path: ['memberships', 'items'], title: 'Membresías', add: 'Agregar membresía', fields: [NAME, TEXT, URL_FIELD] },
  { file: 'about.json', path: ['awards', 'items'], title: 'Reconocimientos', add: 'Agregar reconocimiento', fields: [NAME, TEXT] },
  { file: 'news.json', path: ['articles'], title: 'Notas', add: 'Agregar nota', first: true, fields: [{ key: 'title', label: 'Título', required: true }, { key: 'source', label: 'Medio', required: true }, { key: 'date', label: 'Fecha, por ejemplo: Julio de 2019' }, { ...URL_FIELD, required: true }] },
  { file: 'videos.json', path: ['instagram', 'items'], title: 'Videos de Instagram', add: 'Agregar video de Instagram', first: true, fields: [{ key: 'title', label: 'Título', required: true }, { key: 'url', label: 'Link del video en Instagram', type: 'url', instagram: true, required: true }] },
];

export class UserError extends Error {}

export function createLibrary(root) {
  const dataDir = path.join(root, 'src/data');
  const publicDir = path.join(root, 'public');
  const sizesFile = path.join(dataDir, 'image-sizes.json');
  const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
  const write = (file, data) => {
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2) + '\n');
    fs.renameSync(`${file}.tmp`, file);
  };
  const diskPath = (src) => path.join(publicDir, ...src.split('/').filter(Boolean));

  const files = () =>
    fs
      .readdirSync(path.join(publicDir, 'images'), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.(webp|png|jpe?g|avif|svg)$/i.test(entry.name))
      .map((entry) => '/' + path.relative(publicDir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));

  function lists() {
    const programs = read(path.join(dataDir, 'programs.json')).items.map((item, i) => ({
      file: 'programs.json', path: ['items', String(i), 'photos'], title: 'Más fotos', add: 'Agregar foto', fields: [ALT], optional: true, page: item.title, url: `/${item.slug}/`,
    }));
    return [...LISTS.map((list) => ({ ...list, page: PAGES[list.file][0], url: PAGES[list.file][1] })), ...programs].map((list) => ({ ...list, id: `${list.file}:${list.path.join('.')}` }));
  }

  function slots() {
    const known = lists();
    const found = [];
    for (const [file, [page, url]] of Object.entries(PAGES)) {
      const visit = (node, keys, titles) => {
        if (!node || typeof node !== 'object') return;
        const own = node.title ?? node.name;
        const chain = own && keys.length ? [...titles, own] : titles;
        if (typeof node.src === 'string' && node.src.startsWith('/images/')) {
          const program = file === 'programs.json' && keys[0] === 'items' ? titles[0] : null;
          const last = keys.at(-1);
          let label = (program ? chain.slice(1) : chain).slice(-2).join(' · ');
          if (last === 'image' && keys.length === (program ? 3 : 1)) label = 'Foto del encabezado';
          if (last === 'logo') label += ' · Logo';
          if (keys.at(-2) === 'photos') label = `Foto ${Number(last) + 1}`;
          const list = known.find((item) => item.file === file && item.path.join('/') === keys.slice(0, -1).join('/'));
          found.push({
            ...(list ? { list: list.id, index: Number(last) } : {}),
            fields: list ? list.fields : 'alt' in node ? [ALT] : [],
            file,
            path: keys,
            page: program ?? page,
            url: program ? `/${read(path.join(dataDir, file)).items[keys[1]].slug}/` : url,
            label: label || 'Foto',
            src: node.src,
            alt: 'alt' in node ? node.alt : null,
            values: node,
          });
        }
        for (const key of Object.keys(node)) visit(node[key], [...keys, key], chain);
      };
      visit(read(path.join(dataDir, file)), [], []);
    }
    return found;
  }

  /** Photos named directly in the code, such as the logo. */
  function fixed(all) {
    const code = ['src', 'documents']
      .map((folder) => path.join(root, folder))
      .filter((folder) => fs.existsSync(folder))
      .flatMap((folder) => fs.readdirSync(folder, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile() && /\.(astro|ts|css|html)$/.test(entry.name))
      .map((entry) => fs.readFileSync(path.join(entry.parentPath, entry.name), 'utf8'))
      .join('\n');
    return new Set(all.filter((src) => code.includes(src)));
  }

  async function dimensions(all) {
    const sizes = read(sizesFile);
    const missing = all.filter((src) => !sizes[src]);
    for (const src of missing) {
      const { width, height } = await sharp(diskPath(src)).metadata();
      sizes[src] = [width, height];
    }
    return sizes;
  }

  async function list() {
    const all = files();
    const used = slots();
    const inCode = fixed(all);
    const sizes = await dimensions(all);
    const photos = all.map((src) => {
      const stat = fs.statSync(diskPath(src));
      const uses = used.filter((slot) => slot.src === src).map((slot) => `${slot.page}: ${slot.label}`);
      if (inCode.has(src)) uses.push('Fija en el diseño o en el PDF');
      return { src, width: sizes[src][0], height: sizes[src][1], bytes: stat.size, added: stat.mtimeMs, uses };
    });
    return { slots: used, photos, lists: lists() };
  }

  async function assign({ file, path: keys, src, alt }) {
    if (!Object.hasOwn(PAGES, file) || !Array.isArray(keys)) throw new UserError('Esa sección no existe.');
    if (!files().includes(src)) throw new UserError('Esa foto ya no está en la galería.');
    if (!slots().some((slot) => slot.file === file && slot.path.join('/') === keys.join('/'))) throw new UserError('Esa sección no existe.');
    const sizes = await dimensions([src]);
    const target = path.join(dataDir, file);
    const data = read(target);
    const node = keys.reduce((value, key) => value[key], data);
    if ('alt' in node) {
      if (typeof alt !== 'string' || !alt.trim()) throw new UserError('Escribí una descripción de la foto.');
      node.alt = alt.trim();
    }
    node.src = src;
    // The size goes first: a page never points to a photo without a known size.
    write(sizesFile, sizes);
    write(target, data);
  }

  /** Applies a change to one list. `was` is the item as the panel saw it, so an outdated tab cannot change another one. */
  function editList(id, index, was, change) {
    const list = lists().find((item) => item.id === id);
    if (!list) throw new UserError('Esa sección no existe.');
    const target = path.join(dataDir, list.file);
    const data = read(target);
    const parent = list.path.slice(0, -1).reduce((value, key) => value[key], data);
    const items = (parent[list.path.at(-1)] ??= []);
    if (index !== null && (!Number.isInteger(index) || !items[index] || JSON.stringify(items[index]) !== JSON.stringify(was)))
      throw new UserError('La sección cambió desde que abriste el panel. Recargá la página.');
    change(items, list);
    if (!items.length) delete parent[list.path.at(-1)];
    write(target, data);
  }

  function checked(list, values, previous = {}) {
    const item = { ...previous };
    for (const field of list.fields) {
      const value = String(values?.[field.key] ?? '').trim();
      if (!value && field.required) throw new UserError(`Falta completar: ${field.label}.`);
      if (value && field.type === 'url' && !(URL.canParse(value) && /^https?:$/.test(new URL(value).protocol))) throw new UserError('El link tiene que empezar con https://');
      if (field.instagram && !/^https:\/\/(www\.)?instagram\.com\/([\w.]+\/)?(p|reel|tv)\/[\w-]+/.test(value)) throw new UserError('Pegá el link de un video de Instagram, como https://www.instagram.com/reel/…');
      if (value) item[field.key] = value;
      else delete item[field.key];
    }
    return item;
  }

  /** Where the photo sits inside the badge. */
  function framed({ x, y, zoom }) {
    const round = (value) => Math.round(value * 1000) / 1000;
    if (![x, y, zoom].every(Number.isFinite) || x < -1 || x > 2 || y < -1 || y > 2 || zoom < 0.5 || zoom > 4) throw new UserError('El encuadre de la foto no es válido.');
    return { x: round(x), y: round(y), zoom: round(zoom) };
  }

  async function saveItem({ list: id, index = null, was, values, src, focus }) {
    if (!files().includes(src)) throw new UserError('Elegí una foto de la galería.');
    const sizes = await dimensions([src]);
    editList(id, index, was, (items, list) => {
      const item = { ...checked(list, values, index === null ? {} : items[index]), src };
      if (list.frame) {
        if (focus) item.focus = framed(focus);
        else if (src !== items[index]?.src) delete item.focus;
      }
      write(sizesFile, sizes);
      if (index !== null) items[index] = item;
      else if (list.first) items.unshift(item);
      else items.push(item);
    });
  }

  function removeItem({ list: id, index, was }) {
    if (index == null) throw new UserError('Esa sección no existe.');
    editList(id, index, was, (items, list) => {
      if (items.length === 1 && !list.optional) throw new UserError('Tiene que quedar al menos uno en esta sección.');
      items.splice(index, 1);
    });
  }

  function moveItem({ list: id, index, was, by }) {
    if (index == null || ![1, -1].includes(by)) throw new UserError('No se puede mover.');
    editList(id, index, was, (items) => {
      if (!items[index + by]) throw new UserError('No se puede mover más.');
      [items[index], items[index + by]] = [items[index + by], items[index]];
    });
  }

  async function add(name, body) {
    let image;
    try {
      image = await sharp(body)
        .rotate()
        .resize(MAX_SIDE, MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer({ resolveWithObject: true });
    } catch {
      throw new UserError('No pude leer ese archivo. Usá una foto JPG, PNG o WebP.');
    }
    const base =
      path.parse(name).name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'foto';
    const folder = path.join(publicDir, 'images/fotos');
    fs.mkdirSync(folder, { recursive: true });
    let file = `${base}.webp`;
    for (let n = 2; fs.existsSync(path.join(folder, file)); n++) file = `${base}-${n}.webp`;
    fs.writeFileSync(path.join(folder, file), image.data, { flag: 'wx' });
    const src = `/images/fotos/${file}`;
    write(sizesFile, { ...read(sizesFile), [src]: [image.info.width, image.info.height] });
    return src;
  }

  async function remove(src) {
    const photo = (await list()).photos.find((item) => item.src === src);
    if (!photo) throw new UserError('Esa foto ya no está en la galería.');
    if (photo.uses.length) throw new UserError('Esa foto se está usando. Cambiala antes de borrarla.');
    fs.unlinkSync(diskPath(src));
    const { [src]: _, ...sizes } = read(sizesFile);
    write(sizesFile, sizes);
  }

  return { list, assign, add, remove, saveItem, removeItem, moveItem };
}
