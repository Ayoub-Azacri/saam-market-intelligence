'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { blank, fileLimit, fileSchema, goals, limits, numberOfFiles, profileSchema, questions, tones, type Draft, type WelcomeProfile } from '@/lib/welcome-profile';

import { Icon, type IconName } from '@/components/Icon';
import { VoiceInputButton } from '@/components/VoiceInputButton';
import { WelcomeBrand, WelcomeChoices, WelcomePreview, WelcomeStepper } from '@/components/WelcomePreview';

/** 9 étapes actives (étapes 04 équipe, 06 alternatives et 08 convictions retirées selon décision CMO5). */
const ACTIVE_STEPS = [0, 1, 2, 4, 6, 8, 9, 10, 11] as const;

const REVIEW_ICONS: Record<number, IconName> = {
  0: 'building',
  1: 'pen',
  2: 'upload',
  4: 'users',
  6: 'bolt',
  8: 'target',
  9: 'shield',
  10: 'chat',
};

const DEMO_PREFILL: Draft = {
  ...blank,
  company: 'SAAM Market Intelligence',
  context: 'Nous aidons les fondateurs de startups B2B à transformer l’actualité de leur marché en posts et carrousels LinkedIn sourcés en quelques minutes.',
  audience: 'Fondateurs B2B, CEO de PME tech et équipes marketing en France.',
  tone: tones[2],
  goal: goals[2],
  limits: [limits[0], limits[2]],
  instructions: 'Phrases courtes, ton concret de fondateur et aucune promesse non prouvée.',
};

