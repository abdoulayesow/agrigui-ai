import { Hono } from 'hono';

const WHATSAPP_URL = 'https://wa.me/224623098676?text=Bonjour';

const WHATSAPP_SVG = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>';

// eslint-disable-next-line quotes
const GRAIN_TEXTURE = "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.04'/%3E%3C/svg%3E\")";

const landing = new Hono();

landing.get('/', (c) => {
  const nonce = c.get('secureHeadersNonce') ?? '';
  return c.html(`<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Agri'Gui AI — Votre conseiller agricole intelligent</title>
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🌾</text></svg>">
  <meta name="description" content="Conseils agricoles personnalisés via WhatsApp pour les agriculteurs d'Afrique de l'Ouest. Sénégal, Guinée, Côte d'Ivoire.">
  <meta name="theme-color" content="#1A1A1A">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    :root {
      --green: #2d6a4f;
      --green-light: #40916c;
      --green-glow: rgba(45, 106, 79, 0.4);
      --gold: #D4A853;
      --gold-soft: rgba(212, 168, 83, 0.15);
      --charcoal: #1A1A1A;
      --surface-light: #FAFAF8;
      --surface-warm: #F5F0E8;
      --text-dark: #1A1A1A;
      --text-body: #4A4A46;
      --text-muted: #8A8A84;
      --text-on-dark: #E8E8E4;
      --font-display: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      --font-body: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;

      /* WhatsApp chat palette */
      --wa-bg: #0B141A;
      --wa-header: #1F2C34;
      --wa-user: #005C4B;
      --wa-text: #E9EDEF;
      --wa-meta: #8696A0;
    }

    html { scroll-behavior: smooth; }

    body {
      font-family: var(--font-body);
      font-weight: 400;
      line-height: 1.7;
      color: var(--text-dark);
      background: var(--charcoal);
      -webkit-text-size-adjust: 100%;
      -webkit-font-smoothing: antialiased;
      overflow-x: hidden;
    }

    /* ── Glassmorphism Nav ── */
    nav {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 100;
      background: rgba(26, 26, 26, 0.7);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      transition: background 0.4s, border-color 0.4s;
    }
    nav.scrolled {
      background: rgba(250, 250, 248, 0.95);
      border-bottom-color: rgba(0, 0, 0, 0.08);
    }
    nav.scrolled .nav-brand,
    nav.scrolled .nav-links a { color: var(--text-dark); }
    nav.scrolled .nav-links a:hover { color: var(--green); }
    .nav-inner {
      max-width: 1200px;
      margin: 0 auto;
      padding: 1rem 2rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .nav-brand {
      font-family: var(--font-display);
      font-size: 1.3rem;
      font-weight: 600;
      color: #fff;
      text-decoration: none;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      transition: color 0.4s;
    }
    .nav-brand span { font-size: 1.4rem; }
    .nav-links { display: flex; gap: 2rem; align-items: center; }
    .nav-links a {
      font-size: 0.85rem;
      font-weight: 500;
      color: rgba(255, 255, 255, 0.7);
      text-decoration: none;
      letter-spacing: 0.03em;
      transition: color 0.3s;
    }
    .nav-links a:hover { color: var(--gold); }

    /* ── Shared section typography ── */
    .section-label {
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: var(--green);
      margin-bottom: 0.75rem;
    }
    .section-heading {
      font-family: var(--font-display);
      font-size: clamp(1.8rem, 3.5vw, 2.5rem);
      font-weight: 700;
      color: var(--text-dark);
      margin-bottom: 3rem;
    }

    /* ── Scroll Reveal ── */
    .reveal {
      opacity: 0;
      transform: translateY(40px);
      transition: opacity 0.8s cubic-bezier(0.16, 1, 0.3, 1), transform 0.8s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .reveal.visible {
      opacity: 1;
      transform: translateY(0);
    }
    .reveal-delay-1 { transition-delay: 0.12s; }
    .reveal-delay-2 { transition-delay: 0.24s; }
    .reveal-delay-3 { transition-delay: 0.36s; }
    .reveal-delay-4 { transition-delay: 0.48s; }

    /* Scale-in variant for cards */
    .reveal-scale {
      opacity: 0;
      transform: translateY(30px) scale(0.95);
      transition: opacity 0.7s cubic-bezier(0.16, 1, 0.3, 1), transform 0.7s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .reveal-scale.visible {
      opacity: 1;
      transform: translateY(0) scale(1);
    }

    /* Slide-in from left */
    .reveal-left {
      opacity: 0;
      transform: translateX(-40px);
      transition: opacity 0.8s cubic-bezier(0.16, 1, 0.3, 1), transform 0.8s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .reveal-left.visible {
      opacity: 1;
      transform: translateX(0);
    }

    /* Slide-in from right */
    .reveal-right {
      opacity: 0;
      transform: translateX(40px);
      transition: opacity 0.8s cubic-bezier(0.16, 1, 0.3, 1), transform 0.8s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .reveal-right.visible {
      opacity: 1;
      transform: translateX(0);
    }

    /* Hero entrance animations */
    .hero-text {
      animation: hero-fade-in 1s cubic-bezier(0.16, 1, 0.3, 1) 0.2s both;
    }
    .hero-eyebrow {
      animation: hero-fade-in 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.3s both;
    }
    .hero h1 {
      animation: hero-fade-in 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.5s both;
    }
    .hero-description {
      animation: hero-fade-in 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.7s both;
    }
    .hero .cta-whatsapp {
      animation: hero-fade-in 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.9s both, pulse-glow 2.5s ease-in-out 1.7s infinite;
    }
    @keyframes hero-fade-in {
      from { opacity: 0; transform: translateY(25px); }
      to { opacity: 1; transform: translateY(0); }
    }

    /* Floating phone mockup */
    .phone-mockup {
      animation: phone-float 1s cubic-bezier(0.16, 1, 0.3, 1) 0.4s both;
    }
    @keyframes phone-float {
      from { opacity: 0; transform: translateY(60px) scale(0.9); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .phone-frame {
      animation: phone-hover 4s ease-in-out 2s infinite;
    }
    @keyframes phone-hover {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-8px); }
    }

    /* Respect reduced motion — show all content immediately */
    @media (prefers-reduced-motion: reduce) {
      .reveal, .reveal-scale, .reveal-left, .reveal-right {
        opacity: 1;
        transform: none;
        transition: none;
      }
      .chat-bubble {
        opacity: 1;
        animation: none;
      }
      .cta-whatsapp,
      .hero-text,
      .hero-eyebrow,
      .hero h1,
      .hero-description,
      .hero .cta-whatsapp,
      .phone-mockup,
      .phone-frame {
        animation: none;
        opacity: 1;
        transform: none;
      }
    }

    /* ── Dark section grain overlay (shared) ── */
    .grain-overlay::before {
      content: '';
      position: absolute;
      inset: 0;
      background: ${GRAIN_TEXTURE};
      opacity: 0.5;
      pointer-events: none;
    }

    /* ── Section 1: Hero ── */
    .hero {
      position: relative;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--charcoal);
      overflow: hidden;
      padding: 6rem 2rem 4rem;
    }
    .hero::after {
      content: '';
      position: absolute;
      top: -30%;
      right: -20%;
      width: 600px;
      height: 600px;
      background: radial-gradient(circle, var(--green-glow), transparent 70%);
      pointer-events: none;
    }
    .hero-content {
      position: relative;
      z-index: 2;
      max-width: 1200px;
      width: 100%;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4rem;
      align-items: center;
    }
    .hero-text { max-width: 560px; }
    .hero-eyebrow {
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: var(--gold);
      margin-bottom: 1.25rem;
    }
    .hero h1 {
      font-family: var(--font-display);
      font-size: clamp(2.6rem, 5vw, 4rem);
      font-weight: 700;
      line-height: 1.1;
      color: #fff;
      margin-bottom: 1.5rem;
    }
    .hero h1 em {
      font-style: normal;
      color: var(--gold);
    }
    .hero-description {
      font-size: 1.1rem;
      line-height: 1.8;
      color: var(--text-on-dark);
      margin-bottom: 2.5rem;
      max-width: 480px;
    }

    /* WhatsApp CTA Button */
    .cta-whatsapp {
      display: inline-flex;
      align-items: center;
      gap: 0.75rem;
      background: #25D366;
      color: #fff;
      font-family: var(--font-body);
      font-size: 1rem;
      font-weight: 600;
      padding: 1rem 2rem;
      border-radius: 60px;
      text-decoration: none;
      transition: transform 0.3s, box-shadow 0.3s;
      box-shadow: 0 0 30px rgba(37, 211, 102, 0.3);
      animation: pulse-glow 2.5s ease-in-out infinite;
    }
    .cta-whatsapp:hover {
      transform: translateY(-2px) scale(1.03);
      box-shadow: 0 0 50px rgba(37, 211, 102, 0.5);
    }
    .cta-whatsapp svg { width: 22px; height: 22px; fill: currentColor; }
    @keyframes pulse-glow {
      0%, 100% { box-shadow: 0 0 30px rgba(37, 211, 102, 0.3); }
      50% { box-shadow: 0 0 50px rgba(37, 211, 102, 0.5); }
    }

    /* Phone Mockup */
    .phone-mockup {
      position: relative;
      display: flex;
      justify-content: center;
    }
    .phone-frame {
      width: 280px;
      background: #111;
      border-radius: 36px;
      padding: 12px;
      box-shadow: 0 30px 80px rgba(0, 0, 0, 0.5), inset 0 0 0 2px rgba(255, 255, 255, 0.1);
    }
    .phone-screen {
      background: var(--wa-bg);
      border-radius: 26px;
      overflow: hidden;
      min-height: 480px;
    }
    .phone-header {
      background: var(--wa-header);
      padding: 0.75rem 1rem;
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }
    .phone-avatar {
      width: 32px;
      height: 32px;
      background: var(--green);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.9rem;
    }
    .phone-name {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--wa-text);
    }
    .phone-status {
      font-size: 0.7rem;
      color: var(--wa-meta);
    }
    .phone-chat {
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }
    .chat-bubble {
      max-width: 85%;
      padding: 0.5rem 0.7rem;
      border-radius: 8px;
      font-size: 0.75rem;
      line-height: 1.5;
      opacity: 0;
      animation: bubble-in 0.4s ease forwards;
    }
    .chat-bubble.user {
      align-self: flex-end;
      background: var(--wa-user);
      color: var(--wa-text);
      border-bottom-right-radius: 2px;
    }
    .chat-bubble.bot {
      align-self: flex-start;
      background: var(--wa-header);
      color: var(--wa-text);
      border-bottom-left-radius: 2px;
    }
    .chat-bubble:nth-child(1) { animation-delay: 0.5s; }
    .chat-bubble:nth-child(2) { animation-delay: 1.2s; }
    .chat-bubble:nth-child(3) { animation-delay: 2s; }
    .chat-bubble:nth-child(4) { animation-delay: 2.8s; }
    .chat-bubble:nth-child(5) { animation-delay: 3.5s; }
    @keyframes bubble-in {
      from { opacity: 0; transform: translateY(8px) scale(0.95); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    /* ── Section 2: Problem ── */
    .problem {
      position: relative;
      padding: 6rem 2rem;
      background: linear-gradient(180deg, var(--charcoal) 0%, var(--surface-warm) 100%);
      text-align: center;
    }
    .problem-inner {
      max-width: 800px;
      margin: 0 auto;
    }
    .problem h2 {
      font-family: var(--font-display);
      font-size: clamp(1.5rem, 3vw, 2.2rem);
      font-weight: 600;
      color: #fff;
      margin-bottom: 1rem;
      text-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
    }
    .problem p {
      font-size: 1.1rem;
      color: var(--text-on-dark);
      max-width: 600px;
      margin: 0 auto;
      line-height: 1.8;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
    }

    /* ── Section 3: How it Works ── */
    .how-it-works {
      padding: 6rem 2rem;
      background: var(--surface-light);
    }
    .how-inner {
      max-width: 900px;
      margin: 0 auto;
    }
    .chat-thread {
      background: var(--wa-bg);
      border-radius: 20px;
      overflow: hidden;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15);
    }
    .chat-thread-header {
      background: var(--wa-header);
      padding: 1rem 1.25rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    }
    .chat-thread-avatar {
      width: 40px;
      height: 40px;
      background: var(--green);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.1rem;
    }
    .chat-thread-info h4 {
      font-size: 0.95rem;
      font-weight: 600;
      color: var(--wa-text);
    }
    .chat-thread-info span {
      font-size: 0.75rem;
      color: var(--wa-meta);
    }
    .chat-thread-body {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
    }
    .thread-msg {
      max-width: 80%;
      padding: 0.65rem 0.9rem;
      border-radius: 10px;
      font-size: 0.88rem;
      line-height: 1.55;
    }
    .thread-msg.user {
      align-self: flex-end;
      background: var(--wa-user);
      color: var(--wa-text);
      border-bottom-right-radius: 3px;
    }
    .thread-msg.bot {
      align-self: flex-start;
      background: var(--wa-header);
      color: var(--wa-text);
      border-bottom-left-radius: 3px;
    }
    .thread-msg .msg-time {
      font-size: 0.65rem;
      color: rgba(255, 255, 255, 0.4);
      text-align: right;
      margin-top: 4px;
    }

    /* ── Section 4: Features ── */
    .features {
      padding: 6rem 2rem;
      background: var(--surface-warm);
    }
    .features-inner {
      max-width: 1100px;
      margin: 0 auto;
    }
    .features-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 1.5rem;
    }
    .feature-card {
      background: #fff;
      border: 1px solid rgba(0, 0, 0, 0.06);
      border-radius: 16px;
      padding: 2rem;
      transition: transform 0.3s, box-shadow 0.3s;
      position: relative;
      overflow: hidden;
    }
    .feature-card::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      background: linear-gradient(90deg, var(--green), var(--gold));
      opacity: 0;
      transition: opacity 0.3s;
    }
    .feature-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.08);
    }
    .feature-card:hover::before { opacity: 1; }
    .feature-icon {
      width: 48px;
      height: 48px;
      background: var(--gold-soft);
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.4rem;
      margin-bottom: 1.25rem;
    }
    .feature-card h3 {
      font-family: var(--font-display);
      font-size: 1.2rem;
      font-weight: 600;
      color: var(--text-dark);
      margin-bottom: 0.5rem;
    }
    .feature-card p {
      font-size: 0.92rem;
      color: var(--text-body);
      line-height: 1.7;
    }

    /* ── Section 5: Coverage ── */
    .coverage {
      padding: 6rem 2rem;
      background: var(--surface-light);
    }
    .coverage-inner {
      max-width: 1100px;
      margin: 0 auto;
    }
    .coverage-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1.5rem;
    }
    .coverage-card {
      background: #fff;
      border: 1px solid rgba(0, 0, 0, 0.06);
      border-radius: 16px;
      padding: 2rem;
      text-align: center;
      transition: transform 0.3s, box-shadow 0.3s;
    }
    .coverage-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 8px 30px rgba(0, 0, 0, 0.06);
    }
    .coverage-flag { font-size: 3rem; margin-bottom: 1rem; }
    .coverage-card h3 {
      font-family: var(--font-display);
      font-size: 1.3rem;
      font-weight: 600;
      color: var(--text-dark);
      margin-bottom: 0.75rem;
    }
    .coverage-stat {
      font-family: var(--font-display);
      font-size: 2rem;
      font-weight: 700;
      color: var(--green);
      margin-bottom: 0.25rem;
    }
    .coverage-stat-label {
      font-size: 0.8rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.1em;
      margin-bottom: 1rem;
    }
    .coverage-crops {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      justify-content: center;
    }
    .crop-tag {
      font-size: 0.75rem;
      color: var(--green);
      background: rgba(45, 106, 79, 0.08);
      padding: 0.25rem 0.6rem;
      border-radius: 20px;
    }

    /* ── Section 7: Final CTA ── */
    .final-cta {
      position: relative;
      padding: 8rem 2rem;
      background: var(--charcoal);
      text-align: center;
      overflow: hidden;
    }
    .final-cta::after {
      content: '';
      position: absolute;
      bottom: -20%;
      left: 50%;
      transform: translateX(-50%);
      width: 500px;
      height: 500px;
      background: radial-gradient(circle, rgba(37, 211, 102, 0.15), transparent 70%);
      pointer-events: none;
    }
    .final-cta-inner {
      position: relative;
      z-index: 2;
      max-width: 700px;
      margin: 0 auto;
    }
    .final-cta h2 {
      font-family: var(--font-display);
      font-size: clamp(2rem, 4.5vw, 3.2rem);
      font-weight: 700;
      color: #fff;
      margin-bottom: 1rem;
      line-height: 1.15;
    }
    .final-cta p {
      font-size: 1.15rem;
      color: var(--text-on-dark);
      margin-bottom: 2.5rem;
      line-height: 1.7;
    }
    .final-cta .cta-whatsapp {
      font-size: 1.1rem;
      padding: 1.1rem 2.5rem;
    }

    /* ── Section 8: Footer ── */
    footer {
      background: var(--charcoal);
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      padding: 2rem;
    }
    .footer-inner {
      max-width: 1200px;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
    }
    .footer-brand {
      font-family: var(--font-display);
      font-size: 1rem;
      font-weight: 600;
      color: rgba(255, 255, 255, 0.6);
    }
    .footer-links {
      display: flex;
      gap: 1.5rem;
    }
    .footer-links a {
      font-size: 0.8rem;
      color: rgba(255, 255, 255, 0.4);
      text-decoration: none;
      transition: color 0.2s;
    }
    .footer-links a:hover { color: var(--gold); }
    .footer-copy {
      width: 100%;
      font-size: 0.75rem;
      color: rgba(255, 255, 255, 0.3);
      margin-top: 0.5rem;
    }
    .footer-copy a {
      color: rgba(255, 255, 255, 0.4);
      text-decoration: none;
    }
    .footer-copy a:hover { color: var(--gold); }

    /* ── Responsive ── */
    @media (max-width: 768px) {
      .hero-content {
        grid-template-columns: 1fr;
        text-align: center;
        gap: 3rem;
      }
      .hero-text { max-width: 100%; }
      .hero-description { margin: 0 auto 2.5rem; }
      .phone-mockup { order: -1; }
      .phone-frame { width: 240px; }
      .phone-screen { min-height: 400px; }
      .features-grid { grid-template-columns: 1fr; }
      .coverage-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 480px) {
      .hero { padding: 5rem 1.25rem 3rem; }
      .problem,
      .how-it-works,
      .features,
      .coverage { padding: 4rem 1.25rem; }
      .final-cta { padding: 5rem 1.25rem; }
      .nav-links { gap: 1rem; }
      .nav-links a { font-size: 0.78rem; }
      .phone-frame { width: 220px; }
      .phone-screen { min-height: 360px; }
      .chat-bubble { font-size: 0.7rem; }
    }
  </style>
</head>
<body>

  <!-- Nav -->
  <nav id="mainNav">
    <div class="nav-inner">
      <a href="/" class="nav-brand">
        <span aria-hidden="true">🌾</span> Agri'Gui AI
      </a>
      <div class="nav-links">
        <a href="#fonctionnalites">Services</a>
        <a href="#couverture">Couverture</a>
        <a href="${WHATSAPP_URL}" target="_blank" rel="noopener" aria-label="Nous contacter sur WhatsApp (ouvre une nouvelle fenêtre)">WhatsApp</a>
      </div>
    </div>
  </nav>

  <!-- Section 1: Hero -->
  <section class="hero grain-overlay">
    <div class="hero-content">
      <div class="hero-text">
        <div class="hero-eyebrow">Conseiller agricole sur WhatsApp</div>
        <h1>L'agriculture intelligente,<br><em>par WhatsApp</em></h1>
        <p class="hero-description">
          Conseils personnalisés, diagnostic photo, prix du marché — tout ce dont vous avez besoin pour votre exploitation, directement sur WhatsApp.
        </p>
        <a href="${WHATSAPP_URL}" class="cta-whatsapp" target="_blank" rel="noopener">
          ${WHATSAPP_SVG}
          Discuter sur WhatsApp
        </a>
      </div>
      <div class="phone-mockup">
        <div class="phone-frame">
          <div class="phone-screen">
            <div class="phone-header">
              <div class="phone-avatar" aria-hidden="true">🌾</div>
              <div>
                <div class="phone-name">Agri'Gui AI</div>
                <div class="phone-status">en ligne</div>
              </div>
            </div>
            <div class="phone-chat" aria-label="Exemple de conversation WhatsApp">
              <div class="chat-bubble user">Bonjour ! Mes tomates ont des taches jaunes 🍅</div>
              <div class="chat-bubble bot">Bonjour ! Les taches jaunes peuvent indiquer un mildiou. Pouvez-vous m'envoyer une photo ?</div>
              <div class="chat-bubble user">📸 [Photo envoyée]</div>
              <div class="chat-bubble bot">Cela ressemble à un mildiou précoce. Je vous explique quoi faire. Suivez toujours l'étiquette du produit. 🌿</div>
              <div class="chat-bubble user">Merci ! Quel est le prix des tomates à Conakry ?</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Section 2: Problem -->
  <section class="problem">
    <div class="problem-inner">
      <div class="reveal">
        <h2>Le bon conseil, au bon moment</h2>
        <p>Beaucoup d'agriculteurs n'ont pas de conseiller technique à qui poser leurs questions quand un problème apparaît. Agri'Gui AI met le conseil agricole dans votre poche.</p>
      </div>
    </div>
  </section>

  <!-- Section 3: How it Works -->
  <section class="how-it-works" id="comment-ca-marche">
    <div class="how-inner">
      <div class="section-label reveal">Comment ça marche</div>
      <h2 class="section-heading reveal">Une conversation suffit</h2>
      <div class="chat-thread reveal">
        <div class="chat-thread-header">
          <div class="chat-thread-avatar" aria-hidden="true">🌾</div>
          <div class="chat-thread-info">
            <h4>Agri'Gui AI</h4>
            <span>en ligne</span>
          </div>
        </div>
        <div class="chat-thread-body">
          <div class="thread-msg user">
            Bonjour, je veux commencer
            <div class="msg-time">09:01</div>
          </div>
          <div class="thread-msg bot">
            Bienvenue sur Agri'Gui AI ! 🌾 Dans quelle région cultivez-vous ?
            <div class="msg-time">09:01</div>
          </div>
          <div class="thread-msg user">
            Je suis à Kindia, je cultive la banane et l'ananas
            <div class="msg-time">09:02</div>
          </div>
          <div class="thread-msg bot">
            Parfait ! Votre profil est créé. Vous pouvez maintenant me poser vos questions, m'envoyer des photos de cultures ou demander les prix du marché. Comment puis-je vous aider ? 🌱
            <div class="msg-time">09:02</div>
          </div>
          <div class="thread-msg user">
            Quel est le meilleur moment pour planter la banane plantain ici ?
            <div class="msg-time">09:03</div>
          </div>
          <div class="thread-msg bot">
            À Kindia, la période idéale est le début de la saison des pluies (mai-juin). Préparez vos rejets 2 semaines avant et espacez-les de 3m x 2m pour un bon rendement. 🍌
            <div class="msg-time">09:03</div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Section 4: Features -->
  <section class="features" id="fonctionnalites">
    <div class="features-inner">
      <div class="section-label reveal">Nos services</div>
      <h2 class="section-heading reveal">Tout pour votre exploitation</h2>
      <div class="features-grid">
        <div class="feature-card reveal-scale">
          <div class="feature-icon" aria-hidden="true">📸</div>
          <h3>Diagnostic par photo</h3>
          <p>Envoyez une photo de votre culture malade. L'IA identifie le problème et recommande un traitement adapté à votre région.</p>
        </div>
        <div class="feature-card reveal-scale reveal-delay-1">
          <div class="feature-icon" aria-hidden="true">📊</div>
          <h3>Prix du marché</h3>
          <p>Consultez des prix indicatifs pour vos cultures dans votre zone, pour mieux préparer vos ventes.</p>
        </div>
        <div class="feature-card reveal-scale reveal-delay-2">
          <div class="feature-icon" aria-hidden="true">🎤</div>
          <h3>Notes vocales</h3>
          <p>Posez vos questions par message vocal en français — Agri'Gui AI comprend votre voix et répond par texte.</p>
        </div>
        <div class="feature-card reveal-scale reveal-delay-3">
          <div class="feature-icon" aria-hidden="true">💬</div>
          <h3>Conseils personnalisés</h3>
          <p>Des réponses adaptées à votre région, vos cultures, et la saison en cours. Agri'Gui AI ne remplace pas un conseiller agricole.</p>
        </div>
      </div>
    </div>
  </section>

  <!-- Section 5: Coverage -->
  <section class="coverage" id="couverture">
    <div class="coverage-inner">
      <div class="section-label reveal">Couverture</div>
      <h2 class="section-heading reveal">Conçu pour 3 pays</h2>
      <div class="coverage-grid">
        <div class="coverage-card reveal-scale">
          <div class="coverage-flag" aria-hidden="true">🇸🇳</div>
          <h3>Sénégal</h3>
          <div class="coverage-stat">14</div>
          <div class="coverage-stat-label">Régions</div>
          <div class="coverage-crops">
            <span class="crop-tag">Arachide</span>
            <span class="crop-tag">Riz</span>
            <span class="crop-tag">Mil</span>
            <span class="crop-tag">Tomate</span>
            <span class="crop-tag">Oignon</span>
          </div>
        </div>
        <div class="coverage-card reveal-scale reveal-delay-1">
          <div class="coverage-flag" aria-hidden="true">🇬🇳</div>
          <h3>Guinée</h3>
          <div class="coverage-stat">33</div>
          <div class="coverage-stat-label">Préfectures</div>
          <div class="coverage-crops">
            <span class="crop-tag">Banane</span>
            <span class="crop-tag">Riz</span>
            <span class="crop-tag">Fonio</span>
            <span class="crop-tag">Mangue</span>
            <span class="crop-tag">Café</span>
          </div>
        </div>
        <div class="coverage-card reveal-scale reveal-delay-2">
          <div class="coverage-flag" aria-hidden="true">🇨🇮</div>
          <h3>Côte d'Ivoire</h3>
          <div class="coverage-stat">20</div>
          <div class="coverage-stat-label">Régions</div>
          <div class="coverage-crops">
            <span class="crop-tag">Cacao</span>
            <span class="crop-tag">Café</span>
            <span class="crop-tag">Hévéa</span>
            <span class="crop-tag">Igname</span>
            <span class="crop-tag">Coton</span>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Section 7: Final CTA -->
  <section class="final-cta grain-overlay">
    <div class="final-cta-inner reveal">
      <h2>Prêt à transformer votre agriculture ?</h2>
      <p>Agri'Gui AI est en phase pilote, avec accès sur invitation. Envoyez un message pour demander l'accès.</p>
      <a href="${WHATSAPP_URL}" class="cta-whatsapp" target="_blank" rel="noopener">
        ${WHATSAPP_SVG}
        Commencer maintenant
      </a>
    </div>
  </section>

  <!-- Section 8: Footer -->
  <footer>
    <div class="footer-inner">
      <div class="footer-brand" aria-hidden="true">🌾 Agri'Gui AI</div>
      <div class="footer-links">
        <a href="/privacy">Confidentialité</a>
        <a href="/terms">Conditions</a>
        <a href="/contact">Contact</a>
        <a href="/admin/dashboard">Admin</a>
      </div>
      <div class="footer-copy">
        &copy; 2026 Agri'Gui AI — Conseiller agricole intelligent pour l'Afrique de l'Ouest<br>
        Conçu par Abdoulaye Sow / <a href="https://improve-so.app" target="_blank" rel="noopener">Improve So</a>
      </div>
    </div>
  </footer>

  <script nonce="${nonce}">
    // Glassmorphism nav — toggle on scroll past hero
    (function() {
      var nav = document.getElementById('mainNav');
      var hero = document.querySelector('.hero');
      function checkScroll() {
        if (window.scrollY > hero.offsetHeight * 0.6) {
          nav.classList.add('scrolled');
        } else {
          nav.classList.remove('scrolled');
        }
      }
      window.addEventListener('scroll', checkScroll, { passive: true });
      checkScroll();
    })();

    // Intersection Observer for .reveal elements
    (function() {
      var reveals = document.querySelectorAll('.reveal, .reveal-scale, .reveal-left, .reveal-right');
      if (!('IntersectionObserver' in window)) {
        reveals.forEach(function(el) { el.classList.add('visible'); });
        return;
      }
      var observer = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.15, rootMargin: '0px 0px -50px 0px' });
      reveals.forEach(function(el) { observer.observe(el); });
    })();
  </script>

</body>
</html>`);
});

export { landing };
