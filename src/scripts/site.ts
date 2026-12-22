import Swiper from 'swiper';
import { A11y, Autoplay, Navigation, Pagination } from 'swiper/modules';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll<HTMLElement>('[data-carousel]').forEach((el) => {
  const { show, autoplay, loop, space } = el.dataset;
  const count = el.querySelectorAll('.swiper-slide').length;
  const visible = Number(show);
  new Swiper(el, {
    modules: [A11y, Autoplay, Navigation, Pagination],
    slidesPerView: 1,
    spaceBetween: Number(space ?? 0),
    speed: 500,
    loop: loop !== undefined && count > visible,
    breakpoints: visible > 1 ? { 768: { slidesPerView: Math.min(2, visible) }, 1025: { slidesPerView: visible } } : undefined,
    autoplay: autoplay && !reducedMotion ? { delay: Number(autoplay), pauseOnMouseEnter: true } : false,
    navigation: {
      prevEl: el.querySelector<HTMLElement>('.elementor-swiper-button-prev'),
      nextEl: el.querySelector<HTMLElement>('.elementor-swiper-button-next'),
    },
    pagination: { el: el.querySelector<HTMLElement>('.swiper-pagination'), clickable: true },
  });
});

const header = document.querySelector<HTMLElement>('.site-header');
const onScroll = () => header?.classList.toggle('elementor-sticky--effects', scrollY > 100);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

const toggle = document.querySelector<HTMLButtonElement>('.elementor-menu-toggle');
const setMenu = (open: boolean) => {
  toggle?.setAttribute('aria-expanded', String(open));
  toggle?.classList.toggle('elementor-active', open);
};
toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
document.querySelectorAll('.mobile-menu a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
document.querySelectorAll<HTMLButtonElement>('.mobile-expand').forEach((button) =>
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    button.closest('li')!.querySelector<HTMLElement>('.mobile-sub')!.hidden = !open;
  }),
);

document.querySelectorAll<HTMLFormElement>('[data-contact-form]').forEach((form) =>
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const { endpoint, email, subject = '' } = form.dataset;
    const status = form.querySelector<HTMLElement>('.form-status')!;
    const values: Record<string, string> = {};
    new FormData(form).forEach((value, key) => {
      const label = form.querySelector(`[name="${key}"]`)?.closest('.elementor-field-group')?.querySelector('label')?.textContent?.trim();
      let name = label || key;
      while (name in values) name += ' (2)';
      values[name] = value === 'on' ? 'Sí' : String(value);
    });
    const report = (message: string) => {
      status.textContent = message;
      status.hidden = false;
    };
    if (!endpoint) {
      const body = Object.entries(values).map(([k, v]) => `${k}: ${v}`).join('\n');
      location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      report(`Se abrirá tu correo con el mensaje listo para enviar. Si no se abre, escribinos a ${email}.`);
      return;
    }
    const button = form.querySelector<HTMLButtonElement>('[type="submit"]')!;
    button.disabled = true;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ subject, ...values }),
      });
      if (!response.ok) throw new Error(String(response.status));
      form.reset();
      report('¡Gracias! Recibimos tu mensaje.');
    } catch {
      report(`No pudimos enviar el mensaje. Escribinos a ${email}.`);
    } finally {
      button.disabled = false;
    }
  }),
);
