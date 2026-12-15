'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ApiFailure, sendFeedback } from '@/lib/client';
import { ErrorBox } from './ErrorBox';

const KINDS = [
  { id: 'problem', label: 'Quelque chose ne va pas' },
  { id: 'idea', label: 'J’ai une idée' },
  { id: 'praise', label: 'Ça m’a aidé' },
] as const;

/** Retour libre, accessible depuis tous les écrans. Aucun e-mail demandé, aucun identifiant envoyé. */
export function FeedbackWidget() {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<string>('problem');
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  useEffect(() => { const d = dialog.current; if (!d) return; const reset = () => { setState('idle'); setError(''); }; d.addEventListener('close', reset); return () => d.removeEventListener('close', reset); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setState('sending');
    try { await sendFeedback({ kind, message, page: path }); setState('sent'); setMessage(''); }
    catch (err) { setError((err as ApiFailure).message); setState('idle'); }
  }

  return (
    <>
      <button type="button" className="btn feedback-open" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">Donner un avis</button>
      <dialog ref={dialog} className="panel" aria-labelledby="fb-title">
        <div className="panel-body">
          {state === 'sent' ? (
            <>
              <h2 id="fb-title">Merci</h2>
              <p style={{ marginTop: 10 }}>Votre retour est enregistré. Nous le lisons chaque semaine pour décider de ce qu’il faut améliorer.</p>
              <div className="actions"><button type="button" className="btn" onClick={() => dialog.current?.close()}>Fermer</button></div>
            </>
          ) : (
            <form onSubmit={submit} noValidate>
              <h2 id="fb-title">Votre avis</h2>
              <p className="small muted" style={{ marginTop: 8 }}>Dites-nous ce qui s’est passé ou ce qui manque. Nous ne demandons ni e-mail ni identité, et nous n’envoyons ni votre code de carnet ni vos contenus. Les avis sont supprimés après 12 mois.</p>
              {error && <ErrorBox title="Votre avis n’est pas parti" items={[error]} />}
              <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                <legend>De quoi s’agit-il ?</legend>
                {KINDS.map((k) => (
                  <label className="check" key={k.id}><input type="radio" name="kind" value={k.id} checked={kind === k.id} onChange={() => setKind(k.id)} /><span>{k.label}</span></label>
                ))}
              </fieldset>
              <label htmlFor="fb-message">Votre message</label>
              <textarea id="fb-message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} aria-describedby="fb-help" placeholder="Ex. À l’étape 3, je ne comprenais pas à quoi servent les sources." />
              <p className="help" id="fb-help">Ne saisissez pas de données personnelles. {message.length}/1000</p>
              <div className="actions">
                <button type="submit" className="btn" disabled={state === 'sending'}>{state === 'sending' ? 'Envoi…' : 'Envoyer mon avis'}</button>
                <button type="button" className="btn ghost" onClick={() => dialog.current?.close()}>Annuler</button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}

type Option = { id: string; label: string };
type SurveyProps = { id: 'delivered-time-saved' | 'no-news-expected'; question: string; options: Option[]; followUp: string; followUpWhen: string[]; stage: string };

/** Micro-sondage d'une question, posé une seule fois par contenu, au moment où la réponse est fraîche. */
export function MicroSurvey({ id, question, options, followUp, followUpWhen, stage, runId }: SurveyProps & { runId: string }) {
  const key = `fpa.survey.${id}.${runId}`;
  const [done, setDone] = useState(true);
  const [choice, setChoice] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  useEffect(() => { try { setDone(!!localStorage.getItem(key)); } catch { setDone(false); } }, [key]);

  async function send(rating: string, message = '') {
    setError('');
    try { await sendFeedback({ kind: 'survey', survey_id: id, rating, message, page: '/run/:id', stage }); try { localStorage.setItem(key, '1'); } catch { /* facultatif */ } setSent(true); }
    catch (e) { setError((e as ApiFailure).message); }
  }
  if (done && !sent) return null;
  if (sent) return <div className="survey" role="status"><strong>Merci pour votre réponse.</strong><p className="small muted">Elle nous aide à améliorer l’outil.</p></div>;
  const needsFollow = choice && followUpWhen.includes(choice);
  return (
    <section className="survey" aria-labelledby={`sv-${id}`}>
      <h3 id={`sv-${id}`} style={{ fontSize: 19 }}>{question}</h3>
      <p className="small muted" style={{ marginTop: 4 }}>Une question, anonyme, facultative.</p>
      {error && <ErrorBox title="Votre réponse n’est pas partie" items={[error]} focusOnShow={false} />}
      <div className="choices" role="group" aria-label={question}>
        {options.map((o) => (
          <button key={o.id} type="button" className="btn ghost small" aria-pressed={choice === o.id} style={choice === o.id ? { background: 'var(--accent)', color: '#fff' } : undefined}
            onClick={() => { setChoice(o.id); if (!followUpWhen.includes(o.id)) void send(o.id); }}>{o.label}</button>
        ))}
      </div>
      {needsFollow && (
        <div>
          <label htmlFor={`sv-text-${id}`}>{followUp} <span className="hint">facultatif</span></label>
          <textarea id={`sv-text-${id}`} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} style={{ minHeight: 80 }} />
          <div className="actions" style={{ marginTop: 12 }}><button type="button" className="btn small" onClick={() => send(choice, text)}>Envoyer</button></div>
        </div>
      )}
    </section>
  );
}
