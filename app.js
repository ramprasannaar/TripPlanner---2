const themeToggle = document.querySelector('#theme-toggle');
const menuToggle = document.querySelector('#menu-toggle');
const navLinks = document.querySelector('.nav-links');
const modal = document.querySelector('#signin-modal');
const closeButton = document.querySelector('.modal-close');

function setTheme(theme) {
  const light = theme === 'light';
  document.body.classList.toggle('light', light);
  themeToggle.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
  themeToggle.title = light ? 'Switch to dark mode' : 'Switch to light mode';
  themeToggle.innerHTML = light
    ? '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.5 15.3A8.5 8.5 0 0 1 8.7 3.5 8.5 8.5 0 1 0 20.5 15.3Z"/></svg>'
    : '<svg class="sun-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
}

const savedTheme = localStorage.getItem('triply-theme');
setTheme(savedTheme || 'dark');
themeToggle.addEventListener('click', () => {
  const next = document.body.classList.contains('light') ? 'dark' : 'light';
  setTheme(next);
  localStorage.setItem('triply-theme', next);
});

function openModal() {
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  closeButton.focus();
}
function closeModal() {
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

document.querySelectorAll('[data-signin]').forEach((button) => button.addEventListener('click', openModal));
closeButton.addEventListener('click', closeModal);
modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && modal.classList.contains('open')) closeModal(); });

document.querySelector('#google-signin').addEventListener('click', () => {
  const clientId = document.querySelector('meta[name="google-client-id"]')?.content;
  if (!clientId) return;
  const redirectUri = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    include_granted_scopes: 'true',
    state: crypto.randomUUID(),
  });
  sessionStorage.setItem('triply-oauth-state', params.get('state'));
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

menuToggle.addEventListener('click', () => {
  const open = navLinks.classList.toggle('menu-open');
  menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});
navLinks.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => navLinks.classList.remove('menu-open')));
