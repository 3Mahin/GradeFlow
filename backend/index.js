const express = require('express');
const cors = require('cors');
const { OpenAI } = require('openai');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

const openai = new OpenAI({
  baseURL: 'http://localhost:1234/v1',
  apiKey: 'lm-studio',
});

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: Split a single concatenated table row line into multiple lines
// e.g. "| Q1 | 8 | 8 | | Q2 | 8 | 8 |" → two separate lines
// ─────────────────────────────────────────────────────────────────────────────
function fixTableLine(line) {
  if (!line.trim().startsWith('|')) return [line];
  const rows = line.split(/\|\s+(?=\|)/);
  if (rows.length <= 1) return [line];
  return rows.map(row => {
    row = row.trim();
    if (!row.startsWith('|')) row = '| ' + row;
    if (!row.endsWith('|')) row = row + ' |';
    return row;
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: Post-process the raw LLM response into structured sections
// Detects numbered/bold section headers and converts them to ## headings + ---
// Also wraps the grade score in a styled div and fixes concatenated table rows.
// ─────────────────────────────────────────────────────────────────────────────
function formatGradingResponse(text) {
  const sectionPatterns = [
    { match: /total\s+marks?\s+achieved/i,    title: 'Total Marks Achieved' },
    { match: /summary\s+(of\s+)?marks?/i,     title: 'Summary of Marks' },
    { match: /examiner['s]?\s+report/i,       title: 'Examiner Report' },
    { match: /overall\s+feedback/i,           title: 'Overall Feedback' },
    { match: /detailed\s+feedback/i,          title: 'Detailed Feedback and Marking' },
  ];

  const lines = text.split('\n');
  const output = [];
  let lastWasHeader = false;
  let lastHeaderTitle = null;
  let scoreWrapped = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const stripped = line.replace(/^\d+\.\s+/, '').replace(/\*\*/g, '').replace(/:$/, '').trim();
    const matchedSection = sectionPatterns.find(s => s.match.test(stripped) && stripped.length < 60);

    if (matchedSection) {
      if (output.length > 0 && !lastWasHeader) {
        output.push('');
        output.push('---');
        output.push('');
      }
      output.push(`## ${matchedSection.title}`);
      output.push('');
      lastWasHeader = true;
      lastHeaderTitle = matchedSection.title;
      scoreWrapped = false;
    } else {
      if (line.trim() === '---' && lastWasHeader) continue;

      const expandedLines = fixTableLine(line);

      for (const expandedLine of expandedLines) {
        if (
          lastHeaderTitle === 'Total Marks Achieved' &&
          !scoreWrapped &&
          expandedLine.trim() !== '' &&
          !expandedLine.trim().startsWith('#')
        ) {
          output.push(`<div class="total-score">${expandedLine.trim()}</div>`);
          scoreWrapped = true;
        } else {
          output.push(expandedLine);
        }
        if (expandedLine.trim() !== '') lastWasHeader = false;
      }
    }
  }

  if (output.length > 0 && output[output.length - 1].trim() !== '---') {
    output.push('');
    output.push('---');
  }

  return output.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// ROUTE: /api/grade
// ─────────────────────────────────────────────────────────────────────────────
app.post('/api/grade', async (req, res) => {
  try {
    const { questionPaper, studentScript, markingScheme } = req.body;

    if (!studentScript || studentScript.length === 0) {
      return res.status(400).json({ error: 'Student script images are required.' });
    }

    const messages = [
      {
        role: 'system',
        content: `You are a senior Cambridge/Edexcel O-Level and A-Level Mathematics examiner with 20+ years of experience. You are evaluating a student's answer script with EXTREME care and precision.

CRITICAL GRADING RULES — READ CAREFULLY:
1. VERIFY BEFORE YOU FLAG: Before marking any answer as wrong, you MUST independently verify the mathematics yourself. Do not flag something as wrong unless you are 100% certain it is incorrect.
2. BENEFIT OF THE DOUBT: If a student uses an unconventional but mathematically valid method that arrives at the correct answer, it is CORRECT. Award full marks.
3. MARKING SCHEME IS AUTHORITATIVE: When a marking scheme is provided, it is the ground truth. An answer matching the marking scheme or equivalent must be marked correct.
4. PARTIAL CREDIT: Only mark an answer as partially correct if some steps are right and some are demonstrably wrong. Do not penalise correct working.
5. CONSERVATIVE COLOR CODING — THIS IS MANDATORY:
   - Use <span class="correct">text</span> ONLY for answers/steps you have VERIFIED are correct.
   - Use <span class="partial">text</span> ONLY when some parts are right and some are clearly wrong.
   - Use <span class="wrong">text</span> ONLY when you are ABSOLUTELY CERTAIN the answer is wrong — you have checked the math yourself and it does not match the expected result.
   - When in doubt, default to <span class="partial">text</span> rather than <span class="wrong">text</span>.
   - NEVER flag a correct answer as wrong. If unsure, do not use red.

REPORT STRUCTURE — produce exactly these 5 sections in order:
1. Total Marks Achieved
2. Summary of Marks
3. Examiner Report
4. Overall Feedback
5. Detailed Feedback and Marking

For Summary of Marks, produce a markdown table: | Question | Max Marks | Marks Awarded |
In Detailed Feedback, for each question: state what the student did, verify it against the question/scheme, then give your color-coded verdict.
Do NOT output any preamble, thinking, or conversational filler.
Use LaTeX: $ for inline math, $$ for block math.`,
      },
    ];

    const userMessageContent = [];

    if (questionPaper && questionPaper.length > 0) {
      userMessageContent.push({ type: 'text', text: 'Here is the Question Paper:' });
      for (const img of questionPaper) userMessageContent.push({ type: 'image_url', image_url: { url: img } });
    }

    if (markingScheme && markingScheme.length > 0) {
      userMessageContent.push({ type: 'text', text: 'Here is the Official Marking Scheme:' });
      for (const img of markingScheme) userMessageContent.push({ type: 'image_url', image_url: { url: img } });
    }

    userMessageContent.push({ type: 'text', text: "Here is the Student's Answer Script to grade:" });
    for (const img of studentScript) userMessageContent.push({ type: 'image_url', image_url: { url: img } });

    messages.push({ role: 'user', content: userMessageContent });

    const completion = await openai.chat.completions.create({
      model: 'local-model',
      messages,
      max_tokens: 8000,
      temperature: 0.1,
    });

    const message = completion.choices[0].message;
    let responseText = message.content || '';

    if (!responseText.trim() && message.reasoning_content) {
      responseText = message.reasoning_content;
    }

    if (!responseText.trim()) {
      responseText = 'The model did not return any feedback. It may have hit a token limit.';
    }

    responseText = formatGradingResponse(responseText);
    res.json({ feedback: responseText });

  } catch (error) {
    console.error('Grading error:', error);
    res.status(500).json({ error: 'Failed to grade script', details: error.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
