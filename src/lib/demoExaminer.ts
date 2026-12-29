import type {
  AnswerResponse,
  ExaminerLanguage,
  ExaminerStyle,
  HintResponse,
  HistoryTurn,
  StartResponse,
  VivaReport,
} from './types';

interface DemoQuestion {
  topic: string;
  english: string;
  romanUrdu: string;
  hintEnglish: string;
  hintRomanUrdu: string;
  keywords: string[];
  keyMissingEnglish: string;
  keyMissingRomanUrdu: string;
  tipEnglish: string;
  tipRomanUrdu: string;
}

export const DEMO_QUESTIONS: DemoQuestion[] = [
  {
    topic: 'Deadlock Fundamentals',
    english: 'What is a deadlock, and can you name its four necessary conditions?',
    romanUrdu: 'Deadlock kya hota hai, aur kya aap iski chaar zaroori conditions bata sakte hain?',
    hintEnglish:
      'Think of two processes waiting forever for resources held by each other. The four conditions include mutual exclusion and circular wait.',
    hintRomanUrdu:
      'Do aise processes sochein jo hamesha ek doosre ke resources ka wait karte hain. Mutual exclusion aur circular wait in mein shamil hain.',
    keywords: ['mutual', 'hold', 'wait', 'preemption', 'circular', 'resource', 'block', 'forever'],
    keyMissingEnglish:
      'Mention all four Coffman conditions clearly: mutual exclusion, hold and wait, no preemption, and circular wait.',
    keyMissingRomanUrdu:
      'Chaaroon Coffman conditions wazeh karein: mutual exclusion, hold and wait, no preemption, aur circular wait.',
    tipEnglish: 'Name each condition briefly, then illustrate deadlock with a quick two-process example.',
    tipRomanUrdu: 'Har condition ka naam short mein lein, phir do processes ki aasan example dein.',
  },
  {
    topic: 'Process vs Thread',
    english: 'How does a thread differ from a process in terms of memory and switching cost?',
    romanUrdu: 'Memory aur switching cost ke lihaz se thread aur process mein kya farq hai?',
    hintEnglish:
      'Consider whether they share the same address space and which one requires saving more CPU state during a context switch.',
    hintRomanUrdu:
      'Sochein ke kya woh same address space share karte hain aur kis mein context switch zyada mehnga hota hai.',
    keywords: ['share', 'memory', 'address', 'lightweight', 'fast', 'context', 'stack', 'heap', 'isolated'],
    keyMissingEnglish:
      'Highlight that threads share code, data, and heap within a process while keeping their own stack and registers.',
    keyMissingRomanUrdu:
      'Batayein ke threads code, data aur heap share karte hain magar apna stack aur registers alag rakhte hain.',
    tipEnglish: 'Compare them across two axes: memory isolation and context-switch overhead.',
    tipRomanUrdu: 'Compare karte waqt do points cover karein: memory sharing aur context switch speed.',
  },
  {
    topic: 'Virtual Memory & Paging',
    english: 'Why do operating systems use paging, and what causes a page fault?',
    romanUrdu: 'Operating systems paging kyun use karte hain, aur page fault kab hota hai?',
    hintEnglish:
      'Think about running programs larger than physical RAM and what happens when a requested page is not currently loaded in memory.',
    hintRomanUrdu:
      'Physical RAM se baray programs chalane ka sochein, aur tab kya hota hai jab required page RAM mein maujood na ho.',
    keywords: ['ram', 'disk', 'frame', 'page', 'table', 'missing', 'contiguous', 'fragmentation', 'swap', 'memory'],
    keyMissingEnglish:
      'Add that paging avoids external fragmentation and a page fault triggers the OS to load the page from disk into a free frame.',
    keyMissingRomanUrdu:
      'Yeh add karein ke paging external fragmentation khatam karti hai aur page fault par OS disk se page RAM mein load karta hai.',
    tipEnglish: 'Walk through a page fault step by step: CPU check, trap to OS, disk fetch, update table.',
    tipRomanUrdu: 'Page fault ko steps mein samjhayein: CPU check, OS trap, disk se load, table update.',
  },
  {
    topic: 'CPU Scheduling',
    english: 'What is the main trade-off of Round Robin scheduling when choosing the time quantum?',
    romanUrdu: 'Round Robin scheduling mein time quantum choose karte waqt main trade-off kya hota hai?',
    hintEnglish:
      'Compare what happens if the time quantum is very small versus if it becomes very large.',
    hintRomanUrdu:
      'Compare karein agar time quantum bohat chota ho ya bohat bara ho jaye.',
    keywords: ['small', 'large', 'quantum', 'overhead', 'context', 'fcfs', 'response', 'fair', 'switch'],
    keyMissingEnglish:
      'Explain both extremes: a tiny quantum increases context-switch overhead, while a huge quantum behaves like FCFS.',
    keyMissingRomanUrdu:
      'Dono extremes batayein: chota quantum context-switch overhead barhata hai, aur bara quantum FCFS ban jata hai.',
    tipEnglish: 'Whenever an examiner asks about a trade-off, state both extremes in one crisp sentence each.',
    tipRomanUrdu: 'Jab trade-off poocha jaye, dono extremes ek ek short sentence mein wazeh karein.',
  },
  {
    topic: 'Synchronization & Mutexes',
    english: 'When would you use a mutex instead of a counting semaphore?',
    romanUrdu: 'Aap counting semaphore ke bajaye mutex kab use karenge?',
    hintEnglish:
      'Focus on ownership and whether you are protecting a single resource or tracking multiple identical slots.',
    hintRomanUrdu:
      'Ownership par focus karein — kya aap ek single resource protect kar rahe hain ya multiple slots count kar rahe hain.',
    keywords: ['single', 'owner', 'lock', 'unlock', 'count', 'binary', 'critical', 'mutual', 'multiple'],
    keyMissingEnglish:
      'Note that a mutex enforces ownership (only the locking thread unlocks it) and protects one resource, while a counting semaphore manages N instances.',
    keyMissingRomanUrdu:
      'Mutex mein ownership hoti hai (jis thread ne lock kiya wahi unlock karta hai), jabke semaphore multiple resources count karta hai.',
    tipEnglish: 'Anchor your answer with a real scenario like protecting a bank balance versus a connection pool.',
    tipRomanUrdu: 'Answer ko real example se pakka karein, jaise bank balance ke liye mutex aur connection pool ke liye semaphore.',
  },
];

