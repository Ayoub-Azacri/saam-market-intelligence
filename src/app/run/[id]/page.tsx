'use client';
import Link from 'next/link';
import { use, useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiFailure } from '@/lib/client';
import { ErrorBox } from '@/components/ErrorBox';
import { MicroSurvey } from '@/components/Feedback';
import { RunAngles } from '@/components/RunAngles';
import { RunDelivered, RunReview } from '@/components/RunDraft';
import { Steps } from '@/components/Steps';

export default function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [run, setRun] = useState<any>(null);
  const [error, setError] = useState<ApiFailure | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const t = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('t') : null;
      const qs = t ? `?t=${encodeURIComponent(t)}` : '';
      const r = await api('/api/runs/' + id + qs);
      setRun(r); setError(null);
      if (r.status === 'running' || r.status === 'drafting') timer.current = setTimeout(refresh, 2500);
    } catch (e) {
      setError(e as ApiFailure);
      // Panne passagère : on réessaie seul, sans perdre l'écran.
      if (!(e as ApiFailure).status || (e as ApiFailure).status >= 500) timer.current = setTimeout(refresh, 5000);
    }
  }, [id]);
  useEffect(() => { refresh(); return () => { if (timer.current) clearTimeout(timer.current); }; }, [refresh]);

  if (error && !run) return (
    <div className="band"><div className="inner narrow stack">
      <h1 style={{ fontSize: 40 }}>Ce contenu est introuvable</h1>
      <ErrorBox title={error.status === 404 ? 'Il n’existe plus ou ne se trouve pas dans ce profil' : 'Le chargement a échoué'} items={[error.message]} />
      <div className="actions"><Link className="btn" href="/carnet">Ouvrir mon profil</Link><button className="btn ghost" onClick={refresh}>Réessayer</button></div>
    </div></div>
  );
  if (!run) return <div className="band"><div className="inner narrow"><p role="status" className="muted">Chargement…</p></div></div>;

  switch (run.status) {
    case 'running':
      return <Progress current={1} title="Recherche en cours" steps={['Lecture de votre profil', 'Recherche d’actualités récentes', 'Tri des sources : dates, pages vendeur, doublons', 'Sélection d’angles sourcés']} note="Cela prend en général 20 à 45 secondes. Vous pouvez fermer la page : le travail continue et le résultat apparaîtra dans votre profil." />;
    case 'drafting':
      return <Progress current={2} title="Rédaction en cours" steps={['Rédaction à partir des sources autorisées', 'Contrôles automatiques : citations, dates, liens', 'Préparation des fichiers']} note="Cela prend en général 20 à 40 secondes." />;
    case 'no_news':
      return <Outcome title="Rien à publier cette fois" tone="warn" heading="Aucune actualité ne convient" run={run}><p className="muted">Mieux vaut ne rien publier qu’un contenu forcé. Essayez avec d’autres sujets à suivre, ou relancez dans quelques jours.</p><MicroSurvey id="no-news-expected" runId={run.id} stage="no_news" question="Vous vous attendiez à trouver quelque chose ?" options={[{ id: 'oui-attendu', label: 'Oui' }, { id: 'non-attendu', label: 'Non' }]} followUp="Qu’auriez-vous voulu voir apparaître ?" followUpWhen={['oui-attendu']} /></Outcome>;
    case 'failed':
      return <Outcome title="La veille n’a pas abouti" tone="bad" heading="Rien n’a été perdu" run={run}><p className="muted">Votre profil est enregistré. Relancez la veille depuis votre profil.</p></Outcome>;
    case 'discarded':
      return <Outcome title="Brouillon écarté" tone="ok" heading="Rien n’a été publié" run={run} />;
    case 'aborted':
      return <Outcome title="Veille arrêtée" tone="ok" heading="Rien n’a été rédigé ni publié" run={run} />;
    case 'expired':
      return <Outcome title="Ce lancement a expiré" tone="warn" heading="Rien n’a été publié" run={run}><p className="muted">Ce lancement planifié a été clôturé automatiquement sans réponse après les relances. Vous pouvez relancer une veille à tout moment depuis votre profil.</p></Outcome>;
    case 'awaiting_angle':
      return <RunAngles run={run} onDone={refresh} />;
    case 'awaiting_approval':
      return <RunReview run={run} onDone={refresh} />;
    default:
      return <RunDelivered run={run} onDone={refresh} />;
  }
}

function Outcome({ title, tone, heading, run, children }: { title: string; tone: 'ok' | 'warn' | 'bad'; heading: string; run: any; children?: React.ReactNode }) {
  return (
    <div className="band"><div className="inner narrow stack">
      <h1 style={{ fontSize: 44 }}>{title}</h1>
      <ErrorBox tone={tone} title={heading} items={run.message ? [run.message] : []} focusOnShow={false} />
      {children}
      <div className="actions"><Link className="btn" href="/carnet">Retour à mon profil</Link></div>
    </div></div>
  );
}

function Progress({ current, title, steps, note }: { current: number; title: string; steps: string[]; note: string }) {
  return (
    <div className="band"><div className="inner narrow">
      <Steps current={current} />
      <h1 style={{ fontSize: 44 }}>{title}</h1>
      <div className="bar-indeterminate" aria-hidden="true" />
      <p role="status" className="muted" style={{ marginTop: 14 }}>Un instant…</p>
      <ul className="progress-list">{steps.map((s) => <li key={s}>{s}</li>)}</ul>
      <p className="small muted" style={{ marginTop: 14 }}>{note}</p>
      <div className="actions"><Link className="btn ghost" href="/carnet">Mon profil</Link></div>
    </div></div>
  );
}
