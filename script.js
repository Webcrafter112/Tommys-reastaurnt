/* ============================================================
   Tommy's · Fine Dining — Interaction Layer
   ============================================================ */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = window.matchMedia('(hover: none)').matches || 'ontouchstart' in window;
  const lerp = (a, b, n) => (1 - n) * a + n * b;
  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

  /* ---------- Loader ---------- */
  window.addEventListener('load', () => {
    const loader = document.getElementById('loader');
    setTimeout(() => {
      loader && loader.classList.add('is-done');
      document.body.classList.add('is-loaded');
    }, reduceMotion ? 100 : 900);
  });
  // Fallback in case 'load' is slow
  setTimeout(() => {
    const loader = document.getElementById('loader');
    if (loader && !loader.classList.contains('is-done')) {
      loader.classList.add('is-done');
      document.body.classList.add('is-loaded');
    }
  }, 2600);

  /* ============================================================
     Scroll reveals (IntersectionObserver)
     ============================================================ */
  const revealEls = document.querySelectorAll('[data-reveal]');
  revealEls.forEach((el) => {
    const delay = el.getAttribute('data-reveal-delay');
    if (delay) el.style.setProperty('--reveal-delay', delay + 's');
  });

  if ('IntersectionObserver' in window && !reduceMotion) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* ============================================================
     Animated counters
     ============================================================ */
  const counters = document.querySelectorAll('[data-count]');
  if ('IntersectionObserver' in window) {
    const countObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = parseInt(el.getAttribute('data-count'), 10);
        if (reduceMotion) { el.textContent = target; countObserver.unobserve(el); return; }
        const dur = 1600;
        const start = performance.now();
        const tick = (now) => {
          const p = clamp((now - start) / dur, 0, 1);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(target * eased);
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        countObserver.unobserve(el);
      });
    }, { threshold: 0.5 });
    counters.forEach((el) => countObserver.observe(el));
  }

  /* ============================================================
     Header: scroll state + hide-on-scroll-down
     ============================================================ */
  const header = document.getElementById('header');
  let lastScroll = 0;
  const onHeaderScroll = () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 40);
    if (y > lastScroll && y > 400) header.classList.add('is-hidden');
    else header.classList.remove('is-hidden');
    lastScroll = y;
  };

  /* ---------- Scroll progress bar ---------- */
  const progress = document.getElementById('scrollProgress');
  const onProgress = () => {
    const h = document.documentElement;
    const scrolled = h.scrollTop / (h.scrollHeight - h.clientHeight);
    progress.style.width = clamp(scrolled, 0, 1) * 100 + '%';
  };

  /* ============================================================
     Active nav link via section observation
     ============================================================ */
  const navLinks = document.querySelectorAll('.nav__link');
  const sections = ['about', 'menu', 'experience', 'gallery', 'contact']
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  if ('IntersectionObserver' in window) {
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.id;
          navLinks.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === '#' + id));
        }
      });
    }, { threshold: 0.4, rootMargin: '-20% 0px -40% 0px' });
    sections.forEach((s) => navObserver.observe(s));
  }

  /* ============================================================
     Mobile menu
     ============================================================ */
  const burger = document.getElementById('burger');
  const mobileMenu = document.getElementById('mobileMenu');
  const toggleMenu = (open) => {
    const isOpen = open !== undefined ? open : !mobileMenu.classList.contains('is-open');
    mobileMenu.classList.toggle('is-open', isOpen);
    burger.classList.toggle('is-open', isOpen);
    burger.setAttribute('aria-expanded', String(isOpen));
    mobileMenu.setAttribute('aria-hidden', String(!isOpen));
    document.body.style.overflow = isOpen ? 'hidden' : '';
  };
  burger.addEventListener('click', () => toggleMenu());
  mobileMenu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => toggleMenu(false)));

  /* ============================================================
     Parallax (scroll + RAF)
     ============================================================ */
  const parallaxEls = Array.from(document.querySelectorAll('[data-parallax]'));
  const updateParallax = () => {
    if (reduceMotion) return;
    const vh = window.innerHeight;
    parallaxEls.forEach((el) => {
      const speed = parseFloat(el.getAttribute('data-parallax')) || 0;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -200 || rect.top > vh + 200) return;
      const offset = (rect.top + rect.height / 2 - vh / 2) * speed;
      el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    });
  };

  /* ---------- Unified scroll RAF ---------- */
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      onHeaderScroll();
      onProgress();
      updateParallax();
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', updateParallax, { passive: true });
  updateParallax();
  onProgress();

  /* ============================================================
     Magnetic buttons
     ============================================================ */
  if (!isTouch && !reduceMotion) {
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      const strength = 0.32;
      let raf = null;
      let cx = 0, cy = 0, tx = 0, ty = 0;
      const inner = el.querySelector('span') || el;

      const animate = () => {
        cx = lerp(cx, tx, 0.18);
        cy = lerp(cy, ty, 0.18);
        el.style.transform = `translate(${cx.toFixed(2)}px, ${cy.toFixed(2)}px)`;
        if (inner !== el) inner.style.transform = `translate(${(cx * 0.35).toFixed(2)}px, ${(cy * 0.35).toFixed(2)}px)`;
        if (Math.abs(cx - tx) > 0.1 || Math.abs(cy - ty) > 0.1) raf = requestAnimationFrame(animate);
        else raf = null;
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(animate); };

      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        tx = (e.clientX - (r.left + r.width / 2)) * strength;
        ty = (e.clientY - (r.top + r.height / 2)) * strength;
        kick();
      });
      el.addEventListener('mouseleave', () => { tx = 0; ty = 0; kick(); });
    });
  }

  /* ============================================================
     3D tilt on cards / gallery
     ============================================================ */
  if (!isTouch && !reduceMotion) {
    document.querySelectorAll('[data-tilt]').forEach((el) => {
      const max = 7;
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg) translateZ(0)`;
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = 'perspective(900px) rotateX(0) rotateY(0)';
      });
    });
  }

  /* ============================================================
     Custom cursor
     ============================================================ */
  if (!isTouch && !reduceMotion) {
    const cursor = document.getElementById('cursor');
    const dot = document.getElementById('cursorDot');
    if (cursor && dot) {
      document.body.classList.add('has-cursor');
      let mx = window.innerWidth / 2, my = window.innerHeight / 2;
      let cxp = mx, cyp = my;
      window.addEventListener('mousemove', (e) => {
        mx = e.clientX; my = e.clientY;
        dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
      });
      const loop = () => {
        cxp = lerp(cxp, mx, 0.18);
        cyp = lerp(cyp, my, 0.18);
        cursor.style.transform = `translate(${cxp}px, ${cyp}px) translate(-50%, -50%)`;
        requestAnimationFrame(loop);
      };
      loop();
      document.querySelectorAll('a, button, [data-magnetic], [data-tilt]').forEach((el) => {
        el.addEventListener('mouseenter', () => cursor.classList.add('is-hover'));
        el.addEventListener('mouseleave', () => cursor.classList.remove('is-hover'));
      });
    }
  }

  /* ============================================================
     Hero pointer parallax (glows react to mouse)
     ============================================================ */
  if (!isTouch && !reduceMotion) {
    const hero = document.getElementById('hero');
    const glowA = document.querySelector('.hero__glow--a');
    const glowB = document.querySelector('.hero__glow--b');
    if (hero && glowA && glowB) {
      hero.addEventListener('mousemove', (e) => {
        const r = hero.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        glowA.style.transform = `translate(${px * 40}px, ${py * 40}px)`;
        glowB.style.transform = `translate(${px * -55}px, ${py * -35}px)`;
      });
    }
  }

  /* ============================================================
     Reservation form
     ============================================================ */
  const form = document.getElementById('reserveForm');
  if (form) {
    const dateInput = document.getElementById('rDate');
    if (dateInput) {
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      dateInput.min = `${yyyy}-${mm}-${dd}`;
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const success = document.getElementById('reserveSuccess');
      const btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.querySelector('span').textContent = 'Gesendet ✓'; btn.style.opacity = '0.7'; }
      if (success) success.hidden = false;
      setTimeout(() => {
        form.reset();
        if (btn) { btn.querySelector('span').textContent = 'Reservierung anfragen'; btn.style.opacity = ''; }
      }, 4000);
    });
  }

  /* ---------- Smooth anchor offset for fixed header ---------- */
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const id = link.getAttribute('href');
      if (id === '#' || id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  });
})();
