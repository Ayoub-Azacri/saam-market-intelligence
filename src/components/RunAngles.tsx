'use client';
import { useState } from 'react';
import { api, ApiFailure } from '@/lib/client';
import { FORMAT_LABELS, FORMATS } from '@/lib/settings';
import { ErrorBox } from './ErrorBox';
import { Icon } from './Icon';
import { Steps } from './Steps';

export const LANG_LABEL: Record<string, string> = { French: 'Français', English: 'Anglais', German: 'Allemand', Spanish: 'Espagnol', Other: 'Autre' };

const SUBTITLE: Record<string, string> = {
  'LinkedIn post': 'Texte seul',
  'LinkedIn post + image': 'Texte et un visuel',
  'LinkedIn carousel': 'Trois diapositives',
  'Blog article': 'Texte pour votre site',
  'Newsletter': 'Texte pour votre lettre d’information',
  'One-pager PDF': 'Une page à télécharger',
};

export function RunAngles({ run, onDone }: { run: any; onDone: () => void }) {
  const sl = run.shortlist;
  const [angle, setAngle] = useState<string>('');
  const rec = sl.formatRecommendation?.format;
  const [format, setFormat] = useState<string>(rec && (FORMATS as readonly string[]).includes(rec) ? rec : 'LinkedIn post');
  const [language, setLanguage] = useState('French');
  const [custom, setCustom] = useState('');
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>(run.message ? [run.message] : []);
  const chosen = sl.angles.find((a: any) => a.label === angle);
  const doubtful = chosen?.articleRefs.some((r: any) => r.dateStatus === 'doubtful');

  async function go(abort = false) {
    if (!abort && !angle) { setErrors(['Choisissez un angle avant de rédiger. Ouvrez la source de chaque angle pour comparer.']); return; }
    setBusy(true); setErrors([]);
    try { await api(`/api/runs/${run.id}/draft`, { method: 'POST', body: { angle: abort ? 'Abort' : angle, format, language, customLanguage: custom, note, confirmed } }); onDone(); }
    catch (e) { const f = e as ApiFailure; setErrors(f.errors.length ? f.errors : [f.message]); } finally { setBusy(false); }
  }

  return (
    <>
      <div className="page-title"><div className="inner">
        <h1>Choisissez votre angle</h1>
        <p className="lead">Chaque angle s’appuie sur un article précis. Ouvrez la source avant de choisir : c’est elle qui fait foi, pas le résumé.</p>
      </div></div>
      <div className="band tight"><div className="inner">
        <Steps current={3} />
        {errors.length > 0 && <ErrorBox title={errors.length > 1 ? 'Quelques points à corriger' : 'Un point à corriger'} items={errors} />}

        <section className="card" aria-labelledby="stories-title">
          <h2 id="stories-title">Actualités retenues</h2>
          <div style={{ marginTop: 12 }}>
            {sl.stories.map((s: any) => (
              <article className="src" key={s.articleId}>
                <div className="title-row"><strong>{s.headline}</strong><span className={'badge ' + (s.dateStatus === 'ok' ? 'ok' : 'warn')}>{s.dateStatus === 'ok' ? 'Date vérifiée' : 'Date à vérifier'}</span></div>
                <p style={{ marginTop: 6 }}>{s.summary}</p>
                {s.doubts && <p className="small muted">Doutes : {s.doubts}</p>}
                <p className="small"><a href={s.url} target="_blank" rel="noopener noreferrer">{s.domain}, ouvrir la source<Icon name="external" size={14} /></a>{s.publishedDate && <span className="muted"> · publié le {new Date(s.publishedDate).toLocaleDateString('fr-FR')}</span>}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="card">
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontSize: 28, fontWeight: 600, margin: '0 0 12px', fontFamily: 'var(--font-display)' }}>Angles proposés</legend>
            <div className="choice-grid">
              {sl.angles.map((a: any, i: number) => (
                <div className="choice" key={a.label}>
                  <input className="sr-only" id={`angle-${i}`} type="radio" name="angle" value={a.label} checked={angle === a.label} onChange={() => setAngle(a.label)} />
                  <label htmlFor={`angle-${i}`}>
                    <span className="choice-title">Angle {a.label}. {a.hook}</span>
                    <span className="choice-sub">{a.stance}</span>
                    <span className="tick" aria-hidden="true">{angle === a.label && <Icon name="check" size={14} />}</span>
                  </label>
                  <p className="small muted angle-sources">{a.articleRefs.map((r: any) => <span key={r.articleId}>Source : <a href={r.url} target="_blank" rel="noopener noreferrer">{r.domain}<Icon name="external" size={13} /></a>. {r.explanation}</span>)}</p>
                </div>
              ))}
            </div>
          </fieldset>
          {doubtful && <label className="check"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /><span>J’ai ouvert la source : la date de l’événement (pas seulement celle de l’article) est correcte.</span></label>}
        </section>

        <section className="card">
          <fieldset style={{ border: 0, padding: 0, margin: 0 }} aria-describedby={sl.formatRecommendation ? 'format-advice' : undefined}>
            <legend style={{ fontSize: 28, fontWeight: 600, margin: '0 0 12px', fontFamily: 'var(--font-display)' }}>Format</legend>
            <div className="choice-grid">
              {FORMATS.map((f, i) => (
                <div className="choice" key={f}>
                  <input className="sr-only" type="radio" name="format" id={`fmt-${i}`} value={f} checked={format === f} onChange={() => setFormat(f)} />
                  <label htmlFor={`fmt-${i}`}><span className="choice-title">{FORMAT_LABELS[f]}</span><span className="choice-sub">{SUBTITLE[f]}</span><span className="tick" aria-hidden="true">{format === f && <Icon name="check" size={14} />}</span></label>
                </div>
              ))}
            </div>
          </fieldset>
          {sl.formatRecommendation && <p className="small muted" id="format-advice" style={{ marginTop: 12 }}>Format conseillé : {FORMAT_LABELS[sl.formatRecommendation.format]}. {sl.formatRecommendation.reason}</p>}
          <div className="row">
            <div><label htmlFor="lng">Langue de rédaction</label><select id="lng" value={language} onChange={(e) => setLanguage(e.target.value)}>{Object.entries(LANG_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            {language === 'Other' && <div><label htmlFor="cl">Autre langue</label><input id="cl" value={custom} onChange={(e) => setCustom(e.target.value)} /></div>}
          </div>
          <label htmlFor="note">Votre point de vue <span className="hint">1 à 2 phrases, facultatif</span></label>
          <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={600} style={{ minHeight: 88 }} aria-describedby="note-help" />
          <p className="help" id="note-help">Sans point de vue, le texte est écrit du côté de l’entreprise et n’invente aucune opinion personnelle.</p>
          <div className="actions">
            <button className="btn" disabled={busy} onClick={() => go()}>{busy ? 'Envoi…' : 'Rédiger le brouillon'}</button>
            <button className="btn ghost" disabled={busy} onClick={() => go(true)}>Arrêter ici</button>
          </div>
        </section>
      </div></div>
    </>
  );
}
