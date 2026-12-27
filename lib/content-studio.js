'use strict';
const axios = require('axios');
const MAX_TOPIC_LENGTH = 1400;
const MAX_PROMPT_LENGTH = 10000;
const MAX_OUTPUT_LENGTH = 7500;
const LANGUAGES = Object.freeze({ rw: 'Kinyarwanda', en: 'English', fr: 'French' });
const PLATFORMS = Object.freeze({ youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram', facebook: 'Facebook' });
const ACTIONS = Object.freeze({
  ideas: ['ideas', 'idea'], script: ['script', 'video'], shorts: ['shorts', 'reels'],
  titles: ['titles', 'title'], description: ['description', 'desc', 'seo'], caption: ['caption', 'social'],
  thumbnail: ['thumbnail', 'thumb'], film: ['film', 'story', 'scenes'], calendar: ['calendar', 'plan'],
  repurpose: ['repurpose', 'repackage'], hooks: ['hooks', 'hook']
});

function parseCreatorRequest(args = []) {
  const tokens = Array.isArray(args) ? args.map(String) : [];
  const raw = (tokens.shift() || 'help').toLowerCase();
  const action = Object.keys(ACTIONS).find(key => ACTIONS[key].includes(raw)) || raw;
  const options = { language: 'auto', platform: 'youtube', duration: 'short', days: 7, style: 'engaging' };
  const topicParts = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const equal = token.match(/^--(lang|language|platform|duration|days|style)=(.+)$/i);
    if (equal) {
      const key = equal[1].toLowerCase(), value = equal[2].trim().toLowerCase();
      if (key === 'lang' || key === 'language') options.language = value;
      else if (key === 'platform') options.platform = value;
      else if (key === 'duration') options.duration = value;
      else if (key === 'days') options.days = Number(value);
      else options.style = value;
      continue;
    }
    if (/^--(lang|language|platform|duration|days|style)$/i.test(token)) {
      const key = token.slice(2).toLowerCase(), value = tokens[i + 1];
      if (!value) continue;
      i++;
      if (key === 'lang' || key === 'language') options.language = value.toLowerCase();
      else if (key === 'platform') options.platform = value.toLowerCase();
      else if (key === 'duration') options.duration = value.toLowerCase();
      else if (key === 'days') options.days = Number(value);
      else options.style = value.toLowerCase();
      continue;
    }
    topicParts.push(token);
  }
  const topic = topicParts.join(' ').trim();
  if (topic.length > MAX_TOPIC_LENGTH) throw new Error('Your topic is too long. Keep it under ' + MAX_TOPIC_LENGTH + ' characters.');
  if (!['auto', ...Object.keys(LANGUAGES)].includes(options.language)) throw new Error('Language must be auto, rw, en, or fr.');
  if (!Object.hasOwn(PLATFORMS, options.platform)) throw new Error('Platform must be youtube, tiktok, instagram, or facebook.');
  if (!Number.isInteger(options.days) || options.days < 1 || options.days > 30) throw new Error('Calendar length must be from 1 to 30 days.');
  if (!/^(short|long|\d{1,2}(?:s|m))$/.test(options.duration)) throw new Error('Duration must be short, long, or a value such as 30s, 60s, or 5m.');
  if (!/^[a-z0-9-]{2,30}$/.test(options.style)) throw new Error('Style should be a short word or hyphenated phrase, such as cinematic or educational.');
  return { action, topic, ...options };
}

function languageRule(language) {
  if (language === 'auto') return 'Match the language used in the topic/request. If mainly Kinyarwanda, write natural modern Kinyarwanda; otherwise use clear English. Do not mix languages unnecessarily.';
  return 'Write all audience-facing content in ' + LANGUAGES[language] + '. Keep production labels and headings in that same language.';
}

function buildCreatorPrompt(request) {
  const { action, topic, language, platform, duration, days, style } = request;
  if (!ACTIONS[action] || !topic) throw new TypeError('A supported creation action and topic are required.');
  const common = [
    'You are MUSHII Creator Studio, an expert content strategist, screenwriter and short-form producer.',
    'Create original, practical, ready-to-produce content for a solo or small creator with a small budget.',
    'Prefer faceless-friendly production: voice-over, screen recordings, stock/AI visuals, simple motion graphics and on-screen text.',
    'Do not copy existing creators, scripts, copyrighted characters or a living creator\'s exact style. Avoid fabricated statistics, fake quotes and invented sources.',
    'For factual, news, health, science or technology claims, identify facts the creator should verify before publishing.',
    'Make the hook immediate, pacing strong and CTA natural. Do not pad with generic advice.',
    languageRule(language),
    'Target platform: ' + PLATFORMS[platform] + '. Creative style: ' + style + '.',
    'Creator brief/topic: ' + topic
  ].join('\n');

  const tasks = {
    ideas: ['Generate 10 distinct content ideas. For each give title, promise, first-3-second hook, format, audience and why it could hold attention. Finish with the strongest 3 and why.'],
    script: ['Write one complete production-ready script for ' + duration + '. Short means 45–60 seconds; long means 5–8 minutes unless otherwise specified. Include title, audience promise, hook, timed scenes, voice-over/dialogue, exact on-screen text, visual directions for a faceless creator, transitions, sound cues and CTA. Every scene needs a concise AI image/video prompt and visual continuity notes. Use natural spoken language.'],
    shorts: ['Create 3 distinct vertical Shorts/Reels/TikTok scripts, each 30–60 seconds. Include different hooks, timed voice-over, on-screen text, visual prompts, sound/edit cues and CTA. Each version must stand alone.'],
    titles: ['Generate 15 original titles grouped by curiosity, benefit/how-to, story and searchable angles. Avoid misleading clickbait. Select the strongest 3 and suggest an A/B test pair.'],
    description: ['Create a publish-ready YouTube description: strong first two lines, concise summary, viewer benefit, editable chapter timestamp placeholders, natural keywords, 3–5 relevant hashtags and CTA. Do not invent video details or keyword-stuff.'],
    caption: ['Create 5 social captions: curiosity, education, storytelling, community question and direct CTA. Include platform-appropriate lengths and 3–6 relevant hashtags each.'],
    thumbnail: ['Create 3 YouTube thumbnail concepts. For each specify focal subject, composition, background, emotion/contrast, 2–4 word overlay, placement and detailed 16:9 image-generation prompt. Prompts must say no words, no logos, no watermark; keep overlay text separate and phone-readable.'],
    film: ['Build an original faceless AI short-film pack: title, genre, logline, emotional promise, synopsis, character bible, visual bible (palette, lighting, camera language, aspect ratio) and 6–8 scenes. Each scene needs duration, location/time, action, voice-over/dialogue, image prompt, image-to-video motion prompt, sound design and continuity notes. End with edit sequence and asset checklist. Do not imitate a named film or copyrighted character.'],
    calendar: ['Create a ' + days + '-day content calendar. Each day: topic, format, hook, audience value, production asset and CTA. Balance tutorials, stories, comparisons, experiments and audience engagement. Finish with a realistic batch-production workflow and measurement ideas.'],
    repurpose: ['Create a content repurposing pack: one YouTube video angle and outline, 3 distinct Shorts/Reels, one Instagram/Facebook caption, one community poll and one short X post. Make every format add a different angle. Give publishing order.'],
    hooks: ['Generate 20 opening hooks mixing curiosity, contrast, problem/solution, mini-story and direct benefit. Keep each speakable in 3–8 seconds. Select the strongest 5 and pair each with a visual.']
  };
  const prompt = common + '\n\nTASK:\n' + tasks[action].join('\n');
  if (prompt.length > MAX_PROMPT_LENGTH) throw new Error('The brief is too long after formatting. Shorten the topic and try again.');
  return prompt;
}

async function callOpenAICompatible(prompt) {
  const key = process.env.AGENT_API_KEY || process.env.OPENAI_API_KEY || '';
  if (!key) return null;
  const base = (process.env.AGENT_API_URL || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = process.env.AGENT_MODEL || process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const response = await axios.post(base + '/chat/completions', {
    model,
    messages: [
      { role: 'system', content: 'You are MUSHII Creator Studio. Return polished, original and production-ready content.' },
      { role: 'user', content: prompt }
    ],
    temperature: 0.8,
    max_tokens: 2200
  }, { headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, timeout: 35000 });
  const value = response.data?.choices?.[0]?.message?.content;
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

async function callChAt(prompt) {
  try {
    const response = await axios.post('https://ch.at/api/chat', { message: prompt }, {
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'MUSHII-Creator-Studio/1.0' }, timeout: 18000
    });
    const value = response.data?.answer || response.data?.reply || response.data?.message || response.data?.response || response.data?.result;
    return typeof value === 'string' && value.trim().length > 2 ? value.trim() : null;
  } catch { return null; }
}

async function callPollinations(prompt) {
  try {
    const url = 'https://text.pollinations.ai/' + encodeURIComponent(prompt.slice(0, 3500)) + '?model=openai&seed=' + (Date.now() % 9999);
    const response = await axios.get(url, { timeout: 22000, responseType: 'text' });
    return typeof response.data === 'string' && response.data.trim().length > 2 ? response.data.trim() : null;
  } catch { return null; }
}

async function generateContent(prompt) {
  try {
    const configured = await callOpenAICompatible(prompt);
    if (configured) return configured;
  } catch (error) {
    console.error('[CreatorStudio] Configured provider failed:', error.response?.status || error.code || 'provider error');
  }
  const results = await Promise.allSettled([callChAt(prompt), callPollinations(prompt)]);
  for (const result of results) if (result.status === 'fulfilled' && result.value) return result.value;
  throw new Error('AI providers are unavailable right now. Try again later, or configure AGENT_API_KEY / AGENT_API_URL in private server secrets.');
}

function splitWhatsAppMessage(value, maxLength = 3200) {
  const text = String(value || '').trim();
  if (!text) return [];
  const chunks = [];
  let remaining = text;
  while (remaining.length > maxLength) {
    let cut = remaining.lastIndexOf('\n', maxLength);
    if (cut < maxLength * 0.55) cut = remaining.lastIndexOf(' ', maxLength);
    if (cut < maxLength * 0.55) cut = maxLength;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

module.exports = {
  ACTIONS, LANGUAGES, PLATFORMS, MAX_TOPIC_LENGTH, MAX_OUTPUT_LENGTH,
  parseCreatorRequest, buildCreatorPrompt, generateContent, splitWhatsAppMessage,
  callOpenAICompatible, callChAt, callPollinations
};