function computeDemoScore(answer: string, question: DemoQuestion, style: ExaminerStyle): number {
  const normalized = answer.toLowerCase();
  const wordCount = normalized.split(/\s+/).filter(Boolean).length;
  let hits = 0;
  for (const kw of question.keywords) {
    if (normalized.includes(kw)) hits += 1;
  }

  let score = 4 + Math.min(4, hits) + (wordCount >= 18 ? 2 : wordCount >= 10 ? 1 : 0);
  if (style === 'Strict') score -= 1;
  if (style === 'Friendly') score += 1;
  return Math.max(2, Math.min(10, score));
}

export function demoStart(
  subject: string,
  style: ExaminerStyle,
  language: ExaminerLanguage
): StartResponse {
  const first = DEMO_QUESTIONS[0];
  if (language === 'Roman Urdu') {
    const greeting =
      style === 'Friendly'
        ? `Salam! Demo mode mein aapka khush amdeed hai. Aaram se ${subject} ka pehla sawal sunein.`
        : style === 'Strict'
          ? `Hum demo mode mein ${subject} ka viva shuru kar rahe hain. Jawab seedha aur wazeh rakhein.`
          : `Assalam-o-Alaikum. Yeh demo mode hai. Aaiye ${subject} ke 5 sample sawalat se shuru karein.`;
    return {
      greeting,
      question: first.romanUrdu,
      topic: first.topic,
      questionNumber: 1,
    };
  }

  const greeting =
    style === 'Friendly'
      ? `Welcome to demo mode for ${subject}. Take a calm breath and answer in your own words.`
      : style === 'Strict'
        ? `We are beginning the ${subject} demo viva. Keep your answers precise and structured.`
        : `Welcome. You are in demo mode with 5 sample questions. Let us begin.`;

  return {
    greeting,
    question: first.english,
    topic: first.topic,
    questionNumber: 1,
  };
}

