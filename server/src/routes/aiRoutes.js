import express from 'express';
import { z } from 'zod';
import { optionalAuthenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { analyzeRequestDraftRuleBased, runAiAssistant } from '../services/aiAssistantService.js';

const router = express.Router();

const assistSchema = z.object({
  question: z.string().max(1000).optional().default(''),
  draft: z.record(z.any()).optional().nullable(),
});

// POST /api/ai/assist — Conversational & workflow guidance (with external API + rule-based fallback)
router.post('/assist', optionalAuthenticate, validateBody(assistSchema), async (req, res, next) => {
  try {
    const result = await runAiAssistant({
      question: req.body.question,
      draft: req.body.draft || null,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/ai/analyze-request — Completeness check & urgency classification for human review
router.post(
  '/analyze-request',
  optionalAuthenticate,
  validateBody(z.object({ draft: z.record(z.any()) })),
  async (req, res, next) => {
    try {
      const analysis = analyzeRequestDraftRuleBased(req.body.draft);
      res.json(analysis);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
