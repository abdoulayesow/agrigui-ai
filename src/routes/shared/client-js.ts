// Client-side helpers embedded verbatim into dashboard <script> bodies. Kept in
// one place so security-critical logic (HTML escaping) can't drift between the
// admin and agent dashboards.

// Escapes for HTML text AND quoted-attribute contexts. The textContent trick does
// not escape quotes, which is unsafe when the value lands inside a double-quoted
// attribute (e.g. title="..."), so escape explicitly.
export const CLIENT_ESCAPE_HTML = `
    function escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }`;
