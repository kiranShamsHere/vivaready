import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export default function Motion() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const mm = gsap.context(() => {
      gsap.from('#root', { opacity: 0, duration: 0.4, clearProps: 'opacity' });
      if (pathname !== '/home') return;
      gsap.fromTo('.vr-hero-title', { fontWeight: 300, letterSpacing: '0.04em' }, { fontWeight: 800, letterSpacing: '-0.02em', duration: 1.4, ease: 'power3.out' });
      gsap.utils.toArray<HTMLElement>('.vr-step-card, .vr-features-grid > *, .vr-tip-card, .vr-faq-item').forEach((el, i) => {
        gsap.from(el, { y: 50, opacity: 0, scale: 0.94, duration: 0.7, delay: (i % 3) * 0.1, ease: 'back.out(1.7)', clearProps: 'all', scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
      });
      gsap.to('.art', { yPercent: 18, ease: 'none', scrollTrigger: { start: 0, end: 600, scrub: true } });
      gsap.to('.scrollbar', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
    });
    return () => mm.revert();
  }, [pathname]);
  return pathname === '/home' ? <div className="scrollbar" aria-hidden="true" /> : null;
}
