/**
 * Parallax, scroll-triggered reveals, micro-interactions, and basic accessibility JS.
 * - Parallax: simple multi-layer transform based on scroll with requestAnimationFrame
 * - IntersectionObserver for reveal-on-scroll animations
 * - Keyboard focus handling for interactive elements
 */

const revealElements = document.querySelectorAll('.reveal');

// IntersectionObserver for reveals
const io = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      io.unobserve(entry.target);
    }
  });
}, { root: null, rootMargin: '0px 0px -10% 0px', threshold: 0.1 });

revealElements.forEach(el => io.observe(el));

// Simple parallax for background or .parallax elements
let lastScrollY = window.scrollY;
let ticking = false;

function onScroll() {
  lastScrollY = window.scrollY;
  if (!ticking) {
    window.requestAnimationFrame(() => {
      applyParallax(lastScrollY);
      ticking = false;
    });
    ticking = true;
  }
}

function applyParallax(scrollY) {
  // For demo: small vertical translate on cards or headers
  const cards = document.querySelectorAll('.card');
  cards.forEach((card, i) => {
    const depth = (i % 3) * 0.6 + 0.7;
    const offset = (scrollY / (200 + i * 20)) * depth;
    card.style.transform = `translateY(${offset}px)`;
  });
}

window.addEventListener('scroll', onScroll, { passive: true });

// Micro-interactions for focus-visible on keyboard
const allInteractive = document.querySelectorAll('button, a, [role="button"], input, textarea');
document.body.addEventListener('keydown', (ev) => {
  if (ev.key === 'Tab') {
    document.body.classList.add('user-is-tabbing');
  }
});

// Minimal accessible skip: focus outlines activated when user tabs
const style = document.createElement('style');
style.innerHTML = `
  .user-is-tabbing button:focus, .user-is-tabbing a:focus, .user-is-tabbing [role="button"]:focus {
    outline: 3px solid rgba(11,97,255,0.2);
    outline-offset: 2px;
  }
`;
document.head.appendChild(style);