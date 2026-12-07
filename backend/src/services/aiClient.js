const axios = require('axios');
const config = require('../config/env');

const aiHttp = axios.create({
  baseURL: config.aiServiceUrl,
  timeout: 30000,
});

async function checkAiHealth() {
  try {
    const { data } = await aiHttp.get('/health', { timeout: 4000 });
    return data;
  } catch (err) {
    return { status: 'unreachable', error: err.message };
  }
}

async function validateImageWithAI({
  buffer,
  filename,
  mimetype,
  title = '',
  description = '',
  category = '',
  color = '',
  brand = '',
  distinctiveFeatures = '',
  location = '',
}) {
  const form = new FormData();
  const blob = new Blob([buffer], { type: mimetype || 'image/jpeg' });
  form.append('image', blob, filename || 'upload.jpg');
  form.append('title', title);
  form.append('description', description);
  form.append('category', category);
  form.append('color', color);
  form.append('brand', brand);
  form.append('distinctiveFeatures', distinctiveFeatures);
  form.append('location', location);

  const response = await fetch(`${config.aiServiceUrl}/api/ai/validate-image`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(45000),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`AI validation service error (${response.status}): ${errText}`);
  }
  return response.json();
}

async function embedTextWithAI(payload) {
  const { data } = await aiHttp.post('/api/ai/embed-text', payload);
  return data;
}

async function matchWithAI({ query, candidates, minScore = 0.42, topK = 10 }) {
  const { data } = await aiHttp.post('/api/ai/match', {
    query,
    candidates,
    minScore,
    topK,
  });
  return data;
}

module.exports = {
  checkAiHealth,
  validateImageWithAI,
  embedTextWithAI,
  matchWithAI,
};