export function demoAnswer(
  questionNumber: number,
  studentAnswer: string,
  style: ExaminerStyle,
  language: ExaminerLanguage
): AnswerResponse {
  const currentIdx = Math.min(DEMO_QUESTIONS.length - 1, Math.max(0, questionNumber - 1));
  const current = DEMO_QUESTIONS[currentIdx];
  const score = computeDemoScore(studentAnswer, current, style);
  const nextIdx = (currentIdx + 1) % DEMO_QUESTIONS.length;
  const next = DEMO_QUESTIONS[nextIdx];
  const isFinalLoop = currentIdx === DEMO_QUESTIONS.length - 1;

  if (language === 'Roman Urdu') {
    return {
      score,
      right:
        score >= 7
          ? 'Aap ne core concept sahi direction mein samjhaya aur relevant alfaaz istemal kiye.'
          : 'Aap ne koshish achi ki aur topic ki bunyadi samajh nazar aa rahi hai.',
      missed: current.keyMissingRomanUrdu,
      tip: current.tipRomanUrdu,
      nextQuestion: isFinalLoop
        ? `Yeh aakhri demo sawal tha — aap report dekh sakte hain ya dobara practice karein. Ek bonus sawal: ${next.romanUrdu}`
        : next.romanUrdu,
      topic: next.topic,
      questionNumber: questionNumber + 1,
    };
  }

  return {
    score,
    right:
      score >= 7
        ? 'You captured the main idea clearly and used relevant technical terms.'
        : 'You made a solid attempt and identified the starting point of the concept.',
    missed: current.keyMissingEnglish,
    tip: current.tipEnglish,
    nextQuestion: isFinalLoop
      ? `That completes all 5 demo questions — click "End and get report" for your summary, or revisit this question: ${next.english}`
      : next.english,
    topic: next.topic,
    questionNumber: questionNumber + 1,
  };
}

export function demoHint(questionNumber: number, language: ExaminerLanguage): HintResponse {
  const idx = Math.min(DEMO_QUESTIONS.length - 1, Math.max(0, questionNumber - 1));
  const current = DEMO_QUESTIONS[idx];
  return {
    hint: language === 'Roman Urdu' ? current.hintRomanUrdu : current.hintEnglish,
  };
}

export function demoReport(history: HistoryTurn[], language: ExaminerLanguage): VivaReport {
  if (!history.length) {
    return {
      overallScore: 0,
      summary:
        language === 'Roman Urdu'
          ? 'Koi jawab record nahi hua. Dobara koshish karein aur kam az kam ek sawal ka jawab dein.'
          : 'No answers were recorded yet. Try answering at least one question before generating a report.',
      strongTopics: [],
      weakTopics: DEMO_QUESTIONS.slice(0, 2).map((q) => q.topic),
      revisions:
        language === 'Roman Urdu'
          ? [
              'Deadlock ki chaar conditions yaad karein.',
              'Process aur thread ka farq ek table mein likhein.',
              'Bol kar ek minute ka jawab practice karein.',
            ]
          : [
              'Review the four necessary conditions for deadlock.',
              'Compare processes and threads across memory and speed.',
              'Practise defining one concept aloud in 30 seconds.',
            ],
    };
  }

  const avg = Math.round(
    history.reduce((sum, turn) => sum + turn.score, 0) / history.length
  );
  const strongTopics = history
    .filter((t) => t.score >= 7)
    .map((t) => t.topic)
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .slice(0, 3);
  const weakTopics = history
    .filter((t) => t.score < 7)
    .map((t) => t.topic)
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .slice(0, 3);

  return {
    overallScore: avg,
    summary:
      language === 'Roman Urdu'
        ? `Yeh demo report hai. Aap ne ${history.length} sawalat ke jawabat diye aur aap ka overall score ${avg}/10 raha.`
        : `This is a demo report based on ${history.length} answered question${history.length === 1 ? '' : 's'}, with an average score of ${avg} out of 10.`,
    strongTopics,
    weakTopics,
    revisions:
      language === 'Roman Urdu'
        ? [
            'Har definition ko aik aasan real-world example ke sath bolein.',
            'Jin topics mein score 7 se kam tha un ke core keywords revise karein.',
            'Jawab dene se pehle 2 seconds ruk kar points arrange karein.',
          ]
        : [
            'Pair every definition with one concrete real-world example.',
            'Revisit topics scored below 7 and write down three key terms each.',
            'Pause for two seconds before speaking so your points stay in order.',
          ],
  };
}
