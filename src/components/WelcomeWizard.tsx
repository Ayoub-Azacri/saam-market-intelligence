'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { blank, exampleOptions, fileLimit, fileSchema, goals, limits, numberOfFiles, previewText, profileSchema, questions, sizes, tones, values, type Draft, type Suggestion, type WelcomeProfile } from '@/lib/welcome-profile';

import { Icon } from '@/components/Icon';
import { WelcomeBrand, WelcomeChoices, WelcomePreview, WelcomeStepper } from '@/components/WelcomePreview';

export function WelcomeWizard({ initial, demo = false }: { initial?: WelcomeProfile; demo?: boolean }) {
  const [draft, setDraft] = useState<Draft>(initial ?? blank);
  const [step, setStep] = useState(0);
  const [editing, setEditing] = useState(false);
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(Boolean(initial));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [custom, setCustom] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const [section, question, help] = questions[step];
  const last = questions.length - 1;
  useEffect(() => { if (first.current) first.current = false; else heading.current?.focus(); }, [step, done]);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setError('');
    if (['company', 'context', 'size', 'audience', 'files'].includes(key)) setSuggestions([]);
  }
  function toggle<K extends 'competitors' | 'values' | 'limits', V extends Draft[K][number]>(key: K, value: V) {
    const list = draft[key] as string[];
    if (list.includes(value)) set(key, list.filter((v) => v !== value) as Draft[K]);
    else if (list.length < 4) set(key, [...list, value] as Draft[K]);
    else setError('Gardez au maximum quatre choix.');
  }
  function go(target: number) { setError(''); setStep(target); }
  function advance() {
    go(editing ? last : step + 1);
    setEditing(false);
  }
  function back() {
    go(editing ? last : step - 1);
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
  function addCompetitor() {
    const value = custom.trim();
    if (!value) return;
    if (draft.competitors.some((v) => v.toLocaleLowerCase('fr') === value.toLocaleLowerCase('fr'))) { setCustom(''); return; }
    if (draft.competitors.length >= 4) { setError('Gardez au maximum quatre choix.'); return; }
    toggle('competitors', value); setCustom('');
  }
  async function suggest() {
    setBusy(true); setError('');
    try {
      if (demo) { setSuggestions(exampleOptions); return; }
      const { company, context, size, audience, files } = draft;
      const response = await fetch('/api/bienvenue/suggestions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company, context, size, audience, files }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message);
      setSuggestions(result.options);
    } catch (cause) { setError(cause instanceof Error && cause.message && !cause.message.startsWith('Unexpected') ? cause.message : 'Les suggestions sont indisponibles. Ajoutez vos pistes ou continuez.'); }
    finally { setBusy(false); }
  }
  async function removeProfile() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/bienvenue/profil', { method: 'DELETE' });
      if (!response.ok) throw new Error();
      setDraft(blank); setSaved(false); setDone(false); setEditing(false); setConfirmDelete(false); setSuggestions([]); setCustom(''); go(0);
    } catch { setError('Votre profil n’a pas pu être supprimé. Réessayez dans un instant.'); }
    finally { setBusy(false); }
  }
  async function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 0 && draft.company.trim().length < 2) { setError('Saisissez un nom d’au moins deux caractères.'); return; }
    if (step === 1 && draft.context.trim().length < 10) { setError('Ajoutez une courte phrase pour décrire votre activité.'); return; }
    if ((step === 3 && !draft.size) || (step === 6 && !draft.tone)) { setError('Choisissez une option pour continuer.'); return; }
    if (step < last) { advance(); return; }
    const validated = profileSchema.safeParse(draft);
    if (!validated.success) { setError('Vérifiez le récapitulatif avant de continuer.'); return; }
    if (demo) { setDone(true); return; }
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/bienvenue/profil', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(validated.data) });
      if (response.status === 401) throw new Error('Votre session a expiré. Reconnectez-vous dans un autre onglet, puis réessayez ici.');
      if (!response.ok) throw new Error('Votre profil n’a pas pu être enregistré. Réessayez dans un instant.');
      setSaved(true); setDone(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Réessayez dans un instant.'); }
    finally { setBusy(false); }
  }

  const optional = [2, 4, 5, 7, 8, 9, 10].includes(step);
  const fieldId = 'welcome-value';
  const selections = [...new Map([...suggestions.map((s) => s.label), ...draft.competitors].map((label) => [label, label])).values()];
  const review = [draft.company, draft.context, draft.files.map((f) => f.name).join(', '), draft.size, draft.audience, draft.competitors.join(', '), draft.tone, draft.values.join(', '), draft.goal, draft.limits.join(', '), draft.instructions];

  return (
    <div className="welcome-wizard">
      <div className="wizard-frame">
        <div className="wizard-main">
          <header className="wizard-top">
            <WelcomeBrand />
            {demo ? <span className="wizard-tag" title="Rien n’est enregistré">Mode démo</span> : <form action="/auth/deconnexion" method="post"><button className="link-btn">Se déconnecter</button></form>}
          </header>
          {!done && <WelcomeStepper step={step} />}
          <section className="wizard-question" aria-labelledby="welcome-heading">
            {done ? <>
              <p className="wizard-eyebrow"><Icon name="check" size={18} /> Parcours terminé</p>
              <h1 ref={heading} id="welcome-heading" tabIndex={-1}>{demo ? 'Vous avez fait le tour.' : 'Votre profil est prêt.'}</h1>
              <p className="wizard-help">{demo ? 'Vous avez essayé le parcours sans créer de compte ni enregistrer vos réponses.' : 'Vous pouvez modifier vos réponses ou reprendre le nom et la description de votre entreprise dans le carnet de rédaction.'}</p>
              <div className="wizard-nav">
                <button type="button" className="btn ghost" onClick={() => { setDone(false); go(last); }}>Revoir mes réponses</button>
                <Link className="btn" href={demo ? '/inscription' : '/?profil=1#entreprise'}>{demo ? 'Créer mon compte' : 'Préparer un brouillon'}<Icon name="arrow" /></Link>
              </div>
            </> : <form onSubmit={next} noValidate>
              <p className="wizard-eyebrow">Étape {String(step + 1).padStart(2, '0')} / {questions.length}<span aria-hidden="true">·</span>{section}</p>
              <h1 ref={heading} id="welcome-heading" tabIndex={-1}>{question}</h1>
              <p className="wizard-help" id="welcome-help">{help}</p>
              <fieldset key={step} className="wizard-field" disabled={busy || reading} aria-describedby="welcome-help"><legend className="sr-only">{question}</legend>
                {step === 0 && <><label htmlFor={fieldId}>Nom de l’entreprise</label><input id={fieldId} value={draft.company} maxLength={100} autoComplete="organization" required aria-invalid={Boolean(error)} placeholder="Ex. Studio Sillage" onChange={(e) => set('company', e.target.value)} /></>}
                {step === 1 && <><label htmlFor={fieldId}>Quelques mots sur votre activité</label><textarea id={fieldId} value={draft.context} maxLength={1800} required aria-invalid={Boolean(error)} placeholder="Ex. Nous aidons les petits commerces à vendre en ligne sans y passer leurs soirées." onChange={(e) => set('context', e.target.value)} /></>}
                {step === 2 && <>
                  <input className="sr-only wizard-file-input" id={fieldId} type="file" accept=".md" multiple disabled={draft.files.length >= numberOfFiles} onChange={addFiles} />
                  <label className="wizard-file-picker" htmlFor={fieldId}><span className="wizard-choice-icon"><Icon name="upload" size={22} /></span><span>Importer des fichiers .md</span><span className="wizard-upload-help">3 fichiers maximum · 32 Ko chacun</span></label>
                  {draft.files.length > 0 && <ul className="welcome-files">{draft.files.map((file, i) => <li key={`${file.name}-${i}`}><span>{file.name}</span><button type="button" className="link-btn" aria-label={`Retirer ${file.name}`} onClick={() => set('files', draft.files.filter((_, index) => index !== i))}>Retirer</button></li>)}</ul>}
                </>}
                {step === 3 && <WelcomeChoices options={sizes} selected={draft.size ? [draft.size] : []} pick={(v) => set('size', v)} icons={['user', 'users', 'building', 'layers']} />}
                {step === 4 && <><label htmlFor={fieldId}>Vos lecteurs</label><textarea id={fieldId} value={draft.audience} maxLength={320} placeholder="Ex. Des gérants de cafés qui ouvrent leur première boutique." onChange={(e) => set('audience', e.target.value)} /></>}
                {step === 5 && <div className="wizard-alternatives">
                  <div><button className="btn ghost small" type="button" onClick={suggest}>{busy ? 'Recherche en cours…' : demo ? 'Voir des exemples' : 'Me proposer des pistes'}</button><p className="help">{demo ? 'Ces exemples ne sont pas générés.' : 'Votre description et jusqu’à 1 200 caractères de chaque document seront envoyés à l’outil d’IA si vous cliquez.'}</p></div>
                  {selections.length > 0 && <WelcomeChoices options={selections} selected={draft.competitors} pick={(v) => toggle('competitors', v)} list />}
                  <div><label htmlFor={fieldId}>Une autre piste</label><div className="wizard-add"><input id={fieldId} value={custom} maxLength={64} placeholder="Ex. Le bouche-à-oreille" onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); addCompetitor(); } }} /><button type="button" className="btn ghost small" onClick={addCompetitor}>Ajouter</button></div></div>
                </div>}
                {step === 6 && <WelcomeChoices options={tones} selected={draft.tone ? [draft.tone] : []} pick={(v) => set('tone', v)} icons={['document', 'heart', 'bolt']} list />}
                {step === 7 && <WelcomeChoices options={values} selected={draft.values} pick={(v) => toggle('values', v)} icons={['chat', 'check', 'eye', 'shield']} />}
                {step === 8 && <WelcomeChoices options={goals} selected={draft.goal ? [draft.goal] : []} pick={(v) => set('goal', draft.goal === v ? '' : v)} icons={['eye', 'pen', 'target', 'chat']} />}
                {step === 9 && <WelcomeChoices options={limits} selected={draft.limits} pick={(v) => toggle('limits', v)} icons={['shield', 'chat', 'document', 'user']} />}
                {step === 10 && <><label htmlFor={fieldId}>Vos consignes</label><textarea id={fieldId} value={draft.instructions} maxLength={800} placeholder="Ex. Tutoyer mes lecteurs. Éviter les points d’exclamation." onChange={(e) => set('instructions', e.target.value)} /></>}
                {step === last && <dl className="welcome-review">{review.map((value, i) => <div key={questions[i][0]}><dt>{questions[i][0]}</dt><dd><span>{value || 'Non renseigné'}</span><button type="button" className="link-btn" aria-label={`Modifier : ${questions[i][0]}`} onClick={() => { setEditing(true); go(i); }}>Modifier</button></dd></div>)}</dl>}
              </fieldset>
              {reading && <p className="help" role="status">Lecture des fichiers…</p>}
              {busy && <p className="help" role="status">{step === 5 ? 'Recherche de pistes…' : 'Enregistrement…'}</p>}
              {error && <p className="field-error" role="alert">{error}</p>}
              <div className="wizard-nav">
                {step > 0 || editing ? <button type="button" className="btn ghost" disabled={busy || reading} onClick={back}><Icon name="arrowLeft" size={17} /> Retour</button> : <Link className="wizard-exit" href={demo ? '/inscription' : '/'}>Quitter</Link>}
                <div>
                  {optional && !review[step] && !editing && <button type="button" className="link-btn wizard-skip" disabled={busy || reading} onClick={advance}>Passer</button>}
                  <button type="submit" className="btn" disabled={busy || reading}>{step === last ? demo ? 'Terminer la démo' : 'Enregistrer mon profil' : editing ? 'Revenir au récapitulatif' : 'Continuer'}<Icon name="arrow" /></button>
                </div>
              </div>
            </form>}
          </section>
          <footer className="wizard-footer">
            <a className="wizard-preview-jump" href="#wizard-preview-title"><Icon name="eye" size={18} /> Voir l’aperçu</a>
            <Link href="/confidentialite">Confidentialité</Link>
            {demo && <span>Aucune réponse enregistrée en démo</span>}
          </footer>
          {saved && !demo && <section className="welcome-data" aria-label="Gérer le profil enregistré"><a href="/api/bienvenue/profil">Télécharger mon profil</a>{!confirmDelete ? <button type="button" className="link-btn" onClick={() => { setError(''); setConfirmDelete(true); }}>Supprimer mon profil</button> : <div><p>Les réponses enregistrées et les fichiers seront supprimés. Votre compte reste actif.</p><div className="actions"><button className="btn danger small" type="button" disabled={busy} onClick={removeProfile}>Confirmer la suppression</button><button className="link-btn" type="button" disabled={busy} onClick={() => { setConfirmDelete(false); setError(''); }}>Annuler</button></div>{error && <p className="field-error" role="alert">{error}</p>}</div>}</section>}
        </div>
        <WelcomePreview draft={draft} step={step} suggestions={suggestions} />
      </div>
    </div>
  );
}
