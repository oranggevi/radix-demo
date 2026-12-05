// Динамика страницы. Без библиотек. Без JS страница полностью работает и всё видно.
//  1. Появление блоков при прокрутке — в обе стороны: при прокрутке вверх блоки
//     снова проявляются (сверху вниз), а не стоят мёртвыми.
//  2. Заголовки разделов выезжают по словам.
//  3. Бегущая строка технологий: скорость и направление зависят от прокрутки.
//  4. Параллакс фото, компактная шапка, окно видео.
//  5. Карусель врачей: центральная карточка крупно, соседние — меньше и на заднем плане.
(function () {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- Шапка ---------- */
  const header = document.querySelector('.header');
  const onHeader = () => header && header.classList.toggle('is-scrolled', window.scrollY > 12);
  window.addEventListener('scroll', onHeader, { passive: true });
  onHeader();

  /* ---------- Окно видео (работает и без анимаций) ---------- */
  setupVideoDialog();

  /* ---------- Форма записи в демо: ничего не отправляет ---------- */
  setupDemoForm();

  /* ---------- 5. Карусель врачей (нужна и при «меньше движения», только без плавности) ---------- */
  setupDoctorsCarousel();

  if (reduced || !('IntersectionObserver' in window)) return;
  root.classList.add('js-motion');

  /* ---------- 2. Заголовки по словам ---------- */
  document.querySelectorAll('.h2').forEach(splitWords);

  /* ---------- 1. Появление при прокрутке, в обе стороны ---------- */
  const groups = [
    '.hero__text > *',
    '.collage > .pic',
    '.section__head > *',
    '.svc-grid > .svc',
    '.price-row',
    '.tech-lead > *',
    '.spec__group',
    '.videos .video',
    '.carousel',
    '.visit .pic',
    '.steps > .step',
    '#zapis .wrap > *',
    '#kontakty .wrap > * > *',
    '.footer .wrap > *',
  ];
  const targets = [];
  groups.forEach((sel) => {
    const byParent = new Map();
    document.querySelectorAll(sel).forEach((el) => {
      if (el.classList.contains('reveal')) return;
      const list = byParent.get(el.parentElement) || [];
      list.push(el);
      byParent.set(el.parentElement, list);
    });
    byParent.forEach((list) => list.forEach((el, i) => {
      el.classList.add('reveal');
      if (el.querySelector('.w')) el.classList.add('reveal--words');
      el.style.setProperty('--d', `calc(var(--reveal-stagger) * ${Math.min(i, 6)})`);
      targets.push(el);
    }));
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const el = e.target;
      if (e.isIntersecting) {
        el.classList.add('is-in');
      } else {
        // ушёл с экрана — сбрасываем, чтобы при возврате анимация сыграла снова.
        // Ушёл вверх — при возврате выезжает сверху вниз.
        el.classList.remove('is-in');
        el.classList.toggle('from-above', e.boundingClientRect.top < 0);
      }
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
  targets.forEach((el) => io.observe(el));

  /* ---------- 4. Параллакс ---------- */
  const parallax = [
    ['.collage__main img', -0.05],
    ['.collage__small:nth-of-type(2)', 0.06],
    ['.collage__small:nth-of-type(3)', -0.03],
    ['.tech-lead .pic img', -0.06],
    ['.visit .pic img', -0.05],
    ['.video--main .pic img', -0.04],
  ].flatMap(([sel, k]) => [...document.querySelectorAll(sel)].map((el) => ({ el, k })));

  /* ---------- 3. Бегущая строка ---------- */
  const ticker = document.querySelector('.ticker__track');
  let tickerX = 0;
  let tickerDir = -1;
  let lastY = window.scrollY;
  let velocity = 0;

  /* ---------- Общий цикл: один requestAnimationFrame на всё ---------- */
  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min(64, now - lastT) / 16.67; // в «кадрах» 60 fps
    lastT = now;

    const y = window.scrollY;
    const dy = y - lastY;
    lastY = y;
    velocity = lerp(velocity, dy, 0.2);
    if (Math.abs(dy) > 0.5) tickerDir = dy > 0 ? -1 : 1; // крутим вниз — строка влево, вверх — вправо

    if (ticker) {
      const half = ticker.scrollWidth / 2;
      tickerX += (0.5 * tickerDir - Math.abs(velocity) * 0.35 * -tickerDir) * dt;
      if (tickerX <= -half) tickerX += half;
      if (tickerX > 0) tickerX -= half;
      ticker.style.transform = `translate3d(${tickerX.toFixed(1)}px,0,0)`;
    }

    const vh = window.innerHeight;
    parallax.forEach(({ el, k }) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      el.style.translate = `0 ${((r.top + r.height / 2 - vh / 2) * k).toFixed(1)}px`;
    });

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  /* ===================== функции ===================== */

  function splitWords(el) {
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/( +)/);
          const frag = document.createDocumentFragment();
          parts.forEach((p) => {
            if (!p) return;
            if (/^ +$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span');
            w.className = 'w';
            const inner = document.createElement('span');
            inner.textContent = p;
            w.appendChild(inner);
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) {
          walk(n);
        }
      });
    };
    walk(el);
    el.querySelectorAll('.w > span').forEach((s, i) => s.style.setProperty('--i', i));
  }

  function setupDoctorsCarousel() {
    // Замкнутая карусель: после последнего врача снова первый, начала и конца нет.
    // Карточки не прокручиваются, а расставляются по кругу: позиция pos — дробный номер
    // врача в центре. Чтобы по бокам всегда были соседи, набор врачей повторяется дважды
    // (копии скрыты от скринридеров и клавиатуры).
    const box = document.querySelector('.carousel');
    const track = box && box.querySelector('.doctors');
    if (!track) return;
    const real = [...track.children];
    const n = real.length;
    if (n < 2) return;
    const clones = real.map((li) => {
      const c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      c.inert = true;
      track.appendChild(c);
      return c;
    });
    const cards = real.concat(clones);
    const total = cards.length;
    const dotsBox = box.querySelector('.carousel__dots');
    const [prev, next] = box.querySelectorAll('.carousel__btn');
    const sideScale = parseFloat(getComputedStyle(root).getPropertyValue('--doctor-side-scale')) || 0.82;
    box.classList.add('js-carousel');
    track.scrollLeft = 0;

    const dots = real.map((card, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'carousel__dot';
      b.setAttribute('aria-label', `Врач ${i + 1} из ${n}`);
      b.addEventListener('click', () => goReal(i));
      dotsBox.appendChild(b);
      return b;
    });

    let pos = 0;       // текущая позиция (дробная во время движения)
    let target = 0;    // куда едем (целое, может уходить за пределы — круг бесконечный)
    let active = -1;
    let raf = 0;
    const wrap = (v, m) => ((v % m) + m) % m;
    // смещение карточки i от центра по кратчайшему пути по кругу
    const offsetOf = (i) => { let o = wrap(i - pos, total); if (o >= total / 2) o -= total; return o; };

    function go(step) { target = Math.round(target) + step; kick(); }
    function goReal(i) {
      // ближайшая карточка с этим врачом (оригинал или копия)
      let best = 0, bestD = Infinity;
      [i, i + n].forEach((k) => { let d = wrap(k - target, total); if (d > total / 2) d -= total; if (Math.abs(d) < Math.abs(bestD)) { bestD = d; best = k; } });
      target = Math.round(target + bestD); kick();
    }
    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    cards.forEach((card, i) => card.addEventListener('click', (e) => {
      if (moved) { e.preventDefault(); return; }
      const o = offsetOf(i);
      if (Math.abs(o) < 0.5) return;
      e.preventDefault();
      go(Math.round(o));
    }));

    function render() {
      const w = cards[0].offsetWidth;
      const spacing = w * 0.74;
      let h = 0;
      cards.forEach((card, i) => {
        const o = offsetOf(i);
        const a = Math.abs(o);
        const k = Math.min(a, 1);
        const scale = 1 - (1 - sideScale) * k - 0.12 * Math.max(0, Math.min(a, 2) - 1);
        const x = o * spacing - Math.sign(o) * Math.max(0, a - 1) * w * 0.12;
        card.style.transform = `translateX(${x.toFixed(1)}px) scale(${scale.toFixed(3)})`;
        // карточка всегда непрозрачная — соседняя под ней не просвечивает; притушена накладкой цвета фона
        card.style.setProperty('--dim', (0.35 * k + 0.3 * Math.max(0, Math.min(a, 2) - 1)).toFixed(3));
        card.style.visibility = a > 2.6 ? 'hidden' : 'visible';
        card.style.zIndex = String(100 - Math.round(a * 10));
        h = Math.max(h, card.offsetHeight);
      });
      track.style.setProperty('--carousel-h', `calc(${h}px + var(--space-5) * 2)`);
      const now = wrap(Math.round(pos), n);
      if (now !== active) {
        active = now;
        const center = wrap(Math.round(pos), total);
        cards.forEach((c, i) => {
          const on = i === center;
          c.classList.toggle('is-active', on);
          if (i < n) c.querySelectorAll('a, button').forEach((el) => { el.tabIndex = on ? 0 : -1; });
        });
        dots.forEach((d, i) => d.setAttribute('aria-current', i === active ? 'true' : 'false'));
      }
    }

    function tick(t) {
      raf = 0;
      if (dragging) { render(); return; }
      const d = target - pos;
      if (reduced || Math.abs(d) < 0.002) pos = target;
      else pos += d * 0.14;
      // держим числа маленькими — круг всё равно замкнут
      if (Math.abs(pos) > total * 50) { const sh = Math.round(pos / total) * total; pos -= sh; target -= sh; }
      render();
      if (pos !== target) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(tick); }

    // Перетаскивание пальцем и мышью
    let dragging = false, moved = false, startX = 0, startPos = 0, lastX = 0, lastT = 0, vel = 0, pid = null;
    track.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      pid = e.pointerId; startX = lastX = e.clientX; startPos = pos; lastT = performance.now(); vel = 0; moved = false;
    });
    track.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pid) return;
      const dx = e.clientX - startX;
      if (!dragging && Math.abs(dx) > 6) {
        dragging = true; moved = true;
        track.setPointerCapture(pid);
        track.classList.add('is-dragging');
      }
      if (!dragging) return;
      const spacing = cards[0].offsetWidth * 0.74;
      pos = startPos - dx / spacing;
      const now = performance.now();
      vel = (e.clientX - lastX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now;
      kick();
    });
    const end = (e) => {
      if (e.pointerId !== pid) return;
      pid = null;
      if (!dragging) return;
      dragging = false;
      track.classList.remove('is-dragging');
      const spacing = cards[0].offsetWidth * 0.74;
      target = Math.round(pos - (vel * 120) / spacing);  // бросок — по инерции на 1–2 карточки
      kick();
      setTimeout(() => { moved = false; }, 0);
    };
    track.addEventListener('pointerup', end);
    track.addEventListener('pointercancel', end);

    // Тачпад: горизонтальный жест листает по одному врачу
    let wheelLock = 0;
    track.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const now = performance.now();
      if (now < wheelLock || Math.abs(e.deltaX) < 8) return;
      wheelLock = now + 450;
      go(e.deltaX > 0 ? 1 : -1);
    }, { passive: false });

    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    });
    window.addEventListener('resize', kick);
    // высота карточки может измениться после загрузки фото/шрифтов
    window.addEventListener('load', kick);

    render();
  }

  function setupDemoForm() {
    // Макет без сервера: данные из формы никуда не уходят (в разметке ещё и method="dialog").
    // Показываем честное сообщение и очищаем поля.
    const form = document.querySelector('form[data-demo]');
    if (!form) return;
    const note = form.querySelector('.form__demo');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      form.reset();
      if (note) { note.hidden = false; note.textContent = note.textContent; }
    });
  }

  function setupVideoDialog() {
    const links = document.querySelectorAll('.video');
    if (!links.length || !window.HTMLDialogElement) return;

    const dlg = document.createElement('dialog');
    dlg.className = 'video-dialog';
    dlg.setAttribute('aria-labelledby', 'video-dialog-title');
    dlg.innerHTML = `
      <div class="video-dialog__frame">
        <img alt="">
        <div class="video-dialog__note">
          <p class="video-dialog__title" id="video-dialog-title"></p>
          <p>Здесь будет ролик. Новые видео снимет видеограф команды, плеер загрузится только по&nbsp;нажатию.</p>
        </div>
      </div>
      <button class="video-dialog__close" type="button" aria-label="Закрыть видео">
        <span class="icon icon--close" aria-hidden="true"></span>
      </button>`;
    document.body.appendChild(dlg);

    const img = dlg.querySelector('img');
    const title = dlg.querySelector('.video-dialog__title');
    dlg.querySelector('.video-dialog__close').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

    links.forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const cover = a.querySelector('img');
      img.src = cover ? cover.currentSrc || cover.src : '';
      title.textContent = (a.getAttribute('aria-label') || '').replace(/^Смотреть видео:\s*/, '');
      dlg.showModal();
    }));
  }
})();
