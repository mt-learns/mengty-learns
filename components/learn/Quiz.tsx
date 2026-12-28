'use client';

import { useId, useState } from 'react';
import { Check, X } from 'lucide-react';
import { quizOrder } from '../../lib/quiz-order';

interface QuizProps {
  questions: {
    question: string;
    options: {
      label: string;
      description: string;
      correct?: boolean;
    }[];
  }[];
}

export function Quiz({ questions }: QuizProps) {
  const [chosen, setChosen] = useState<Record<number, number>>({});
  const uid = useId();
  const [round, setRound] = useState(0);
  const done = Object.keys(chosen).length === questions.length;
  const score = questions.filter((q, i) => q.options[chosen[i]]?.correct).length;

  return (
    <div className="my-6 rounded-card border bg-card p-6 shadow-sm">
      <h3 className="text-lg font-bold font-headline mb-4">Check Yourself</h3>
      <div className="space-y-6">
        {questions.map((q, i) => {
          const answered = chosen[i] !== undefined;
          return (
            <div key={i} className="space-y-3" role="group" aria-labelledby={`${uid}-${i}`}>
              <p id={`${uid}-${i}`} className="font-reading font-semibold text-body">{i + 1}. {q.question}</p>
              <div className="grid grid-cols-1 gap-2">
                {quizOrder(q.question, q.options.length, round).map((j) => {
                  const opt = q.options[j];
                  const isChosen = chosen[i] === j;
                  let tone = 'border-border';
                  if (answered && opt.correct) tone = 'border-primary bg-primary/5 text-primary';
                  else if (isChosen) tone = 'border-destructive bg-destructive/5 text-destructive';

                  return (
                    <button
                      key={j}
                      type="button"
                      aria-pressed={isChosen}
                      aria-disabled={answered}
                      onClick={() => {
                        if (!answered) setChosen((prev) => ({ ...prev, [i]: j }));
                      }}
                      className={`font-reading text-left p-3 rounded-panel border transition-all motion-reduce:transition-none ${tone} ${answered ? 'cursor-default' : 'hover:border-primary/50'} min-h-tap`}
                    >
                      <span className="flex items-start gap-2 font-semibold">
                        <span className="flex-1">{opt.label}</span>
                        {answered && opt.correct && <Check size={20} strokeWidth={1.75} className="shrink-0" aria-label="Right answer" />}
                        {isChosen && !opt.correct && <X size={20} strokeWidth={1.75} className="shrink-0" aria-label="Your answer, not right" />}
                      </span>
                      {answered && <span className="mt-0.5 block text-muted-foreground text-subheadline">{opt.description}</span>}
                    </button>
                  );
                })}
              </div>
              <p className="sr-only" role="status">{answered ? (q.options[chosen[i]].correct ? 'Right.' : 'Not right. The right answer is marked.') : ''}</p>
            </div>
          );
        })}
      </div>
      {done && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <p className="font-reading font-semibold text-body">{score} of {questions.length} right</p>
          <button
            type="button"
            onClick={() => {
              setChosen({});
              setRound(round + 1);
            }}
            className="min-h-tap rounded-panel border border-border px-4 font-reading font-semibold hover:border-primary/50"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
