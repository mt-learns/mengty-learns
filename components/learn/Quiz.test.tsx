// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { quizOrder } from '../../lib/quiz-order';
import { Quiz } from './Quiz';

afterEach(cleanup);

const questions = [
  {
    question: 'Which map keeps insertion order?',
    options: [
      { label: 'LinkedHashMap', description: 'It links the entries.', correct: true },
      { label: 'HashMap', description: 'It has no order.' },
      { label: 'TreeMap', description: 'It sorts by key.' },
    ],
  },
];

describe('Quiz', () => {
  it('shows no explanation and no right answer before a choice', () => {
    render(<Quiz questions={questions} />);
    expect(screen.queryByText('It links the entries.')).toBeNull();
    expect(screen.queryByLabelText('Right answer')).toBeNull();
    expect(screen.queryByText('Try again')).toBeNull();
  });

  it('explains every option after a choice, and keeps the first choice', () => {
    render(<Quiz questions={questions} />);
    fireEvent.click(screen.getByText('HashMap'));
    fireEvent.click(screen.getByText('LinkedHashMap'));
    expect(screen.getByText('It links the entries.')).toBeInTheDocument();
    expect(screen.getByText('It sorts by key.')).toBeInTheDocument();
    expect(screen.getByLabelText('Your answer, not right')).toBeInTheDocument();
    expect(screen.getByText('0 of 1 right')).toBeInTheDocument();
  });

  it('starts again with nothing chosen', () => {
    render(<Quiz questions={questions} />);
    fireEvent.click(screen.getByText('LinkedHashMap'));
    expect(screen.getByText('1 of 1 right')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Try again'));
    expect(screen.queryByText('It links the entries.')).toBeNull();
  });
});

describe('quizOrder', () => {
  it('gives the same order every time, with each option once', () => {
    expect(quizOrder('Why?', 4)).toEqual(quizOrder('Why?', 4));
    expect([...quizOrder('Why?', 4)].sort()).toEqual([0, 1, 2, 3]);
  });

  it('puts the first option in every place about equally often', () => {
    const places = [0, 0, 0];
    for (let i = 0; i < 900; i++) places[quizOrder(`Question ${i}?`, 3).indexOf(0)]++;
    for (const n of places) expect(n).toBeGreaterThan(240);
  });
});
