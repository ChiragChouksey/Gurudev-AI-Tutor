import { describe, it, expect, beforeEach } from 'vitest';
import {
  enterAnonymousOrSynthetic,
  createConversation,
  appendConversationMessage,
  renameConversation,
  deleteConversation,
  createCustomTutor,
  listCustomTutors,
  updateCustomTutor,
  deleteCustomTutor,
} from '../src/store.js';
import { generateDynamicQuiz } from '../src/generalAi.js';

describe('general AI platform store & quiz grounding', () => {
  let ownerId: string;

  beforeEach(() => {
    const { account } = enterAnonymousOrSynthetic('guest', 'Test Learner', 'en');
    ownerId = account.id;
  });

  it('creates, renames, and deletes general conversations', () => {
    const conv = createConversation(ownerId, 'New Conversation', 'en');
    appendConversationMessage(conv, { role: 'user', content: 'Explain Python functions' });
    expect(conv.title).toContain('Explain Python functions');

    const renamed = renameConversation(conv.id, ownerId, 'Python Functions Study');
    expect(renamed?.title).toBe('Python Functions Study');

    expect(deleteConversation(conv.id, ownerId)).toBe(true);
  });

  it('isolates custom tutors per owner and supports CRUD', () => {
    const tutor = createCustomTutor(ownerId, {
      name: 'Math Coach',
      subject: 'Calculus',
      instructions: 'Explain derivatives intuitively.',
      language: 'hinglish',
      teachingStyle: 'step_by_step',
    });
    expect(listCustomTutors(ownerId).some((t) => t.id === tutor.id)).toBe(true);
    expect(listCustomTutors('other-user-id').length).toBe(0);

    const updated = updateCustomTutor(tutor.id, ownerId, { name: 'Calculus Pro' });
    expect(updated?.name).toBe('Calculus Pro');
    expect(deleteCustomTutor(tutor.id, ownerId)).toBe(true);
  });

  it('refuses to generate a quiz when no topic was discussed', async () => {
    const emptyConv = createConversation(ownerId, 'Empty', 'en');
    await expect(
      generateDynamicQuiz({ ownerId, conversation: emptyConv, difficulty: 'medium', language: 'en' }),
    ).rejects.toThrow();
  });

  it('generates topic-grounded quiz from discussed Python conversation', async () => {
    const conv = createConversation(ownerId, 'Python Loops', 'en');
    appendConversationMessage(conv, { role: 'user', content: 'How do Python for loops work?' });
    appendConversationMessage(conv, { role: 'assistant', content: 'A Python for loop iterates over sequences.' });

    const quiz = await generateDynamicQuiz({
      ownerId,
      conversation: conv,
      difficulty: 'easy',
      language: 'en',
    });
    expect(quiz.conversationId).toBe(conv.id);
    expect(quiz.questions.length).toBeGreaterThan(0);
    expect(quiz.topic.toLowerCase()).toContain('python');
  });
});
