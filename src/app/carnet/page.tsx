'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ErrorBox } from '@/components/ErrorBox';
import { api, ApiFailure, download, store } from '@/lib/client';
import { nextScheduledSlot } from '@/lib/schedule';
import { DAYS } from '@/lib/settings';

function LinkedInLogo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect width="24" height="24" rx="4" fill="#0A66C2" />
      <path fill="#ffffff" d="M7.5 18.5H5V10h2.5v8.5zM6.25 8.95A1.45 1.45 0 1 1 6.25 6.05a1.45 1.45 0 0 1 0 2.9zM19 18.5h-2.5v-4.25c0-1.01-.02-2.31-1.41-2.31-1.41 0-1.63 1.1-1.63 2.24v4.32H11V10h2.4v1.16h.03c.33-.63 1.15-1.3 2.37-1.3 2.54 0 3.2 1.67 3.2 3.84v4.8z" />
    </svg>
  );
}

const STATUS: Record<string, [string, string]> = {
  running: ['En cours', ''], drafting: ['Rédaction', ''], awaiting_angle: ['Choisir un angle', 'warn'], awaiting_approval: ['À valider', 'warn'],
  approved: ['Validé', 'ok'], published: ['Publié', 'ok'], discarded: ['Écarté', ''], aborted: ['Arrêté', ''], expired: ['Expiré', ''], no_news: ['Rien à publier', ''], failed: ['Échec', 'bad'],
};

