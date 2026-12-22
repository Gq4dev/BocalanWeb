# Bocalán Argentina

Static site built with [Astro](https://astro.build). The `main` branch holds the rebuild of the original WordPress design; `redesign` holds the updated version described here.

```bash
npm install
npm run dev                # http://localhost:4321
npm run dev -- --host      # also reachable from a phone on the same Wi-Fi
npm run build              # output in dist/, deployable to any static host
```

## Where things are

| Path | Content |
| --- | --- |
| `src/data/*.json` | All texts, one file per page. Edit these to change content |
| `src/data/site.json` | Menu and footer |
| `src/data/programs.json` | Program pages; each item becomes a page |
| `src/pages/` | Page templates |
| `src/components/` | Shared pieces: page header, pentagon photo, forms, lists |
| `src/styles/redesign.css` | Colours, type and layout |
| `public/images/` | Optimized images. Add width and height to `src/data/image-sizes.json` |

## Links that carry data

`/contacto/?tema=<topic>` opens the contact form with the topic chosen. Topics are listed in `src/data/contact.json`.

`/prensa/` redirects to `/noticias/`.

## Forms

Set `PUBLIC_FORM_ENDPOINT` in `.env` to receive forms through a service. Without it, forms open the visitor's email client with the message already written.
