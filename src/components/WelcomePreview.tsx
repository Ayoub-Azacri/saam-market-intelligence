import Link from 'next/link';
import { Icon, type IconName } from '@/components/Icon';
import { previewText, questions, type Draft, type Suggestion } from '@/lib/welcome-profile';

const phases = [
  { label: 'Activité', start: 0 },
  { label: 'Lecteurs', start: 4 },
  { label: 'Voix', start: 6 },
  { label: 'Bilan', start: 11 },
];

export function WelcomeStepper({ step }: { step: number }) {
  const phase = phases.filter(({ start }) => start <= step).length - 1;
  return (
    <ol className="wizard-steps" aria-label={`Progression : étape ${step + 1} sur ${questions.length}`}>
      {phases.map(({ label }, i) => (
        <li key={label} aria-current={i === phase ? 'step' : undefined} data-completed={i < phase}>
          <span className="wizard-step-dot" aria-hidden="true">{i < phase ? <Icon name="check" size={12} /> : i + 1}</span>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}

export function WelcomeBrand() {
  return <Link href="/" className="wizard-brand"><span><Icon name="pen" size={18} /></span>Founder Post Agent</Link>;
}

export function WelcomeChoices<T extends string>({ options, selected, pick, icons = [], list = false }: {
  options: readonly T[];
  selected: readonly T[];
  pick: (option: T) => void;
  icons?: readonly IconName[];
  list?: boolean;
}) {
  return (
    <div className={`wizard-choices${list ? ' wizard-choices-list' : ''}`}>
      {options.map((option, i) => (
        <button key={option} type="button" aria-pressed={selected.includes(option)} className="wizard-choice" onClick={() => pick(option)}>
          <span className="wizard-choice-icon"><Icon name={icons[i] ?? 'document'} size={22} /></span>
          <span>{option}</span>
          <span className="wizard-choice-check" aria-hidden="true"><Icon name="check" size={13} /></span>
        </button>
      ))}
    </div>
  );
}

const previewLabels = [
  'Signature de la publication', 'Présentation de votre activité', 'Une idée tirée de vos documents',
  'Le point de vue de votre équipe', 'Une accroche pour vos lecteurs', 'Comparer les alternatives',
  'Votre façon de vous exprimer', 'Vos convictions en mots', 'Une publication qui sert votre objectif',
  'Un exemple qui respecte vos limites', 'Vos consignes de rédaction', 'Un aperçu de votre voix',
];

export function WelcomePreview({ draft, step, suggestions }: { draft: Draft; step: number; suggestions: Suggestion[] }) {
  const company = draft.company.trim() || 'Studio Sillage';
  const activeSuggestions = step === 5 ? suggestions.filter((item) => draft.competitors.includes(item.label)) : [];
  return (
    <aside className="wizard-preview" aria-labelledby="wizard-preview-title">
      <div className="wizard-preview-inner">
        <div className="wizard-preview-kicker"><span aria-hidden="true" /> Aperçu en direct</div>
        <article className="wizard-preview-card">
          <header className="wizard-preview-header">
            <span className="wizard-preview-icon"><Icon name="eye" size={20} /></span>
            <div><h2 id="wizard-preview-title">Aperçu de la publication</h2><p>Vos réponses prennent forme ici.</p></div>
          </header>
          <div className="wizard-post" aria-live="polite" aria-atomic="true">
            <p className="wizard-preview-topic">{previewLabels[step]}</p>
            <header className="wizard-post-author">
              <span className="wizard-avatar" aria-hidden="true">{Array.from(company).slice(0, 2).join('').toLocaleUpperCase('fr')}</span>
              <div><strong>{company}</strong><span>Exemple de publication</span></div>
            </header>
            <p className="wizard-post-copy">{previewText(draft, step)}</p>
            {activeSuggestions.map((item) => <p className="wizard-post-note" key={item.label}>{item.detail}</p>)}
            {step === 10 && draft.instructions.trim() && <p className="wizard-post-note">Consigne à appliquer : {draft.instructions.trim()}</p>}
          </div>
          <footer className="wizard-preview-footer"><Icon name="shield" size={17} /> Exemple privé · rien n’est publié</footer>
        </article>
      </div>
    </aside>
  );
}
