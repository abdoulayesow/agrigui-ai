// Extension-agent dashboard styles — mobile-first (agents use phones in the field).

export function agentCss(): string {
  return `
  body {
    font-family: var(--font-body);
    background: var(--surface-light);
    color: var(--text-body);
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
  }
  .wrap { max-width: 640px; margin: 0 auto; padding: 1rem; }

  .topbar {
    display: flex; align-items: center; gap: 0.5rem;
    padding: 1rem; max-width: 640px; margin: 0 auto;
    font-family: var(--font-display); font-weight: 700; color: var(--text-dark);
  }
  .topbar .emoji { font-size: 1.4rem; }

  .card {
    background: #fff; border: 1px solid var(--color-border);
    border-radius: var(--radius); box-shadow: var(--shadow-sm);
    padding: 1.25rem; margin-bottom: 1rem;
  }

  .hero { background: var(--green); color: var(--text-on-dark); border: none; }
  .hero h1 { font-family: var(--font-display); font-size: 1.15rem; font-weight: 700; color: #fff; margin-bottom: 0.25rem; }
  .hero .sub { font-size: 0.85rem; color: rgba(255,255,255,0.8); }
  .hero .stat { font-size: 2.5rem; font-weight: 800; color: #fff; line-height: 1.1; margin: 0.75rem 0 0.25rem; }
  .hero .stat-label { font-size: 0.8rem; color: rgba(255,255,255,0.8); }

  .link-row {
    display: flex; gap: 0.5rem; margin-top: 1rem; align-items: stretch;
  }
  .link-row input {
    flex: 1; min-width: 0; font-size: 0.8rem; padding: 0.6rem 0.75rem;
    border: 1px solid rgba(255,255,255,0.3); border-radius: var(--radius-sm);
    background: rgba(255,255,255,0.12); color: #fff;
  }
  .btn {
    cursor: pointer; border: none; border-radius: var(--radius-sm);
    padding: 0.6rem 0.9rem; font-weight: 600; font-size: 0.8rem;
    background: var(--gold); color: var(--charcoal); white-space: nowrap;
    font-family: var(--font-body); transition: filter var(--transition-fast);
  }
  .btn:hover { filter: brightness(1.05); }

  .section-title {
    font-family: var(--font-display); font-size: 0.95rem; font-weight: 700;
    color: var(--text-dark); margin-bottom: 0.75rem;
  }

  .farmer {
    display: flex; flex-direction: column; gap: 0.2rem;
    padding: 0.75rem 0; border-bottom: 1px solid var(--color-border);
  }
  .farmer:last-child { border-bottom: none; }
  .farmer .name { font-weight: 600; color: var(--text-dark); font-size: 0.95rem; }
  .farmer .meta { font-size: 0.8rem; color: var(--text-muted); }
  .farmer .crops { font-size: 0.8rem; color: var(--green); }
  .badge {
    display: inline-block; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.02em;
    padding: 0.1rem 0.5rem; border-radius: var(--radius-pill);
    background: var(--gold-soft); color: var(--color-warning);
  }
  .badge.active { background: rgba(45,106,79,0.12); color: var(--green); }

  .crop-bar { display: flex; align-items: center; gap: 0.5rem; margin: 0.4rem 0; font-size: 0.85rem; }
  .crop-bar .label { width: 38%; color: var(--text-dark); }
  .crop-bar .track { flex: 1; height: 8px; background: var(--surface-warm); border-radius: var(--radius-pill); overflow: hidden; }
  .crop-bar .fill { height: 100%; background: var(--green-light); border-radius: var(--radius-pill); }
  .crop-bar .count { width: 1.5rem; text-align: right; color: var(--text-muted); font-variant-numeric: tabular-nums; }

  .muted { color: var(--text-muted); font-size: 0.85rem; }
  .cap-note { margin-top: 0.75rem; text-align: center; }
  .empty { text-align: center; padding: 1.5rem 0; color: var(--text-muted); font-size: 0.9rem; }
  .loading, .error { text-align: center; padding: 3rem 1rem; color: var(--text-muted); }
  .error .big { font-size: 2rem; margin-bottom: 0.5rem; }

  .show-more {
    display: block; width: 100%; margin-top: 0.75rem; text-align: center;
    background: none; border: none; color: var(--green); font-weight: 600;
    font-size: 0.85rem; cursor: pointer; font-family: var(--font-body);
  }
  `;
}
