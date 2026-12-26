import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock config
vi.mock('../../src/lib/config.js', () => ({
  getConfig: vi.fn().mockReturnValue({
    OPENAI_API_KEY: 'test-openai-key',
    OPENAI_TRANSCRIBE_MODEL: 'gpt-4o-mini-transcribe',
    WHATSAPP_TOKEN: 'test-token',
    WHATSAPP_PHONE_NUMBER_ID: '123',
  }),
}));

// Mock whatsapp download
vi.mock('../../src/services/whatsapp.js', () => ({
  downloadMedia: vi.fn(),
}));

// Mock openai
const mockCreate = vi.fn();
vi.mock('openai', () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      audio: {
        transcriptions: {
          create: mockCreate,
        },
      },
    })),
    toFile: vi.fn().mockImplementation(async (buffer: Buffer, name: string) => ({ name, buffer })),
  };
});

import { getConfig } from '../../src/lib/config.js';
import { downloadMedia } from '../../src/services/whatsapp.js';
import { handleVoiceNote, resetOpenAIClient } from '../../src/services/voice-transcription.js';

const mockGetConfig = vi.mocked(getConfig);
const mockDownloadMedia = vi.mocked(downloadMedia);

describe('voice-transcription service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetOpenAIClient();
    mockGetConfig.mockReturnValue({
      OPENAI_API_KEY: 'test-openai-key',
      OPENAI_TRANSCRIBE_MODEL: 'gpt-4o-mini-transcribe',
      WHATSAPP_TOKEN: 'test-token',
      WHATSAPP_PHONE_NUMBER_ID: '123',
      WHATSAPP_VERIFY_TOKEN: 'verify',
      WHATSAPP_APP_SECRET: 'secret',
      DATABASE_URL: 'postgres://test',
      CLAUDE_API_KEY: 'claude-key',
      PORT: 3000,
      ADMIN_API_KEY: 'admin-key',
    });
  });

  it('returns transcript from the transcription API', async () => {
    const audioBuffer = Buffer.from('fake-audio-data');
    mockDownloadMedia.mockResolvedValueOnce(audioBuffer);
    mockCreate.mockResolvedValueOnce({ text: 'Mes tomates ont des taches noires' });

    const result = await handleVoiceNote('media_123');

    expect(result).toBe('Mes tomates ont des taches noires');
    expect(mockDownloadMedia).toHaveBeenCalledWith('media_123');
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gpt-4o-mini-transcribe',
        language: 'fr',
      }),
      expect.objectContaining({ timeout: expect.any(Number) }),
    );
  });

  it('throws when download fails', async () => {
    mockDownloadMedia.mockRejectedValueOnce(new Error('Download failed'));

    await expect(handleVoiceNote('media_bad')).rejects.toThrow('Download failed');
  });

  it('throws when the transcription API fails', async () => {
    mockDownloadMedia.mockResolvedValueOnce(Buffer.from('audio'));
    mockCreate.mockRejectedValueOnce(new Error('Whisper API error'));

    await expect(handleVoiceNote('media_123')).rejects.toThrow('Whisper API error');
  });

  it('throws when OPENAI_API_KEY is not configured', async () => {
    mockGetConfig.mockReturnValue({
      OPENAI_API_KEY: undefined,
      WHATSAPP_TOKEN: 'test-token',
      WHATSAPP_PHONE_NUMBER_ID: '123',
      WHATSAPP_VERIFY_TOKEN: 'verify',
      WHATSAPP_APP_SECRET: 'secret',
      DATABASE_URL: 'postgres://test',
      CLAUDE_API_KEY: 'claude-key',
      PORT: 3000,
      ADMIN_API_KEY: 'admin-key',
    });
    mockDownloadMedia.mockResolvedValueOnce(Buffer.from('audio'));

    await expect(handleVoiceNote('media_123')).rejects.toThrow('OPENAI_API_KEY is not configured');
  });

  it('throws when audio file exceeds 10MB', async () => {
    const largeBuffer = Buffer.alloc(11 * 1024 * 1024);
    mockDownloadMedia.mockResolvedValueOnce(largeBuffer);

    await expect(handleVoiceNote('media_large')).rejects.toThrow('Audio file too large');
  });

  it('throws when transcription returns empty text', async () => {
    mockDownloadMedia.mockResolvedValueOnce(Buffer.from('audio'));
    mockCreate.mockResolvedValueOnce({ text: '' });

    await expect(handleVoiceNote('media_empty')).rejects.toThrow('empty text');
  });
});
