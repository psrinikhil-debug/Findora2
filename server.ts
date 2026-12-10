import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-2.5-flash';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<[^>]+>/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function parseSafeBase64Image(
  imageUrl: unknown
): { mimeType: string; data: string } | null {
  if (typeof imageUrl !== 'string') return null;
  const match = imageUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const data = match[2].replace(/\s+/g, '');
  if (data.length > 4_000_000) return null;
  return {
    mimeType: match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase(),
    data,
  };
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    const geminiEnabled = Boolean(getGeminiClient());
    res.json({
      ok: true,
      geminiEnabled,
      model: GEMINI_MODEL,
    });
  });

  /**
   * Server-side multimodal IntakeVisionAgent upgrade endpoint.
   * Uses Gemini 2.5 Flash whenever GEMINI_API_KEY/API_KEY is present;
   * returns { fallback: true } cleanly when running without external secrets.
   */
  app.post('/api/gemini/intake', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.json({ fallback: true, reason: 'no_api_key' });
      return;
    }

    const title = cleanText(req.body?.title, 120);
    const description = cleanText(req.body?.description, 600);
    const category = cleanText(req.body?.category, 60);
    const secretDetail = cleanText(req.body?.secretDetail, 240);
    const imagePart = parseSafeBase64Image(req.body?.imageUrl);

    if (!title || !description) {
      res.status(400).json({ error: 'Title and description are required.' });
      return;
    }

    try {
      const promptText = [
        'You are IntakeVisionAgent for FINDORA AI, a Lost & Found investigation platform.',
        `Item Title: ${title}`,
        `Category: ${category}`,
        `Public Description: ${description}`,
        `Owner/Finder Private Detail: ${secretDetail}`,
        'Extract 4 to 6 concise canonical visual tags, brand (if identifiable), primary color, whether PII/privacy redaction is required (true for IDs, wallets, credit cards, exposed laptop/phone screens), and 1-2 hidden micro-details for ownership verification.',
      ].join('\n');

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (imagePart) {
        parts.push({ inlineData: imagePart });
      }
      parts.push({ text: promptText });

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              visualTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              brand: { type: Type.STRING },
              primaryColor: { type: Type.STRING },
              privacyRedacted: { type: Type.BOOLEAN },
              secretAttributes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              reasoning: { type: Type.STRING },
            },
            required: ['visualTags', 'privacyRedacted', 'secretAttributes', 'reasoning'],
          },
        },
      });

      const rawJson = (response.text ?? '').trim();
      const parsed = JSON.parse(rawJson);
      res.json({
        fallback: false,
        ...parsed,
      });
    } catch (err) {
      console.error('[FINDORA] Gemini intake fallback triggered:', err instanceof Error ? err.message : 'unknown');
      res.json({ fallback: true, reason: 'upstream_error' });
    }
  });

  /**
   * Server-side OwnershipGuardianAgent trap-question synthesis endpoint.
   */
  app.post('/api/gemini/quiz', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.json({ fallback: true, reason: 'no_api_key' });
      return;
    }

    const title = cleanText(req.body?.title, 120);
    const category = cleanText(req.body?.category, 60);
    const zone = cleanText(req.body?.zone, 60);
    const secretAttributes = Array.isArray(req.body?.secretAttributes)
      ? req.body.secretAttributes.map((s: unknown) => cleanText(s, 200)).filter(Boolean).slice(0, 4)
      : [];

    if (!title || secretAttributes.length === 0) {
      res.status(400).json({ error: 'Title and secretAttributes are required.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [
          'You are OwnershipGuardianAgent for FINDORA AI.',
          `Create 2 multiple-choice ownership verification questions for "${title}" (${category}, zone: ${zone}).`,
          `True owner-only vault facts: ${secretAttributes.join(' | ')}`,
          'Each question must have exactly 4 concise options (1 truthful option matching the vault fact + 3 plausible distractors) and the 0-based correctOptionIndex.',
        ].join('\n'),
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    prompt: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctOptionIndex: { type: Type.INTEGER },
                  },
                  required: ['prompt', 'options', 'correctOptionIndex'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ fallback: false, questions: parsed.questions ?? [] });
    } catch (err) {
      console.error('[FINDORA] Gemini quiz fallback triggered:', err instanceof Error ? err.message : 'unknown');
      res.json({ fallback: true, reason: 'upstream_error' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FINDORA AI Command Center listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start FINDORA AI server:', err);
  process.exit(1);
});
