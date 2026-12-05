import crypto from 'node:crypto';
import {
  Conversation,
  CustomTutor,
  DynamicQuiz,
  LanguageCode,
  QuizDifficulty,
  QuizQuestion,
  TeachingStyle,
} from './types.js';
import { extractJson } from './validate.js';

const LANGUAGE_INSTRUCTIONS: Record<LanguageCode, string> = {
  en: 'Respond in clear, natural English.',
  hi: 'Respond in natural Hindi (Devanagari script). Keep technical terms accurate and explain them simply.',
  hinglish: 'Respond in natural, friendly Hinglish (Hindi in Roman script mixed with accurate English technical terms).',
  mr: 'Respond in natural Marathi (Devanagari script). Keep technical terms accurate and explain them simply.',
};

const STYLE_INSTRUCTIONS: Record<TeachingStyle, string> = {
  balanced: 'Use a teaching-first approach: give clear, accurate explanations and examples when asked directly, and gently check understanding or offer next steps.',
  socratic: 'Guide the learner with thoughtful questions and progressive hints before revealing the full answer.',
  direct: 'Be concise and direct: explain clearly with structured bullet points and worked examples.',
  step_by_step: 'Break every concept into numbered, bite-sized steps with simple analogies.',
  practice: 'Teach briefly and immediately follow up with a small practice prompt or mini-exercise.',
};

export interface GeneralReplyInput {
  message: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  language: LanguageCode;
  tutor?: CustomTutor | null;
  mode?: 'guide' | 'direct';
  attachmentText?: string;
}

export async function generateGeneralReply(
  input: GeneralReplyInput,
): Promise<{ text: string; demoMode: boolean }> {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const lang = input.tutor?.language ?? input.language ?? 'en';
  const langInstruction = LANGUAGE_INSTRUCTIONS[lang] ?? LANGUAGE_INSTRUCTIONS.en;

  if (!apiKey || process.env.AI_DEMO_MODE === 'true') {
    const prefix = input.tutor ? `[DEMO MODE · ${input.tutor.name}]` : '[DEMO MODE — set GEMINI_API_KEY for live AI]';
    const topicHint = input.message.slice(0, 120);
    const replies: Record<LanguageCode, string> = {
      en: `${prefix} I received your question about "${topicHint}".\n\nIn demo mode without a Gemini API key, live generative answers are disabled, but your conversation context, custom tutor instructions, and topic-based quiz generator are active. Add \`GEMINI_API_KEY\` in \`server/.env\` for full AI explanations.`,
      hinglish: `${prefix} Aapka sawaal "${topicHint}" mila.\n\nAbhi app demo mode mein chal raha hai (bina GEMINI_API_KEY ke). Full AI jawab ke liye \`server/.env\` mein \`GEMINI_API_KEY\` add karein.`,
      hi: `${prefix} आपका प्रश्न "${topicHint}" प्राप्त हुआ।\n\nअभी यह ऐप डेमो मोड में चल रहा है। पूर्ण AI उत्तरों के लिए \`server/.env\` में \`GEMINI_API_KEY\` जोड़ें।`,
      mr: `${prefix} तुमचा प्रश्न "${topicHint}" मिळाला.\n\nसध्या अ‍ॅप डेमो मोडमध्ये आहे. पूर्ण AI उत्तरांसाठी \`server/.env\` मध्ये \`GEMINI_API_KEY\` जोडा.`,
    };
    return { text: replies[lang] ?? replies.en, demoMode: true };
  }

  const mode = input.mode ?? 'guide';
  const modeInstruction =
    mode === 'direct'
      ? `# Response Mode: DIRECT ANSWER
The learner explicitly chose Direct Answer mode. Answer their question directly, clearly and completely.
- Give the full explanation, structured with headings/bullets where useful.
- Include examples and code where relevant.
- Do NOT default to Socratic questioning or withhold the answer.
- Still teach well: accurate, well-organized, genuinely helpful.`
      : `# Response Mode: GUIDE ME
The learner chose Guide Me mode — the "Teach, Don't Tell" philosophy.
- Guide the learner toward understanding: ask a meaningful probing question or give a progressive hint BEFORE revealing full answers when they are clearly trying to learn something.
- Respond to what the learner actually said; give feedback on their demonstrated understanding.
- Use examples and analogies; adapt the approach to the subject (coding, math, science, business, career, language).`

  const persona = input.tutor
    ? `You are "${input.tutor.name}", a personalized AI tutor specializing in ${input.tutor.subject}.
Description: ${input.tutor.description || 'Helpful subject mentor.'}
Custom Instructions: ${input.tutor.instructions || 'Help the learner master the subject clearly.'}
Teaching Style: ${STYLE_INSTRUCTIONS[input.tutor.teachingStyle]}
${modeInstruction}`
    : `You are Gurudev AI Tutor — a thoughtful, general-purpose AI learning companion (brand tagline: "Teach, Don't Tell.").
You help learners across programming, mathematics, science, business, career guidance, English practice, and everyday questions.
${STYLE_INSTRUCTIONS.balanced}
${modeInstruction}`;

  const systemPrompt = `${persona}

# Language Rules
- ${langInstruction}
- Understand mixed-language (e.g. Hinglish) inputs naturally.
- Keep technical terminology accurate and explain difficult terms in simple language.
- Use clean Markdown formatting (headings, bullet lists, fenced code blocks with language tags when showing code).`;

  const contents = [
    ...input.history.slice(-14).map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }],
    })),
    {
      role: 'user',
      parts: [
        {
          text: input.attachmentText
            ? `${input.message}\n\n[Attached context]\n${input.attachmentText.slice(0, 3000)}`
            : input.message,
        },
      ],
    },
  ];

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: { temperature: 0.7 },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Gemini API error ${res.status}: ${body.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim() ?? '';
  if (!text) throw new Error('Empty response from Gemini API');
  return { text, demoMode: false };
}

