import React from 'react';
import { useWorkflow } from '../store/workflowContext';

export default function PreviewStep() {
  const { design, bookDetails } = useWorkflow();

  const ty = design.typography || 'hybrid';
  const layout = design.layout || 'standard';
  const trim = (design.trim || '5.5x8.5').replace('x', '×');

  const headingClass = ty === 'serif' ? 'font-serif' : 'font-sans';
  const bodyClass = ty === 'serif' ? 'font-serif' : ty === 'sans' ? 'font-sans' : 'font-serif';
  const subheadClass = ty === 'hybrid' ? 'font-sans text-slate-500' : `${headingClass} text-slate-500`;
  const layoutBodyClass =
    layout === 'spacious'
      ? 'text-[17px] leading-8'
      : layout === 'compact'
      ? 'text-[15px] leading-6'
      : 'text-base leading-7';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left: book preview */}
      <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm">
        <div className="text-sm text-slate-500 mb-2">Live Preview – {trim}" Format</div>
        <div className="border rounded-xl p-6 shadow-sm">
          <h1 className={`text-3xl font-bold mb-2 ${headingClass}`}>{bookDetails.title || 'Chapter One'}</h1>
          <h2 className={`text-xl mb-4 ${subheadClass}`}>The Beginning</h2>

          <p className={`mb-3 ${bodyClass} ${layoutBodyClass}`}>
            In the quiet town of Millbrook, where autumn leaves danced through cobblestone streets and the scent
            of fresh bread wafted from corner bakeries, something remarkable was about to unfold.
          </p>
          <p className={`mb-3 ${bodyClass} ${layoutBodyClass}`}>
            Margaret closed her weathered journal, its pages filled with decades of dreams and observations. Today marked
            the beginning of a new chapter—not just in her writing, but in her life.
          </p>
          <p className={`mb-3 ${bodyClass} ${layoutBodyClass}`}>
            “Every story begins with a single word,” she whispered to herself, pen hovering over a fresh page.
            “And every word carries the weight of possibility.”
          </p>
        </div>
      </div>

      {/* Right: selections summary */}
      <div className="bg-white rounded-2xl p-6 shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Your Design</h3>
        <ul className="space-y-3">
          <li className="flex justify-between text-sm">
            <span className="text-slate-600">Typography</span>
            <span className="font-medium capitalize">{ty}</span>
          </li>
          <li className="flex justify-between text-sm">
            <span className="text-slate-600">Layout</span>
            <span className="font-medium capitalize">{layout}</span>
          </li>
          <li className="flex justify-between text-sm">
            <span className="text-slate-600">Trim</span>
            <span className="font-medium">{trim}"</span>
          </li>
        </ul>

        <div className="mt-6 text-xs text-slate-500">
          Tip: you can go back to <span className="font-medium">Design</span> to tweak any option.
        </div>
      </div>
    </div>
  );
}

