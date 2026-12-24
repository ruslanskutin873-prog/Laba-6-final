const scene = document.querySelector('.scene');
const viewer = document.querySelector('#penguin');
const caption = document.querySelector('#clip');
const status = document.querySelector('#message');
const switches = document.querySelectorAll('.effects input');
const titles = { Sway: 'Покачивание', Jump: 'Прыжок' };

function showError(message) {
  status.hidden = false;
  status.textContent = message;
  scene.classList.add('preview');
  caption.textContent = 'Предпросмотр';
  switches.forEach(input => { input.disabled = true; });
}

viewer.addEventListener('error', () => {
  showError('Пингвин не загрузился. Проверьте запуск через HTTP и поддержку WebGL 2.');
});

viewer.addEventListener('load', async () => {
  await customElements.whenDefined('bloom-effect');
  if (!Object.keys(titles).every(name => viewer.availableAnimations.includes(name))) {
    showError('Для воспроизведения нужны оба клипа в penguin.glb.');
    return;
  }
  scene.classList.remove('preview');
  status.hidden = true;
  caption.textContent = titles[viewer.animationName];
  switches.forEach(input => {
    const effect = document.getElementById(input.getAttribute('aria-controls'));
    const sync = () => { effect.blendMode = input.checked ? 'DEFAULT' : 'SKIP'; };
    input.addEventListener('change', sync);
    sync();
    input.disabled = false;
  });
}, { once: true });

// Переключаемся по окончании цикла, даже если вкладка была неактивна.
// Обе анимации приходят в одну позу. model-viewer смешивает их за 450 мс.
viewer.addEventListener('loop', event => {
  if (event.detail.name !== viewer.animationName) return;
  queueMicrotask(() => {
    // Сброс до смены имени убирает смещение предыдущего прохода микшера.
    viewer.currentTime = 0;
    viewer.animationName = viewer.animationName === 'Sway' ? 'Jump' : 'Sway';
    caption.textContent = titles[viewer.animationName];
  });
});

// При изменении угла и масштаба совмещаем льдину с проекцией точки под лапами.
// Центр модели над этой точкой, перемещение камеры по плоскости отключено.
const floe = document.querySelector('.floe');
function alignFloor() {
  if (!viewer.loaded) return;
  const { phi, radius } = viewer.getCameraOrbit();
  const height = viewer.getCameraTarget().y;
  const depth = radius + height * Math.cos(phi);
  const halfAngle = viewer.getFieldOfView() * Math.PI / 360;
  const y = 0.5 + height * Math.sin(phi) / (2 * depth * Math.tan(halfAngle));
  floe.style.top = Math.round(viewer.offsetTop + viewer.clientHeight * y) + 'px';
}
viewer.addEventListener('load', alignFloor);
viewer.addEventListener('camera-change', alignFloor);
new ResizeObserver(alignFloor).observe(viewer);

// Проверяем WebGL до регистрации компонентов, чтобы плагин не получил пустой рендерер.
function supports3D() {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(gl);
}

if (!supports3D()) {
  showError('WebGL 2 недоступен. Для анимации и управления моделью откройте страницу в браузере с поддержкой WebGL 2.');
} else {
  caption.textContent = 'Загрузка…';
  status.textContent = 'Загружаем 3D-модель…';
  try {
    await import('./vendor/model-viewer-module.min.js');
    await import('./vendor/model-viewer-effects.min.js');
  } catch {
    showError('Не удалось загрузить модули 3D. Проверьте папку vendor и запуск через HTTP.');
  }
}