export function WelcomeWizard({
  initial,
  demo = false,
  linkedinConnected = false,
  linkedinName = '',
  linkedinStatus = '',
  highlightLinkedin = false,
}: {
  initial?: WelcomeProfile;
  demo?: boolean;
  linkedinConnected?: boolean;
  linkedinName?: string;
  linkedinStatus?: string;
  highlightLinkedin?: boolean;
}) {
  const [draft, setDraft] = useState<Draft>(initial ?? (demo ? DEMO_PREFILL : blank));
  const [stepIdx, setStepIdx] = useState(0);
  const [editing, setEditing] = useState(false);
  const [done, setDone] = useState(Boolean(initial && linkedinStatus === 'ok'));
  const [busy, setBusy] = useState(false);
  const [liBusy, setLiBusy] = useState(false);
  const [liError, setLiError] = useState(
    linkedinStatus && linkedinStatus !== 'ok'
      ? 'La connexion LinkedIn n’a pas abouti. Vous pouvez réessayer ici ou plus tard depuis votre profil.'
      : '',
  );
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [customTone, setCustomTone] = useState('');
  const [customGoal, setCustomGoal] = useState('');
  const [customLimit, setCustomLimit] = useState('');
  const [demoPost, setDemoPost] = useState('');
  const [demoGenerating, setDemoGenerating] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  const step = ACTIVE_STEPS[stepIdx];
  const lastIdx = ACTIVE_STEPS.length - 1;
  const [section, question, help] = questions[step];

  useEffect(() => { if (first.current) first.current = false; else heading.current?.focus(); }, [stepIdx, done]);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setError('');
  }
  function toggleLimit(value: string) {
    const list = draft.limits;
    if (list.includes(value)) set('limits', list.filter((v) => v !== value));
    else if (list.length < 6) set('limits', [...list, value]);
    else setError('Gardez au maximum six limites.');
  }
  function addCustomLimit() {
    const value = customLimit.trim();
    if (!value) return;
    if (draft.limits.some((v) => v.toLocaleLowerCase('fr') === value.toLocaleLowerCase('fr'))) { setCustomLimit(''); return; }
    if (draft.limits.length >= 6) { setError('Gardez au maximum six limites.'); return; }
    set('limits', [...draft.limits, value]);
    setCustomLimit('');
  }
  function go(targetIdx: number) { setError(''); setStepIdx(targetIdx); }
  function advance() {
    go(editing ? lastIdx : stepIdx + 1);
    setEditing(false);
  }
  function back() {
    go(editing ? lastIdx : stepIdx - 1);
    setEditing(false);
  }
  async function addFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    if (!chosen.length) return;
    if (chosen.length + draft.files.length > numberOfFiles || chosen.some((file) => file.size > fileLimit || !/\.md$/i.test(file.name))) {
      setError('Choisissez jusqu’à trois fichiers .md de 32 Ko chacun.'); return;
    }
    setReading(true);
    try {
      const files = await Promise.all(chosen.map(async (file) => fileSchema.parse({ name: file.name, text: new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()) })));
      set('files', [...draft.files, ...files]);
    } catch { setError('Ce fichier est vide ou illisible. Essayez avec un fichier .md en texte simple.'); }
    finally { setReading(false); }
  }
  async function generateDemoPreview(validated: WelcomeProfile) {
    setDemoGenerating(true);
    setDemoPost('');
    try {
      const res = await fetch('/api/bienvenue/demo-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company: validated.company,
          context: validated.context,
          audience: validated.audience,
          tone: validated.tone,
          goal: validated.goal,
          limits: validated.limits,
          instructions: validated.instructions,
        }),
      });
      const json = await res.json();
      if (res.ok && json.post) setDemoPost(json.post);
    } catch { /* fallback to standard preview */ }
    finally { setDemoGenerating(false); }
  }
  async function connectLinkedinNow() {
    setLiBusy(true);
    setLiError('');
    try {
      const res = await fetch('/api/linkedin/connect?next=/bienvenue');
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.url) throw new Error(json.error || 'Connexion LinkedIn indisponible pour le moment.');
      window.location.href = json.url;
    } catch (cause) {
      setLiError(cause instanceof Error ? cause.message : 'Connexion LinkedIn indisponible.');
      setLiBusy(false);
    }
  }

  async function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 0 && draft.company.trim().length < 2) { setError('Champ obligatoire : saisissez un nom d’au moins deux caractères.'); return; }
    if (step === 1 && draft.context.trim().length < 10) { setError('Champ obligatoire : ajoutez une courte phrase pour décrire votre activité.'); return; }
    if (step === 6 && draft.tone.trim().length < 2) { setError('Champ obligatoire : choisissez un ton ou saisissez le vôtre.'); return; }
    if (stepIdx < lastIdx) { advance(); return; }
    const validated = profileSchema.safeParse({ ...draft, size: draft.size || '' });
    if (!validated.success) { setError('Vérifiez les champs obligatoires dans le récapitulatif avant de continuer.'); return; }
    if (demo) {
      setDone(true);
      void generateDemoPreview(validated.data);
      return;
    }
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/bienvenue/profil', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(validated.data) });
      if (response.status === 401) throw new Error('Votre session a expiré. Reconnectez-vous dans un autre onglet, puis réessayez ici.');
      if (!response.ok) throw new Error('Votre profil n’a pas pu être enregistré. Réessayez dans un instant.');
      setDone(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Réessayez dans un instant.'); }
    finally { setBusy(false); }
  }

  const required = [0, 1, 6].includes(step);
  const optional = !required && step !== 11;
  const fieldId = 'welcome-value';
  const reviewValues: Record<number, string> = {
    0: draft.company,
    1: draft.context,
    2: draft.files.map((f) => f.name).join(', '),
    4: draft.audience,
    6: draft.tone,
    8: draft.goal,
    9: draft.limits.join(', '),
    10: draft.instructions,
  };
  const limitOptions = [...new Set([...limits, ...draft.limits])];

  return (
    <div className="welcome-wizard">
      <div className="wizard-frame">
        <div className="wizard-main">
          <header className="wizard-top">
            <WelcomeBrand />
            {!demo && (
              <form action="/auth/deconnexion" method="post"><button className="link-btn">Se déconnecter</button></form>
            )}
          </header>
          {!done && <WelcomeStepper step={step} total={ACTIVE_STEPS.length} index={stepIdx} />}
          {!done && !demo && (
            <div className={`wizard-li-banner${highlightLinkedin ? ' highlight' : ''}${linkedinConnected ? ' connected' : ''}`} role="region" aria-label="Connexion LinkedIn">
              <div className="wizard-li-banner-text">
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
                  <rect width="24" height="24" rx="4" fill="#0A66C2" />
                  <path fill="#ffffff" d="M7.5 18.5H5V10h2.5v8.5zM6.25 8.95A1.45 1.45 0 1 1 6.25 6.05a1.45 1.45 0 0 1 0 2.9zM19 18.5h-2.5v-4.25c0-1.01-.02-2.31-1.41-2.31-1.41 0-1.63 1.1-1.63 2.24v4.32H11V10h2.4v1.16h.03c.33-.63 1.15-1.3 2.37-1.3 2.54 0 3.2 1.67 3.2 3.84v4.8z" />
                </svg>
                {linkedinConnected ? (
                  <span><strong>LinkedIn connecté{linkedinName ? ` (${linkedinName})` : ''}</strong> — prêt pour publier en un clic après validation.</span>
                ) : (
                  <span><strong>Connectez LinkedIn dès maintenant</strong> pour publier vos brouillons validés sans blocage.</span>
                )}
              </div>
              {!linkedinConnected && (
                <button type="button" className="btn small" disabled={liBusy} onClick={connectLinkedinNow}>
                  {liBusy ? 'Redirection…' : 'Connecter LinkedIn'}
                </button>
              )}
            </div>
          )}
          {liError && <p className="field-error" role="alert" style={{ marginBottom: 12 }}>{liError}</p>}
          <section className="wizard-question" aria-labelledby="welcome-heading">
            {done ? <>
              <p className="wizard-eyebrow"><Icon name="check" size={18} /> Parcours terminé</p>
              <h1 ref={heading} id="welcome-heading" tabIndex={-1}>{demo ? 'Voici un premier aperçu.' : 'Votre profil est prêt.'}</h1>
              <p className="wizard-help">
                {demo
                  ? demoGenerating
                    ? 'L’agent rédige un exemple de post LinkedIn à partir de vos réponses…'
                    : 'Voici ce que l’agent produit à partir de vos réponses. Créez votre compte pour lancer la veille sur l’actualité réelle de votre marché et publier.'
                  : 'Votre profil éditorial est enregistré. Vous pouvez lancer une veille et préparer votre premier contenu.'}
              </p>
              {!demo && (
                <div className={`wizard-li-card${linkedinConnected ? ' connected' : ''}`}>
                  <div className="wizard-li-card-head">
                    <span className="wizard-li-title">
                      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
                        <rect width="24" height="24" rx="4" fill="#0A66C2" />
                        <path fill="#ffffff" d="M7.5 18.5H5V10h2.5v8.5zM6.25 8.95A1.45 1.45 0 1 1 6.25 6.05a1.45 1.45 0 0 1 0 2.9zM19 18.5h-2.5v-4.25c0-1.01-.02-2.31-1.41-2.31-1.41 0-1.63 1.1-1.63 2.24v4.32H11V10h2.4v1.16h.03c.33-.63 1.15-1.3 2.37-1.3 2.54 0 3.2 1.67 3.2 3.84v4.8z" />
                      </svg>
                      <strong>Publication LinkedIn</strong>
                    </span>
                    <span className={`badge${linkedinConnected ? ' ok' : ''}`}>
                      {linkedinConnected ? 'Connecté' : 'Recommandé'}
                    </span>
                  </div>
                  <p className="small muted" style={{ marginTop: 8 }}>
                    {linkedinConnected
                      ? `Votre compte LinkedIn${linkedinName ? ` (${linkedinName})` : ''} est relié. Vos contenus validés pourront être publiés en un clic.`
                      : 'Reliez votre compte LinkedIn dès maintenant pour éviter tout blocage au moment de publier. Rien n’est publié sans votre validation.'}
                  </p>
                  {!linkedinConnected && (
                    <div className="actions" style={{ marginTop: 12 }}>
                      <button type="button" className="btn small" disabled={liBusy} onClick={connectLinkedinNow}>
                        {liBusy ? 'Redirection vers LinkedIn…' : 'Connecter mon compte LinkedIn'}
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="wizard-nav">
                <button type="button" className="btn ghost" onClick={() => { setDone(false); go(lastIdx); }}>Revoir mes réponses</button>
                {!demo && <Link className="btn ghost" href="/carnet">Retour à mon profil</Link>}
                <Link className="btn" href={demo ? '/inscription' : '/generer'}>{demo ? 'Créer mon compte' : 'Préparer un brouillon'}<Icon name="arrow" /></Link>
              </div>
            </> : <form onSubmit={next} noValidate>
              <p className="wizard-eyebrow">Étape {String(stepIdx + 1).padStart(2, '0')} / {String(ACTIVE_STEPS.length).padStart(2, '0')}<span aria-hidden="true">·</span>{section}</p>
              <h1 ref={heading} id="welcome-heading" tabIndex={-1}>{question}</h1>
              <p className="wizard-help" id="welcome-help">{help}</p>
              <fieldset key={step} className="wizard-field" disabled={busy || reading} aria-describedby="welcome-help"><legend className="sr-only">{question}</legend>
                {step === 0 && <><label htmlFor={fieldId}>Nom de l’entreprise <span className="required-star" aria-hidden="true">*</span></label><input id={fieldId} value={draft.company} maxLength={100} autoComplete="organization" required aria-invalid={Boolean(error)} placeholder="Ex. Studio Sillage" onChange={(e) => set('company', e.target.value)} /></>}
                {step === 1 && <><label htmlFor={fieldId}>Quelques mots sur votre activité <span className="required-star" aria-hidden="true">*</span></label><div className="textarea-wrap"><textarea id={fieldId} value={draft.context} maxLength={1800} required aria-invalid={Boolean(error)} placeholder="Ex. Nous aidons les petits commerces à vendre en ligne sans y passer leurs soirées." onChange={(e) => set('context', e.target.value)} /><VoiceInputButton onTranscript={(t) => set('context', [draft.context.trim(), t].filter(Boolean).join(' ').slice(0, 1800))} /></div></>}
                {step === 2 && <>
                  <input className="sr-only wizard-file-input" id={fieldId} type="file" accept=".md" multiple disabled={draft.files.length >= numberOfFiles} onChange={addFiles} />
                  <label className="wizard-file-picker" htmlFor={fieldId}><span className="wizard-choice-icon"><Icon name="upload" size={22} /></span><span>Importer des fichiers .md (facultatif)</span><span className="wizard-upload-help">3 fichiers maximum · 32 Ko chacun</span></label>
                  {draft.files.length > 0 && <ul className="welcome-files">{draft.files.map((file, i) => <li key={`${file.name}-${i}`}><span>{file.name}</span><button type="button" className="link-btn" aria-label={`Retirer ${file.name}`} onClick={() => set('files', draft.files.filter((_, index) => index !== i))}>Retirer</button></li>)}</ul>}
                </>}
                {step === 4 && <><label htmlFor={fieldId}>Vos lecteurs <span className="hint">(facultatif)</span></label><div className="textarea-wrap"><textarea id={fieldId} value={draft.audience} maxLength={320} placeholder="Ex. Des gérants de cafés qui ouvrent leur première boutique." onChange={(e) => set('audience', e.target.value)} /><VoiceInputButton onTranscript={(t) => set('audience', [draft.audience.trim(), t].filter(Boolean).join(' ').slice(0, 320))} /></div></>}
                {step === 6 && <div className="wizard-alternatives">
                  <WelcomeChoices options={tones} selected={draft.tone ? [draft.tone] : []} pick={(v) => { set('tone', v); setCustomTone(''); }} icons={['document', 'heart', 'bolt']} list />
                  <div>
                    <label htmlFor="custom-tone">Autre ton <span className="hint">(personnalisé)</span></label>
                    <input id="custom-tone" value={customTone || (!tones.includes(draft.tone as any) ? draft.tone : '')} maxLength={70} aria-invalid={Boolean(error) && !draft.tone} placeholder="Ex. Pédagogique et concret" onChange={(e) => { setCustomTone(e.target.value); set('tone', e.target.value); }} />
                  </div>
                </div>}
                {step === 8 && <div className="wizard-alternatives">
                  <WelcomeChoices options={goals} selected={draft.goal ? [draft.goal] : []} pick={(v) => { set('goal', draft.goal === v ? '' : v); setCustomGoal(''); }} icons={['eye', 'pen', 'target', 'chat']} />
                  <div>
                    <label htmlFor="custom-goal">Autre objectif <span className="hint">(facultatif)</span></label>
                    <input id="custom-goal" value={customGoal || (!goals.includes(draft.goal as any) ? draft.goal : '')} maxLength={100} placeholder="Ex. Recruter des profils tech ou lancer un produit" onChange={(e) => { setCustomGoal(e.target.value); set('goal', e.target.value); }} />
                  </div>
                </div>}
                {step === 9 && <div className="wizard-alternatives">
                  <WelcomeChoices options={limitOptions} selected={draft.limits} pick={toggleLimit} icons={['shield', 'chat', 'document', 'user']} />
                  <div>
                    <label htmlFor="custom-limit">Ajouter une autre limite <span className="hint">(facultatif)</span></label>
                    <div className="wizard-add">
                      <input id="custom-limit" value={customLimit} maxLength={70} placeholder="Ex. Ne jamais citer nos concurrents" onChange={(e) => setCustomLimit(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); addCustomLimit(); } }} />
                      <button type="button" className="btn ghost small" onClick={addCustomLimit}>Ajouter</button>
                    </div>
                  </div>
                </div>}
                {step === 10 && <><label htmlFor={fieldId}>Vos consignes <span className="hint">(facultatif)</span></label><div className="textarea-wrap"><textarea id={fieldId} value={draft.instructions} maxLength={800} placeholder="Ex. Tutoyer mes lecteurs. Éviter les points d’exclamation." onChange={(e) => set('instructions', e.target.value)} /><VoiceInputButton onTranscript={(t) => set('instructions', [draft.instructions.trim(), t].filter(Boolean).join(' ').slice(0, 800))} /></div></>}
                {step === 11 && <dl className="welcome-review">{ACTIVE_STEPS.slice(0, -1).map((qIndex, idx) => (
                  <div key={questions[qIndex][0]} className="welcome-review-row">
                    <div className="welcome-review-body">
                      <dt className="welcome-review-title">
                        <span className="welcome-review-icon" aria-hidden="true"><Icon name={REVIEW_ICONS[qIndex] ?? 'document'} size={16} /></span>
                        <span>{questions[qIndex][0]}</span>
                      </dt>
                      <dd>{reviewValues[qIndex] || 'Non renseigné'}</dd>
                    </div>
                    <button type="button" className="link-btn welcome-review-edit" aria-label={`Modifier : ${questions[qIndex][0]}`} onClick={() => { setEditing(true); go(idx); }}>Modifier</button>
                  </div>
                ))}</dl>}
              </fieldset>
              {reading && <p className="help" role="status">Lecture des fichiers…</p>}
              {busy && <p className="help" role="status">Enregistrement…</p>}
              {error && <p className="field-error" role="alert">{error}</p>}
              {!demo && (
                <div className={`wizard-li-card${linkedinConnected ? ' connected' : ''}`}>
                  <div className="wizard-li-card-head">
                    <span className="wizard-li-title">
                      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
                        <rect width="24" height="24" rx="4" fill="#0A66C2" />
                        <path fill="#ffffff" d="M7.5 18.5H5V10h2.5v8.5zM6.25 8.95A1.45 1.45 0 1 1 6.25 6.05a1.45 1.45 0 0 1 0 2.9zM19 18.5h-2.5v-4.25c0-1.01-.02-2.31-1.41-2.31-1.41 0-1.63 1.1-1.63 2.24v4.32H11V10h2.4v1.16h.03c.33-.63 1.15-1.3 2.37-1.3 2.54 0 3.2 1.67 3.2 3.84v4.8z" />
                      </svg>
                      <strong>Publication LinkedIn</strong>
                    </span>
                    <span className={`badge${linkedinConnected ? ' ok' : ''}`}>
                      {linkedinConnected ? 'Connecté' : 'Recommandé'}
                    </span>
                  </div>
                  <p className="small muted" style={{ marginTop: 8 }}>
                    {linkedinConnected
                      ? `Votre compte LinkedIn${linkedinName ? ` (${linkedinName})` : ''} est relié. Vos contenus validés pourront être publiés en un clic.`
                      : 'Reliez votre compte LinkedIn dès maintenant pour éviter tout blocage au moment de publier. Rien n’est publié sans votre validation.'}
                  </p>
                  {!linkedinConnected && (
                    <div className="actions" style={{ marginTop: 12 }}>
                      <button type="button" className="btn small" disabled={liBusy} onClick={connectLinkedinNow}>
                        {liBusy ? 'Redirection vers LinkedIn…' : 'Connecter mon compte LinkedIn'}
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="wizard-nav">
                {stepIdx > 0 || editing ? <button type="button" className="btn ghost" disabled={busy || reading} onClick={back}><Icon name="arrowLeft" size={17} /> Retour</button> : <Link className="wizard-exit" href={demo ? '/inscription' : '/'}>Quitter</Link>}
                <div>
                  {optional && !reviewValues[step] && !editing && <button type="button" className="link-btn wizard-skip" disabled={busy || reading} onClick={advance}>Passer</button>}
                  <button type="submit" className="btn" disabled={busy || reading}>{stepIdx === lastIdx ? demo ? 'Générer mon aperçu démo' : 'Enregistrer mon profil' : editing ? 'Revenir au récapitulatif' : 'Continuer'}<Icon name="arrow" /></button>
                </div>
              </div>
            </form>}
          </section>
          <footer className="wizard-footer">
            <a className="wizard-preview-jump" href="#wizard-preview-title"><Icon name="eye" size={18} /> Voir l’aperçu</a>
            <Link href="/confidentialite">Confidentialité</Link>
            {demo && <span>Aucune réponse enregistrée en démo</span>}
          </footer>
        </div>
        <WelcomePreview draft={draft} step={step} suggestions={[]} generatedPost={demoPost} generating={demoGenerating} />
      </div>
    </div>
  );
}
