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

## Photo panel

With `npm run dev` running, open `http://localhost:4321/admin/` to see every photo, where it is used, replace it, add or remove people, dogs, sponsors, news and videos, center a dog inside its badge, upload new ones or delete unused ones. It writes to `src/data/` and `public/images/`, so commit and push to publish the changes.

The panel lives in `admin/`, only answers the computer that runs it and is never part of the build. Run its tests with `npm test`.

## Videos

`src/data/videos.json` lists the videos from the YouTube channel. Every build also reads the channel feed (latest 15 uploads) and adds new videos first, on `/noticias/#videos`. A new upload therefore appears after the next deployment. Videos in `instagram` are added by hand or from the photo panel. Use `hidden` to leave a video out and `home` to choose the three on the home page.

## Requirements PDF

`documents/requisitos.html` is the source of `public/documentos/requisitos-perros-de-asistencia.pdf`. After editing it, open it in Chrome and print to PDF (A4, no margins, background graphics on) over that file.

## Forms

Set `PUBLIC_FORM_ENDPOINT` in `.env` to receive forms through a service. Without it, forms open the visitor's email client with the message already written.
