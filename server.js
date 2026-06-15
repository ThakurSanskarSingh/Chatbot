import express from 'express';
import cors from 'cors';
import { randomUUID } from 'node:crypto';
import { createInitialMessages, processUserMessage } from './chatService.js';

const app = express();
const PORT = process.env.PORT || 3001;

const sessions = new Map();

app.use(cors());
app.use(express.json());

app.post('/api/chat', async (req, res) => {
  try {
    const { message, sessionId: existingSessionId } = req.body;

    if (!message?.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    let sessionId = existingSessionId;
    if (!sessionId || !sessions.has(sessionId)) {
      sessionId = randomUUID();
      sessions.set(sessionId, createInitialMessages());
    }

    const messages = sessions.get(sessionId);
    const { reply, searchedWeb } = await processUserMessage(messages, message.trim());

    res.json({ sessionId, reply, searchedWeb });
  } catch (error) {
    console.error('Chat error:', error);
    const message =
      error?.message ||
      error?.error?.message ||
      'Failed to process message';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/chat/:sessionId', (req, res) => {
  sessions.delete(req.params.sessionId);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Chat API running at http://localhost:${PORT}`);
});
