const images = document.querySelectorAll('.pair:not([hidden]) a');
const viewButtons = [...document.querySelectorAll('nav button')];

function bind(buttons, display) {
  for (const option of buttons) {
    option.addEventListener('click', () => {
      for (const item of buttons) item.setAttribute('aria-pressed', item === option);
      display(option.dataset);
    });
  }
}

// Use each link's original folder so an earlier study's renders can be reused.
const initial = [...images].map(link => link.getAttribute('href'));
bind(viewButtons, ({view}) => {
  // The exploded view compares the same head mounted and disassembled.
  const parts = view === 'parts';
  for (const panel of document.querySelectorAll('[data-pair]')) {
    panel.hidden = (panel.dataset.pair === 'parts') !== parts;
  }
  if (parts) return;
  images.forEach((link, index) => {
    link.href = initial[index].replace('-window.webp', '-' + view + '.webp');
    link.querySelector('img').src = link.href;
  });
});
for (const group of document.querySelectorAll('.variants')) {
  bind(group.querySelectorAll('button'), ({model}) => {
    for (const link of document.querySelectorAll('.pair:not([hidden]) a')) {
      link.classList.toggle('shown', link.dataset.model === model);
    }
  });
}

document.querySelector('nav').addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const index = viewButtons.indexOf(event.target);
  if (index === -1) return;
  event.preventDefault();
  const delta = event.key === 'ArrowLeft' ? -1 : 1;
  const next = viewButtons[(index + delta + viewButtons.length) % viewButtons.length];
  next.focus();
  next.click();
});