export default function Carnet() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'nocode' | 'error'>('loading');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    // « /carnet#<code> » ouvre le carnet sur un autre appareil : le code reste dans le fragment et n'est jamais envoyé au serveur dans l'adresse.
    const h = location.hash.replace('#', '').trim().toLowerCase();
    if (/^[a-f0-9]{32}$/.test(h)) { store.setCarnet(h); history.replaceState(null, '', location.pathname); }
    if (!store.carnet()) { setState('nocode'); return; }
    try { setData(await api('/api/carnet')); } catch (e) { setState('error'); setMsg({ tone: 'bad', text: (e as ApiFailure).message }); }
  }, []);
  useEffect(() => { load(); const p = new URLSearchParams(location.search).get('linkedin'); if (p) setMsg(p === 'ok' ? { tone: 'ok', text: 'Votre compte LinkedIn est connecté.' } : { tone: 'bad', text: 'La connexion LinkedIn n’a pas abouti. Réessayez ; si LinkedIn affiche une erreur, vérifiez que vous avez accepté les autorisations demandées.' }); }, [load]);

  const run = (fn: () => Promise<void>) => async () => { setBusy(true); setMsg(null); try { await fn(); } catch (e) { setMsg({ tone: 'bad', text: (e as ApiFailure).message }); } finally { setBusy(false); } };
  const launch = run(async () => { const r = await api('/api/runs', { method: 'POST', body: {} }); router.push('/run/' + r.id); });
  const toggleWatch = run(async () => { const r = await api('/api/carnet/watch', { method: 'POST', body: { active: !data.watch_active } }); setData({ ...data, watch_active: r.watch_active }); });
  const linkedin = run(async () => { const r = await api('/api/linkedin/connect'); location.href = r.url; });
  const unlink = run(async () => { await api('/api/linkedin/connect', { method: 'DELETE' }); setData({ ...data, linkedin: { connected: false } }); setMsg({ tone: 'ok', text: 'Votre compte LinkedIn est déconnecté.' }); });
  const exportData = run(async () => { await download('/api/carnet/export', 'mon-profil.json'); });
  const wipe = run(async () => {
    if (!confirm('Supprimer définitivement votre profil, vos lancements, vos fichiers et votre historique ? Cette action est irréversible.')) return;
    await api('/api/carnet', { method: 'DELETE' }); store.clearCarnet(); location.href = '/';
  });

  if (state === 'nocode') return (
    <>
      <div className="page-title"><div className="inner">
        <h1>Mon profil</h1>
        <p className="lead">Retrouvez ici votre planning de génération, vos contenus et votre connexion LinkedIn.</p>
      </div></div>
      <div className="band tight"><div className="inner">
        <section className="card">
          <h2>Planning de génération</h2>
          <p className="muted" style={{ marginTop: 8 }}>Vous n’avez pas encore planifié de génération de contenu.</p>
          <div className="actions">
            <Link className="btn" href="/generer">Lancer ou planifier une veille</Link>
            <Link className="btn ghost" href="/bienvenue?modifier=1">Modifier mon profil éditorial</Link>
          </div>
        </section>
      </div></div>
    </>
  );
  if (state === 'error') return <div className="band"><div className="inner narrow stack"><h1 style={{ fontSize: 44 }}>Mon profil</h1>{msg && <ErrorBox title="Le profil ne s’ouvre pas" items={[msg.text]} />}<div className="actions"><button className="btn" onClick={() => { setState('loading'); load(); }}>Réessayer</button><Link className="btn ghost" href="/">Retour à l’accueil</Link></div></div></div>;
  if (!data) return <div className="band"><div className="inner"><p role="status" className="muted">Chargement…</p></div></div>;
  const p = data.profile;
  const schedDays: number[] = p.schedule?.days || data.schedule_days || [];
  const schedTimes: string[] = p.schedule?.times || schedDays.map(() => data.schedule_time || '09:00');
  const scheduleSummary = schedDays.map((d: number, idx: number) => `${DAYS[d - 1]} à ${schedTimes[idx] || data.schedule_time || '09:00'}`).join(' et ');
  const isScheduled = p.frequency === 'Twice per week' && data.watch_active;
  const nextSlot = isScheduled ? nextScheduledSlot(new Date(), p.timezone || 'Europe/Paris', schedDays, data.schedule_time || '09:00', schedTimes) : null;

  return (
    <>
      <div className="page-title"><div className="inner">
        <h1>{p.startup_name}</h1>
        {p.positioning && <p className="lead">{p.positioning}</p>}
      </div></div>
      <div className="band tight"><div className="inner">
        {msg && <ErrorBox tone={msg.tone} title={msg.tone === 'ok' ? msg.text : 'Cette action n’a pas abouti'} items={msg.tone === 'bad' ? [msg.text] : []} />}
        <section className="card">
          <div className="card-head-row">
            <h2>Planning de génération</h2>
            <span className={'badge ' + (isScheduled ? 'ok' : '')}>{isScheduled ? 'Planifié' : 'À la demande'}</span>
          </div>
          {isScheduled ? (
            <dl className="facts" style={{ marginTop: 12 }}>
              <dt>Créneaux actifs</dt><dd>{scheduleSummary} (heure de Paris)</dd>
              {nextSlot && <><dt>Prochaine veille</dt><dd style={{ textTransform: 'capitalize' }}>{nextSlot.dateLabel} à {nextSlot.time}</dd></>}
            </dl>
          ) : (
            <p className="muted" style={{ marginTop: 8 }}>Vous n’avez pas encore planifié de génération de contenu.</p>
          )}
          <div className="actions">
            <button className="btn" disabled={busy} onClick={launch}>{busy ? 'Lancement…' : 'Lancer une veille maintenant'}</button>
            <Link className="btn ghost" href="/generer?edit=1">{isScheduled ? 'Modifier le planning' : 'Planifier ma veille'}</Link>
            {p.frequency === 'Twice per week' && <button className="btn ghost" disabled={busy} onClick={toggleWatch}>{data.watch_active ? 'Mettre en pause' : 'Reprendre ma veille'}</button>}
          </div>
        </section>
        <section className="card">
          <h2>Profil de veille</h2>
          <dl className="facts" style={{ marginTop: 12 }}>
            <dt>Secteur</dt><dd>{p.industry || 'À préciser'}</dd>
            <dt>Sujets</dt><dd>{p.topics || 'À préciser'}</dd>
            <dt>Langue</dt><dd>{p.language_choice}</dd>
            <dt>Rythme</dt><dd>{p.frequency === 'Twice per week' ? `${scheduleSummary} (Paris), ${data.watch_active ? 'active' : 'en pause'}` : 'À la demande'}</dd>
          </dl>
          <div className="actions">
            <Link className="btn ghost" href="/generer?edit=1">Modifier mon profil de veille</Link>
            <Link className="btn ghost" href="/bienvenue?modifier=1">Modifier mon profil éditorial</Link>
          </div>
        </section>
        <section className="card">
          <h2>Mes contenus</h2>
          {data.runs.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Aucun contenu pour l’instant. Lancez une première veille : le résultat apparaîtra ici.</p> : (
            <ul className="runs" style={{ marginTop: 8 }}>{data.runs.map((r: any) => {
              const [label, tone] = STATUS[r.status] || [r.status, ''];
              return <li key={r.id}><span><Link href={'/run/' + r.id}>{r.title || (r.trigger === 'scheduled' ? 'Veille planifiée' : 'Veille manuelle')}</Link><br /><span className="small muted">{new Date(r.created_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</span></span><span className={'badge ' + tone}>{label}</span></li>;
            })}</ul>
          )}
        </section>
        <section className="card">
          <h2 className="linkedin-heading"><LinkedInLogo size={24} /><span>LinkedIn</span></h2>
          {data.linkedin.connected
            ? <><p style={{ marginTop: 6 }}>Compte connecté : <strong>{data.linkedin.name || 'oui'}</strong>. Rien ne part seul : chaque publication exige votre clic après validation.</p><div className="actions"><button className="btn ghost" disabled={busy} onClick={unlink}>Déconnecter</button></div></>
            : <><p className="muted" style={{ marginTop: 6 }}>Connectez votre compte pour publier vos contenus validés. Sans connexion, vous copiez le texte et déposez les fichiers vous-même.</p><div className="actions"><button className="btn" disabled={busy} onClick={linkedin}><LinkedInLogo size={18} /><span>Connecter LinkedIn</span></button></div></>}
        </section>
        <section className="card danger-zone" aria-labelledby="data-title">
          <h2 id="data-title">Vos données</h2>
          <p className="muted" style={{ marginTop: 6 }}>Vos contenus sont effacés au bout de 30 jours, votre profil après une longue période sans utilisation. Vous pouvez aussi tout récupérer ou tout supprimer maintenant. <Link href="/confidentialite">En savoir plus</Link></p>
          <div className="actions">
            <button className="btn ghost" disabled={busy} onClick={exportData}>Télécharger mes données</button>
            <button className="btn danger" disabled={busy} onClick={wipe}>Supprimer mon profil et mes données</button>
          </div>
        </section>
      </div></div>
    </>
  );
}