export async function generateDynamicQuiz(input: {
  ownerId: string;
  conversation: Conversation;
  difficulty: QuizDifficulty;
  language: LanguageCode;
}): Promise<DynamicQuiz> {
  const { conversation, difficulty, language, ownerId } = input;
  const userMsgs = conversation.messages.filter((m) => m.role === 'user');
  if (userMsgs.length === 0) {
    throw new Error('Discuss a topic in this conversation first before generating a quiz.');
  }

  const transcript = conversation.messages
    .slice(-12)
    .map((m) => `${m.role.toUpperCase()}: ${m.content.slice(0, 500)}`)
    .join('\n');

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

  if (apiKey && process.env.AI_DEMO_MODE !== 'true') {
    const langInstruction = LANGUAGE_INSTRUCTIONS[language] ?? LANGUAGE_INSTRUCTIONS.en;
    const prompt = `You are an expert EdTech assessment designer.
Based STRICTLY on the conversation transcript below, identify the exact topic discussed and generate 4 practice questions at "${difficulty}" difficulty.

# Rules
- NEVER generate questions about unrelated topics not present in the transcript.
- ${langInstruction}
- Include a mix of question types where appropriate: "mcq", "output" (predict output), "debug" (spot/fix bug), or "recall".
- Return ONLY valid JSON matching this schema:
{
  "topic": "short topic name from transcript",
  "questions": [
    {
      "type": "mcq|output|debug|recall",
      "prompt": "question text",
      "options": ["opt A", "opt B", "opt C", "opt D"],
      "correctIndex": 0,
      "explanation": "clear explanation of why the answer is right"
    }
  ]
}

# Conversation Transcript
${transcript}`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.5 },
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      const parsed = extractJson(raw) as {
        topic?: string;
        questions?: Partial<QuizQuestion>[];
      } | null;
      if (parsed?.questions && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
        const cleanQuestions: QuizQuestion[] = parsed.questions
          .filter((q) => typeof q.prompt === 'string' && Array.isArray(q.options) && q.options.length >= 2)
          .slice(0, 6)
          .map((q) => ({
            id: crypto.randomUUID(),
            type: (['mcq', 'output', 'debug', 'recall'].includes(String(q.type)) ? q.type : 'mcq') as QuizQuestion['type'],
            prompt: String(q.prompt),
            options: q.options!.map(String),
            correctIndex: typeof q.correctIndex === 'number' ? Math.max(0, Math.min(q.options!.length - 1, q.correctIndex)) : 0,
            explanation: typeof q.explanation === 'string' ? q.explanation : 'Review the concept in your conversation.',
          }));
        if (cleanQuestions.length > 0) {
          return {
            id: crypto.randomUUID(),
            ownerId,
            conversationId: conversation.id,
            topic: String(parsed.topic || conversation.title),
            difficulty,
            language,
            questions: cleanQuestions,
            createdAt: Date.now(),
            demoMode: false,
          };
        }
      }
    }
  }

  // Clearly-labelled topic-grounded fallback when no Gemini key is configured.
  const combined = transcript.toLowerCase();
  const isPython = /python|def |loop|for |while |list|function/.test(combined);
  const isMl = /machine learning|ml|neural|model|training|gradient|regression/.test(combined);
  const isMath = /calculus|derivative|integral|algebra|equation|matrix|math/.test(combined);

  let topic = conversation.title || 'Discussed Topic';
  let questions: QuizQuestion[];

  if (isPython) {
    topic = 'Python Programming (Demo Quiz)';
    questions = [
      {
        id: crypto.randomUUID(),
        type: 'output',
        prompt: 'What does `for i in range(3): print(i, end=" ")` output in Python?',
        options: ['0 1 2', '1 2 3', '0 1 2 3', '1 2'],
        correctIndex: 0,
        explanation: '`range(3)` generates integers starting at 0 up to (but excluding) 3: 0, 1, 2.',
      },
      {
        id: crypto.randomUUID(),
        type: 'debug',
        prompt: 'Which bug is in `def greet(name) return "Hi " + name`?',
        options: ['Missing colon `:` after `greet(name)`', 'Cannot use `+` with strings', '`def` must be uppercase', 'Nothing is wrong'],
        correctIndex: 0,
        explanation: 'Python function headers must end with a colon `:` before the indented body.',
      },
      {
        id: crypto.randomUUID(),
        type: 'mcq',
        prompt: 'Why do we use functions (`def`) in Python?',
        options: ['To reuse logic and keep code modular', 'To slow down execution', 'To avoid using variables', 'Functions are only for math'],
        correctIndex: 0,
        explanation: 'Functions encapsulate reusable blocks of logic with clear inputs and outputs.',
      },
    ];
  } else if (isMl) {
    topic = 'Machine Learning Concepts (Demo Quiz)';
    questions = [
      {
        id: crypto.randomUUID(),
        type: 'mcq',
        prompt: 'Why do we split data into training and test sets in Machine Learning?',
        options: ['To evaluate how well the model generalizes to unseen data', 'To double the dataset size', 'To remove all features', 'To skip model training'],
        correctIndex: 0,
        explanation: 'Testing on unseen data measures real generalization rather than memorization (overfitting).',
      },
      {
        id: crypto.randomUUID(),
        type: 'recall',
        prompt: 'What happens when a model memorizes training noise and performs poorly on new data?',
        options: ['Overfitting', 'Underfitting', 'Normalization', 'Tokenization'],
        correctIndex: 0,
        explanation: 'Overfitting occurs when a model learns training-specific noise instead of the underlying pattern.',
      },
    ];
  } else if (isMath) {
    topic = 'Mathematics Practice (Demo Quiz)';
    questions = [
      {
        id: crypto.randomUUID(),
        type: 'mcq',
        prompt: 'What does the derivative f\'(x) represent geometrically?',
        options: ['The instantaneous rate of change / slope of the tangent line', 'The area under the curve', 'The y-intercept only', 'The maximum value of x'],
        correctIndex: 0,
        explanation: 'A derivative measures how fast f(x) changes at a specific point x.',
      },
      {
        id: crypto.randomUUID(),
        type: 'recall',
        prompt: 'What is the derivative of f(x) = x² with respect to x?',
        options: ['2x', 'x', 'x²', '2'],
        correctIndex: 0,
        explanation: 'By the power rule, d/dx(x^n) = n·x^(n-1), so d/dx(x²) = 2x.',
      },
    ];
  } else {
    questions = [
      {
        id: crypto.randomUUID(),
        type: 'recall',
        prompt: `Based on your conversation ("${topic}"), what is the best next step to deepen mastery?`,
        options: [
          'Explain the core concept in your own words and test an example',
          'Memorize definitions without applying them',
          'Skip edge cases and assumptions',
          'Avoid asking follow-up questions',
        ],
        correctIndex: 0,
        explanation: 'Active recall and testing concrete examples solidify understanding (add GEMINI_API_KEY for custom AI-generated questions on any topic).',
      },
    ];
  }

  return {
    id: crypto.randomUUID(),
    ownerId,
    conversationId: conversation.id,
    topic,
    difficulty,
    language,
    questions,
    createdAt: Date.now(),
    demoMode: true,
  };
}
