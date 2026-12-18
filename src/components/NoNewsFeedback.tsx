'use client';

import { useState } from 'react';
import { api } from '@/lib/client';

const REASONS = [
  'Des actualités de mon secteur',
  'Des actualités locales',
  'Un sujet précis',
  'Des chiffres récents',
  'Plus de sources',
] as const;

function CheckSvg() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}

export function NoNewsFeedback({ runMessage }: { runMessage?: string }) {
  const [expected, setExpected] = useState<'yes' | 'no' | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherText, setOtherText] = useState('');
  const [sent, setSent] = useState<'no' | 'yes' | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const cleanedDetail = (runMessage || '')
    .replace(/Mieux vaut ne rien publier qu[’']un contenu forcé\.?/gi, '')
    .trim();

  function toggleReason(reason: string) {
    setSelected((prev) => (prev.includes(reason) ? prev.filter((r) => r !== reason) : [...prev, reason]));
  }

  async function pickNo() {
    setExpected('no');
    setBusy(true);
    setErr('');
    try {
      await api('/api/feedback', {
        method: 'POST',
        body: { kind: 'survey', survey_id: 'no-news-expected', rating: 'non-attendu', stage: 'no_news', page: '/run/:id' },
      });
      setSent('no');
    } catch {
      setSent('no');
    } finally {
      setBusy(false);
    }
  }

  async function submitYes(e: React.FormEvent) {
    e.preventDefault();
    const parts = [...selected];
    if (otherOpen && otherText.trim()) parts.push('Autre : ' + otherText.trim());
    if (otherOpen && !otherText.trim() && parts.length === 0) parts.push('Autre');
    if (parts.length === 0) return;

    setBusy(true);
    setErr('');
    try {
      await api('/api/feedback', {
        method: 'POST',
        body: {
          kind: 'survey',
          survey_id: 'no-news-expected',
          rating: 'oui-attendu',
          message: parts.join(' | ').slice(0, 1000),
          stage: 'no_news',
          page: '/run/:id',
        },
      });
      setSent('yes');
    } catch {
      setErr('Votre retour n’a pas pu être enregistré. Réessayez dans un instant.');
    } finally {
      setBusy(false);
    }
  }

  const canSend = selected.length > 0 || (otherOpen && otherText.trim().length > 0);

  return (
    <div className="stack">
      <div className="no-news-box" role="status">
        <span className="no-news-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9.5" />
            <path d="M12 16v-4" />
            <circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none" />
          </svg>
        </span>
        <div>
          <p className="no-news-title">Aucune actualité ne convient cette fois</p>
          <p className="muted small" style={{ marginTop: 4 }}>
            {cleanedDetail ? `${cleanedDetail} ` : ''}Mieux vaut ne rien publier qu’un contenu forcé. Essayez avec d’autres sujets à suivre, ou relancez dans quelques jours.
          </p>
        </div>
      </div>

      <section className="card" aria-labelledby="no-news-q">
        <h2 id="no-news-q" style={{ fontSize: 20 }}>Vous vous attendiez à trouver quelque chose ?</h2>

        {sent === 'no' && <p className="muted" role="status" style={{ marginTop: 12 }}>Merci.</p>}
        {sent === 'yes' && <p className="muted" role="status" style={{ marginTop: 12 }}>Merci, c’est noté.</p>}

        {!sent && (
          <>
            <div className="pill-row" role="group" aria-label="Vous vous attendiez à trouver quelque chose ?">
              <button
                type="button"
                className={`pill-choice${expected === 'yes' ? ' active' : ''}`}
                aria-pressed={expected === 'yes'}
                disabled={busy}
                onClick={() => setExpected('yes')}
              >
                {expected === 'yes' && <CheckSvg />}
                <span>Oui</span>
              </button>
              <button
                type="button"
                className={`pill-choice${expected === 'no' ? ' active' : ''}`}
                aria-pressed={expected === 'no'}
                disabled={busy}
                onClick={pickNo}
              >
                {expected === 'no' && <CheckSvg />}
                <span>Non</span>
              </button>
            </div>

            {expected === 'yes' && (
              <form onSubmit={submitYes} style={{ marginTop: 18 }}>
                <p className="small muted">Qu’auriez-vous souhaité voir apparaître ? (plusieurs choix possibles)</p>
                <div className="pill-row" role="group" aria-label="Raisons attendues">
                  {REASONS.map((reason) => {
                    const active = selected.includes(reason);
                    return (
                      <button
                        key={reason}
                        type="button"
                        className={`pill-choice${active ? ' active' : ''}`}
                        aria-pressed={active}
                        onClick={() => toggleReason(reason)}
                      >
                        {active && <CheckSvg />}
                        <span>{reason}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className={`pill-choice${otherOpen ? ' active' : ''}`}
                    aria-pressed={otherOpen}
                    onClick={() => setOtherOpen((v) => !v)}
                  >
                    {otherOpen && <CheckSvg />}
                    <span>+ Autre</span>
                  </button>
                </div>

                {otherOpen && (
                  <div style={{ marginTop: 12 }}>
                    <label htmlFor="no-news-other" style={{ marginTop: 0 }}>Précisez (facultatif)</label>
                    <input
                      id="no-news-other"
                      type="text"
                      value={otherText}
                      onChange={(e) => setOtherText(e.target.value.slice(0, 200))}
                      maxLength={200}
                      placeholder="Ex. une annonce réglementaire précise"
                    />
                    <p className="fine muted" style={{ marginTop: 4 }}>{otherText.length} / 200 caractères</p>
                  </div>
                )}

                {err && <p className="small" role="alert" style={{ color: 'var(--bad)', marginTop: 10 }}>{err}</p>}

                <div className="actions">
                  <button type="submit" className="btn" disabled={!canSend || busy}>
                    {busy ? 'Envoi…' : 'Envoyer'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
