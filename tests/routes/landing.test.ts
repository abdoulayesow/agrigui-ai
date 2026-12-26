import { describe, it, expect } from 'vitest';
import { landing } from '../../src/routes/landing.js';

describe('GET / (landing page)', () => {
  it('returns a complete HTML document', async () => {
    const res = await landing.request('/');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html.trimEnd().endsWith('</html>')).toBe(true);
    expect(html.match(/<script/g)?.length).toBe(html.match(/<\/script>/g)?.length);
    expect(html).toContain('</body>');
  });

  it('states the pilot status and makes no user or result claims', async () => {
    const html = await (await landing.request('/')).text();
    expect(html).toContain('phase pilote');
    expect(html).toContain('sur invitation');
    expect(html).not.toMatch(/testimonial|milliers/i);
  });
});
