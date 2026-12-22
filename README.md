# Bocalán Argentina

Static rebuild of the original WordPress/Elementor site with [Astro](https://astro.build). It keeps the original design, texts and URLs.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # output in dist/, deployable to any static host
```

## Where things are

| Path | Content |
| --- | --- |
| `src/data/pages/*.json` | Texts, images and structure of each page |
| `src/data/menu.json` | Navigation menu |
| `src/data/parts/*.json` | Headers and footer |
| `src/components/widgets/` | One component per content type |
| `src/styles/original/` | Original styles of each page |
| `src/styles/vendor/` | Base Elementor and theme styles |
| `src/styles/site.css` | Own styles: menu, carousels, fixes |
| `public/images/` | Optimized images |

## Forms

Set `PUBLIC_FORM_ENDPOINT` in `.env` (see `.env.example`) to receive forms through a service. Without it, forms open the visitor's email client with the message already written.
