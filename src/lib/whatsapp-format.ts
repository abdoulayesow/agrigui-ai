/**
 * Converts markdown formatting to WhatsApp-compatible formatting.
 * Applies as a post-processing safety net for Claude-generated responses.
 */
export function formatForWhatsApp(text: string): string {
  return text
    // Headers (## or ###) → bold
    .replace(/^#{2,3}\s+(.+)$/gm, '\n*$1*\n')
    // Markdown bold **text** → WhatsApp bold *text*
    // Use negative lookahead/lookbehind to avoid matching already-single asterisks
    .replace(/\*\*(.+?)\*\*/g, '*$1*')
    // Markdown links [text](url) → text (url)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    // Dash bullets → dot bullets
    .replace(/^- /gm, '• ')
    // Strip triple backtick code blocks (keep content)
    .replace(/```[\w]*\n?/g, '')
    // Collapse excessive newlines
    .replace(/\n{3,}/g, '\n\n');
}
