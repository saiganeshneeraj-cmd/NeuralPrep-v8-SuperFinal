const express = require('express');
const router = express.Router();
const https = require('https');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';

// POST /api/chat
router.post('/', async (req, res) => {
  const { message, subject, context } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });

  const systemContext = `You are NeuralPrep AI, a helpful exam preparation assistant for college students in India. 
The student is preparing for their exams. ${subject ? `They are studying: ${subject}.` : ''}
${context ? `Their study context: ${context}` : ''}
Give short, clear, helpful answers focused on exam preparation, study tips, and subject explanations.
Keep responses under 150 words. Be encouraging and friendly. Use simple language.`;

  if (!GEMINI_API_KEY) {
    // Smart fallback responses
    return res.json({ reply: getSmartFallback(message, subject) });
  }

  try {
    const reply = await callGemini(systemContext + '\n\nStudent question: ' + message);
    return res.json({ reply });
  } catch (e) {
    return res.json({ reply: getSmartFallback(message, subject) });
  }
});

async function callGemini(prompt) {
  const body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.7, maxOutputTokens: 200 }
  });
  return new Promise((resolve, reject) => {
    const urlObj = new URL(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`);
    const options = { hostname: urlObj.hostname, path: urlObj.pathname + urlObj.search, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } };
    const req = https.request(options, response => {
      let data = '';
      response.on('data', chunk => data += chunk);
      response.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve(json.candidates?.[0]?.content?.parts?.[0]?.text || 'I could not generate a response. Please try again.');
        } catch { reject(new Error('Parse error')); }
      });
    });
    req.on('error', reject);
    req.setTimeout(8000, () => { req.destroy(); reject(new Error('Timeout')); });
    req.write(body); req.end();
  });
}

function getSmartFallback(message, subject) {
  const msg = message.toLowerCase();
  if (msg.includes('tip') || msg.includes('how to study')) return `📚 Study Tips: 1) Use active recall — test yourself instead of re-reading. 2) Study in 25-min Pomodoro sessions. 3) Focus on weak subjects first. 4) Practice previous year questions. 5) Take short breaks every hour!`;
  if (msg.includes('stress') || msg.includes('anxiety') || msg.includes('nervous')) return `💪 Don't worry! Exam stress is normal. Try: deep breathing for 2 mins, short walks, proper sleep (7-8 hrs), and remember — one step at a time. You've got this! 🌟`;
  if (msg.includes('time') || msg.includes('schedule')) return `⏰ Time Management Tips: 1) Study hardest subject when energy is high (morning). 2) Use the 2-hour deep work blocks. 3) Review notes before sleep. 4) Keep phone away during study. Use NeuralPrep's roadmap for your schedule!`;
  if (msg.includes('forget') || msg.includes('remember') || msg.includes('memory')) return `🧠 Memory Tips: 1) Use spaced repetition — review after 1 day, 3 days, 7 days. 2) Create mind maps. 3) Teach the concept to someone else. 4) Use mnemonics for formulas. 5) Write notes by hand!`;
  if (msg.includes('exam') || msg.includes('test')) return `📝 Exam Strategy: 1) Read all questions first. 2) Attempt easy questions first. 3) Manage time — don't spend too long on one question. 4) Review answers if time permits. 5) Stay calm and confident!`;
  if (subject) return `📖 For ${subject}: Focus on understanding core concepts, practice past papers, and make short revision notes. Use the AI Suggest feature to get important topics. You can do it! 💪`;
  return `🤖 Hi! I'm NeuralPrep AI. Ask me anything about exam preparation, study tips, subject concepts, or stress management. I'm here to help you succeed! 📚`;
}

module.exports = router;
