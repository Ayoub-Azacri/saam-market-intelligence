import Link from 'next/link';
import { Icon, type IconName } from '@/components/Icon';
import { previewText, questions, type Draft, type Suggestion } from '@/lib/welcome-profile';

const phases = [
  { label: 'Activité', start: 0 },
  { label: 'Lecteurs', start: 4 },
  { label: 'Voix', start: 6 },
  { label: 'Bilan', start: 11 },
];

export function WelcomeStepper({ step, total = questions.length, index = step }: { step: number; total?: number; index?: number }) {
  const phase = phases.filter(({ start }) => start <= step).length - 1;
  return (
    <ol className="wizard-steps" aria-label={`Progression : étape ${index + 1} sur ${total}`}>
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
  return (
    <Link href="/" className="wizard-brand" aria-label="Newsjacking — Accueil">
      <img src="/brand/horizontal-nuit.png" alt="Newsjacking" className="brand-logo" width={140} height={28} />
    </Link>
  );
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

export function WelcomePreview({ draft, step, suggestions, generatedPost = '', generating = false }: { draft: Draft; step: number; suggestions: Suggestion[]; generatedPost?: string; generating?: boolean }) {
  const company = draft.company.trim() || 'Studio Sillage';
  const activeSuggestions = step === 5 ? suggestions.filter((item) => draft.competitors.includes(item.label)) : [];
  return (
    <aside className="wizard-preview" aria-labelledby="wizard-preview-title">
      <div className="wizard-preview-inner">
        <div className={`wizard-preview-kicker${generating ? ' is-generating' : ''}`}><span aria-hidden="true" /> {generating ? 'Rédaction en cours' : generatedPost ? 'Exemple généré par l’agent' : 'Aperçu en direct'}</div>
        <article className="wizard-preview-card">
          {generating && <div className="ai-progress-bar" aria-hidden="true" />}
          <header className="wizard-preview-header">
            <span className="wizard-preview-icon"><Icon name="eye" size={20} /></span>
            <div><h2 id="wizard-preview-title">{generatedPost ? 'Votre premier aperçu LinkedIn' : 'Aperçu de la publication'}</h2><p>{generating ? 'L’agent adapte le ton à vos réponses…' : generatedPost ? 'Généré à partir de vos réponses de démo.' : 'Vos réponses prennent forme ici.'}</p></div>
          </header>
          <div className="wizard-post" aria-live="polite" aria-atomic="true">
            <p className="wizard-preview-topic">{generatedPost ? 'Post personnalisé · Démo' : previewLabels[step]}</p>
            <header className="wizard-post-author">
              <span className="wizard-avatar" aria-hidden="true">{Array.from(company).slice(0, 2).join('').toLocaleUpperCase('fr')}</span>
              <div><strong>{company}</strong><span>{generating ? 'Rédaction en cours…' : generatedPost ? 'Exemple généré en direct' : 'Exemple de publication'}</span></div>
            </header>
            {generating ? (
              <div className="ai-loader" role="status" aria-label={`Rédaction d’un exemple concret pour ${company}`}>
                <div className="ai-thinking-pill">
                  <span className="ai-dots" aria-hidden="true"><i /><i /><i /></span>
                  <span>L’agent rédige pour {company}</span>
                </div>
                <div className="ai-skel-lines" aria-hidden="true">
                  <span style={{ width: '92%' }} />
                  <span style={{ width: '100%' }} />
                  <span style={{ width: '78%' }} />
                  <span style={{ width: '64%', marginTop: 8 }} />
                </div>
              </div>
            ) : generatedPost ? (
              <p className="wizard-post-copy" style={{ whiteSpace: 'pre-line' }}>{generatedPost}</p>
            ) : (
              <p className="wizard-post-copy">{previewText(draft, step)}</p>
            )}
            {activeSuggestions.map((item) => <p className="wizard-post-note" key={item.label}>{item.detail}</p>)}
            {step === 10 && draft.instructions.trim() && !generatedPost && <p className="wizard-post-note">Consigne à appliquer : {draft.instructions.trim()}</p>}
          </div>
          <footer className="wizard-preview-footer"><Icon name="shield" size={17} /> Exemple privé · rien n’est publié</footer>
        </article>
      </div>
    </aside>
  );
}
