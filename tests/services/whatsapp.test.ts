import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { resetConfigCache } from '../../src/lib/config.js';
import { sendMessage, downloadMedia } from '../../src/services/whatsapp.js';

const TEST_ENV = {
  DATABASE_URL: 'postgresql://localhost/test',
  WHATSAPP_TOKEN: 'test_wa_token',
  WHATSAPP_VERIFY_TOKEN: 'test_verify_token',
  WHATSAPP_PHONE_NUMBER_ID: '999888777',
  CLAUDE_API_KEY: 'sk-ant-test',
  ADMIN_API_KEY: 'admin_key',
  WHATSAPP_APP_SECRET: 'test_app_secret',
};

describe('whatsapp service', () => {
  const originalEnv = { ...process.env };
  const mockFetch = vi.fn();

  beforeEach(() => {
    resetConfigCache();
    process.env = { ...originalEnv, ...TEST_ENV };
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockReset();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetConfigCache();
    vi.unstubAllGlobals();
  });

  describe('sendMessage', () => {
    it('constructs correct request', async () => {
      mockFetch.mockResolvedValueOnce({ ok: true });

      await sendMessage('221771234567', {
        type: 'text',
        text: { body: 'Bonjour' },
      });

      expect(mockFetch).toHaveBeenCalledOnce();
      const [url, options] = mockFetch.mock.calls[0];
      expect(url).toBe(
        'https://graph.facebook.com/v21.0/999888777/messages',
      );
      expect(options.method).toBe('POST');
      expect(options.headers['Authorization']).toBe('Bearer test_wa_token');
      expect(options.headers['Content-Type']).toBe('application/json');

      const body = JSON.parse(options.body);
      expect(body.messaging_product).toBe('whatsapp');
      expect(body.to).toBe('221771234567');
      expect(body.type).toBe('text');
      expect(body.text.body).toBe('Bonjour');
    });

    it('throws on non-retryable API error (4xx) without retry', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        text: async () => '{"error":"invalid token"}',
      });

      await expect(
        sendMessage('221771234567', {
          type: 'text',
          text: { body: 'test' },
        }),
      ).rejects.toThrow('WhatsApp API error [400]');

      // Only 1 fetch call — no retries for 4xx
      expect(mockFetch).toHaveBeenCalledOnce();
      expect(consoleSpy).toHaveBeenCalledOnce();
      expect(consoleSpy.mock.calls[0][0]).not.toContain('221771234567');
      consoleSpy.mockRestore();
    });

    it('retries on 5xx server error then succeeds', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: async () => 'Internal Server Error',
      });
      mockFetch.mockResolvedValueOnce({ ok: true });

      await sendMessage('221771234567', {
        type: 'text',
        text: { body: 'retry test' },
      });

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('retries on 429 rate limit then succeeds', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        text: async () => 'Rate limited',
      });
      mockFetch.mockResolvedValueOnce({ ok: true });

      await sendMessage('221771234567', {
        type: 'text',
        text: { body: 'rate limit test' },
      });

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('exhausts retries on persistent 5xx', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      const serverError = {
        ok: false,
        status: 500,
        text: async () => 'Server Error',
      };
      mockFetch.mockResolvedValue(serverError);

      await expect(
        sendMessage('221771234567', {
          type: 'text',
          text: { body: 'fail test' },
        }),
      ).rejects.toThrow('WhatsApp API error [500]');

      // 1 initial + 2 retries = 3 total
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });
  });

  describe('downloadMedia', () => {
    it('fetches media URL then downloads binary', async () => {
      const mediaUrl = 'https://lookaside.fbsbx.com/media/12345';
      const binaryData = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

      // First call: get media metadata
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ url: mediaUrl }),
      });

      // Second call: download binary
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => binaryData.buffer,
      });

      const result = await downloadMedia('media_123');

      expect(mockFetch).toHaveBeenCalledTimes(2);

      // Verify first call (metadata)
      const [metaUrl, metaOptions] = mockFetch.mock.calls[0];
      expect(metaUrl).toBe('https://graph.facebook.com/v21.0/media_123');
      expect(metaOptions.headers['Authorization']).toBe('Bearer test_wa_token');

      // Verify second call (download)
      const [downloadUrl, downloadOptions] = mockFetch.mock.calls[1];
      expect(downloadUrl).toBe(mediaUrl);
      expect(downloadOptions.headers['Authorization']).toBe('Bearer test_wa_token');

      expect(result).toBeInstanceOf(Buffer);
      expect(result.length).toBe(4);
    });

    it('throws on metadata fetch failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        text: async () => 'Not found',
      });

      await expect(downloadMedia('bad_id')).rejects.toThrow(
        'Failed to get media URL [404]',
      );
    });

    it('throws on binary download failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ url: 'https://lookaside.fbsbx.com/media/456' }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      await expect(downloadMedia('media_456')).rejects.toThrow(
        'Failed to download media [500]',
      );
    });

    it('rejects media URLs from non-Meta domains', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ url: 'https://evil.example.com/steal-token' }),
      });

      await expect(downloadMedia('media_bad')).rejects.toThrow(
        'Media URL not from allowed Meta CDN domain',
      );
    });
  });
});
