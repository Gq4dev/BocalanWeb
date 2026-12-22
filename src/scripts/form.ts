// Sends [data-form] forms to PUBLIC_FORM_ENDPOINT, or opens the visitor's email client when it is not set.
document.querySelectorAll<HTMLFormElement>('[data-form]').forEach((form) => {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const { endpoint, email = '', subject = '' } = form.dataset;
    const status = form.querySelector<HTMLElement>('.form-status')!;
    const values: Record<string, string> = {};
    new FormData(form).forEach((value, key) => {
      if (value !== '') values[key] = value === 'on' ? 'Sí' : String(value);
    });
    if (!endpoint) {
      const body = Object.entries(values).map(([key, value]) => `${key}: ${value}`).join('\n');
      location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      status.textContent = `Se abrirá tu correo con el mensaje listo para enviar. Si no se abre, escribinos a ${email}.`;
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
      form.dispatchEvent(new Event('change'));
      status.textContent = '¡Gracias! Recibimos tu mensaje.';
    } catch {
      status.textContent = `No pudimos enviar el mensaje. Escribinos a ${email}.`;
    } finally {
      button.disabled = false;
    }
  });
});
