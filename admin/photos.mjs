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
};
const MAX_SIDE = 1920;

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

  function slots() {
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
          found.push({
            file,
            path: keys,
            page: program ?? page,
            url: program ? `/${read(path.join(dataDir, file)).items[keys[1]].slug}/` : url,
            label: label || 'Foto',
            src: node.src,
            alt: 'alt' in node ? node.alt : null,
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
    const code = fs
      .readdirSync(path.join(root, 'src'), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.(astro|ts|css)$/.test(entry.name))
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
      if (inCode.has(src)) uses.push('Todas las páginas: logo');
      return { src, width: sizes[src][0], height: sizes[src][1], bytes: stat.size, added: stat.mtimeMs, uses };
    });
    return { slots: used, photos };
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

  return { list, assign, add, remove };
}
