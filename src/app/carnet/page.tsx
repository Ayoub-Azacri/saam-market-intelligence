'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ErrorBox } from '@/components/ErrorBox';
import { useLocale } from '@/components/LocaleProvider';
import { api, ApiFailure, download, store } from '@/lib/client';
import { formatEndDateFr, nextScheduledSlot } from '@/lib/schedule';
import { DAYS, FORMAT_LABELS, isRecurringFrequency } from '@/lib/settings';

const LANG_DISPLAY: Record<string, string> = {
  French: 'Français',
  English: 'Anglais',
  German: 'Allemand',
  Italian: 'Italien',
  Spanish: 'Espagnol',
  Other: 'Autre',
};

const STATUS: Record<string, [string, string]> = {
  running: ['En cours', ''],
  drafting: ['Rédaction', ''],
  awaiting_angle: ['Choisir un angle', 'warn'],
  awaiting_approval: ['À valider', 'warn'],
  approved: ['Validé', 'ok'],
  published: ['Publié', 'ok'],
  discarded: ['Écarté', ''],
  aborted: ['Arrêté', ''],
  expired: ['Expiré', ''],
  no_news: ['Rien à publier', ''],
  failed: ['Échec', 'bad'],
};

function LinkedInLogo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect width="24" height="24" rx="4" fill="#0A66C2" />
      <path fill="#ffffff" d="M7.5 18.5H5V10h2.5v8.5zM6.25 8.95A1.45 1.45 0 1 1 6.25 6.05a1.45 1.45 0 0 1 0 2.9zM19 18.5h-2.5v-4.25c0-1.01-.02-2.31-1.41-2.31-1.41 0-1.63 1.1-1.63 2.24v4.32H11V10h2.4v1.16h.03c.33-.63 1.15-1.3 2.37-1.3 2.54 0 3.2 1.67 3.2 3.84v4.8z" />
    </svg>
  );
}

function SvgIcon({ name }: { name: 'calendar' | 'layers' | 'sliders' | 'shield' | 'arrow' | 'download' | 'trash' }) {
  const props = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (name === 'calendar') return <svg {...props}><rect x="3" y="4" width="18" height="17" rx="3" /><path d="M8 2v4M16 2v4M3 10h18" /></svg>;
  if (name === 'layers') return <svg {...props}><path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z" /><path d="M3 12l9 4.5 9-4.5" /><path d="M3 16.5L12 21l9-4.5" /></svg>;
  if (name === 'sliders') return <svg {...props}><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="9" cy="6" r="2" fill="currentColor" /><circle cx="15" cy="12" r="2" fill="currentColor" /><circle cx="11" cy="18" r="2" fill="currentColor" /></svg>;
  if (name === 'shield') return <svg {...props}><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" /></svg>;
  if (name === 'download') return <svg {...props}><path d="M12 4v11M8 11l4 4 4-4M4 19h16" /></svg>;
  if (name === 'trash') return <svg {...props}><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13" /></svg>;
  return <svg {...props}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

function splitTags(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw.split(/[,;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 10);
}

export default function Carnet() {
  const { t } = useLocale();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'nocode' | 'error'>('loading');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const h = location.hash.replace('#', '').trim().toLowerCase();
    if (/^[a-f0-9]{32}$/.test(h)) { store.setCarnet(h); history.replaceState(null, '', location.pathname); }
    if (!store.carnet()) { setState('nocode'); return; }
    try { setData(await api('/api/carnet')); } catch (e) { setState('error'); setMsg({ tone: 'bad', text: (e as ApiFailure).message }); }
  }, []);

  useEffect(() => {
    load();
    const p = new URLSearchParams(location.search).get('linkedin');
    if (p) setMsg(p === 'ok' ? { tone: 'ok', text: 'Votre compte LinkedIn est connecté.' } : { tone: 'bad', text: 'La connexion LinkedIn n’a pas abouti. Réessayez ; si LinkedIn affiche une erreur, vérifiez que vous avez accepté les autorisations demandées.' });
  }, [load]);

  const run = (fn: () => Promise<void>) => async () => { setBusy(true); setMsg(null); try { await fn(); } catch (e) { setMsg({ tone: 'bad', text: (e as ApiFailure).message }); } finally { setBusy(false); } };
  const launch = run(async () => { const r = await api('/api/runs', { method: 'POST', body: {} }); router.push('/run/' + r.id); });
  const toggleWatch = run(async () => { const r = await api('/api/carnet/watch', { method: 'POST', body: { active: !data.watch_active } }); setData({ ...data, watch_active: r.watch_active }); });
  const linkedin = run(async () => { const r = await api('/api/linkedin/connect'); location.href = r.url; });
  const unlink = run(async () => { await api('/api/linkedin/connect', { method: 'DELETE' }); setData({ ...data, linkedin: { connected: false } }); setMsg({ tone: 'ok', text: 'Votre compte LinkedIn est déconnecté.' }); });
  const exportData = run(async () => { await download('/api/carnet/export', 'mon-profil.json'); });
  const removeRun = (id: string) => run(async () => {
    if (!confirm('Supprimer définitivement ce lancement ?')) return;
    await api('/api/runs/' + id, { method: 'DELETE' });
    setData((prev: any) => prev ? { ...prev, runs: prev.runs.filter((x: any) => x.id !== id) } : prev);
  });
  const wipe = run(async () => {
    if (!confirm('Supprimer définitivement votre profil, vos lancements, vos fichiers et votre historique ? Cette action est irréversible.')) return;
    await api('/api/carnet', { method: 'DELETE' }); store.clearCarnet(); location.href = '/';
  });

  if (state === 'nocode') {
    return (
      <div className="band parchment">
        <div className="inner">
          <div className="carnet-head">
            <h1>{t.carnetTitle}</h1>
            <p className="lead">Retrouvez ici votre veille, vos créations et vos connexions.</p>
          </div>
          <section className="card" style={{ marginTop: 24 }}>
            <div className="card-head-row">
              <h2 className="carnet-sec-title"><SvgIcon name="calendar" /><span>Veille à la demande</span></h2>
              <span className="badge">À la demande</span>
            </div>
            <p className="muted" style={{ marginTop: 10 }}>Vous n’avez pas encore configuré votre profil de veille.</p>
            <div className="actions">
              <Link className="btn" href="/generer">Lancer ou planifier une veille</Link>
              <Link className="btn ghost" href="/bienvenue?modifier=1">Modifier mon profil éditorial</Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="band"><div className="inner narrow stack">
        <h1 style={{ fontSize: 44 }}>Mon profil</h1>
        {msg && <ErrorBox title="Le profil ne s’ouvre pas" items={[msg.text]} />}
        <div className="actions">
          <button className="btn" onClick={() => { setState('loading'); load(); }}>Réessayer</button>
          <Link className="btn ghost" href="/">Retour à l’accueil</Link>
        </div>
      </div></div>
    );
  }

  if (!data) {
    return (
      <div className="band parchment" aria-busy="true" aria-label="Chargement de votre profil">
        <div className="inner">
          <div className="skeleton-line" style={{ width: 220, height: 34 }} />
          <div className="skeleton-line" style={{ width: '60%', height: 18, marginTop: 10 }} />
          <div className="carnet-grid" style={{ marginTop: 24 }}>
            <div className="stack">
              <div className="skeleton-card" style={{ height: 168 }} />
              <div className="skeleton-card" style={{ height: 240 }} />
            </div>
            <div className="stack">
              <div className="skeleton-card" style={{ height: 220 }} />
              <div className="skeleton-card" style={{ height: 140 }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const p = data.profile;
  const schedDays: number[] = p.schedule?.days || data.schedule_days || [];
  const schedTimes: string[] = p.schedule?.times || schedDays.map(() => data.schedule_time || '09:00');
  const isRecurring = isRecurringFrequency(p.frequency);
  const isOneOffScheduled = p.frequency === 'Run once' && Boolean(p.schedule?.onceDate);
  const scheduleSummary = p.frequency === 'Monthly'
    ? `Le ${p.schedule?.dayOfMonth || 1} de chaque mois à ${p.schedule?.time || data.schedule_time || '09:00'}`
    : p.frequency === 'Weekly'
      ? `${DAYS[(schedDays[0] || 1) - 1]} à ${schedTimes[0] || data.schedule_time || '09:00'}`
      : isOneOffScheduled
        ? `Le ${formatEndDateFr(p.schedule?.onceDate)} à ${p.schedule?.time || data.schedule_time || '09:00'}`
        : p.frequency === 'Custom'
          ? (schedDays.length === 7
              ? `Tous les jours à ${schedTimes[0] || data.schedule_time || '09:00'}`
              : `${schedDays.map((d: number) => DAYS[d - 1]).join(', ')} à ${schedTimes[0] || data.schedule_time || '09:00'}`)
          : schedDays.map((d: number, idx: number) => `${DAYS[d - 1]} à ${schedTimes[idx] || data.schedule_time || '09:00'}`).join(' et ');
  const endDateLabel = formatEndDateFr(p.schedule?.endDate);
  const isScheduled = (isRecurring || isOneOffScheduled) && data.watch_active;
  const nextSlot = isScheduled ? nextScheduledSlot(new Date(), p.timezone || 'Europe/Paris', schedDays, data.schedule_time || '09:00', schedTimes, {
    frequency: p.frequency,
    dayOfMonth: p.schedule?.dayOfMonth,
    endDate: p.schedule?.endDate,
    onceDate: p.schedule?.onceDate,
  }) : null;
  const displayLang = LANG_DISPLAY[p.language_choice] || p.language_choice || 'Français';
  const tags = splitTags(p.topics || p.keywords);
  const runsList: any[] = data.runs || [];
  const generatedCount = runsList.filter((r) => ['awaiting_approval', 'approved', 'published'].includes(r.status)).length;
  const validatedCount = runsList.filter((r) => ['approved', 'published'].includes(r.status)).length;
  const pendingCount = runsList.filter((r) => ['awaiting_angle', 'awaiting_approval'].includes(r.status)).length;
  const publishedCount = runsList.filter((r) => r.status === 'published').length;

  return (
    <div className="band parchment">
      <div className="inner">
        {p.is_demo && (
          <div className="demo-account-banner" role="note">
            <strong>Compte démo, données d’exemple</strong>
            <span>Aucune publication LinkedIn réelle n’est envoyée depuis ce compte.</span>
          </div>
        )}
        <div className="carnet-head">
          <div>
            <h1>{p.startup_name}</h1>
            {p.positioning && <p className="lead" style={{ marginTop: 6 }}>{p.positioning}</p>}
          </div>
          <button type="button" className="btn" disabled={busy} onClick={launch}>
            <span>{busy ? 'Lancement…' : t.carnetLaunch}</span>
            {!busy && <SvgIcon name="arrow" />}
          </button>
        </div>

        {msg && <div style={{ marginTop: 18 }}><ErrorBox tone={msg.tone} title={msg.tone === 'ok' ? msg.text : 'Cette action n’a pas abouti'} items={msg.tone === 'bad' ? [msg.text] : []} /></div>}

        <div className="carnet-grid">
          <div className="carnet-main">
            <section className="card watch-banner" aria-labelledby="watch-title">
              <div className="card-head-row">
                <h2 id="watch-title" className="carnet-sec-title"><SvgIcon name="calendar" /><span>{t.carnetWatchTitle}</span></h2>
                <span className={'badge ' + (isScheduled ? 'ok' : '')}>{isScheduled ? 'Veille active' : 'À la demande'}</span>
              </div>
              {isScheduled ? (
                <dl className="facts" style={{ marginTop: 14 }}>
                  <dt>Créneaux actifs</dt><dd>{scheduleSummary} (heure de Paris)</dd>
                  {endDateLabel && <><dt>Date de fin</dt><dd>Jusqu’au {endDateLabel}</dd></>}
                  {nextSlot && <><dt>Prochaine veille</dt><dd style={{ textTransform: 'capitalize' }}><strong>{nextSlot.dateLabel} à {nextSlot.time}</strong></dd></>}
                </dl>
              ) : (
                <p className="muted" style={{ marginTop: 10 }}>
                  {isRecurring
                    ? 'Votre veille planifiée est en pause. Reprenez-la à tout moment ou lancez une recherche manuelle.'
                    : 'Votre veille fonctionne à la demande. Vous pouvez activer un planning automatique pour recevoir vos brouillons par e-mail.'}
                </p>
              )}
              <div className="actions">
                <Link className="btn ghost" href="/generer?edit=1">{isScheduled ? 'Modifier le planning' : 'Planifier ma veille'}</Link>
                {isRecurring && (
                  <button type="button" className="btn ghost" disabled={busy} onClick={toggleWatch}>
                    {data.watch_active ? 'Mettre en pause' : 'Reprendre ma veille'}
                  </button>
                )}
              </div>
            </section>

            <section className="card" aria-labelledby="creations-title">
              <div className="card-head-row">
                <h2 id="creations-title" className="carnet-sec-title"><SvgIcon name="layers" /><span>{t.carnetCreationsTitle}</span></h2>
                <span className="fine muted">{runsList.length} {runsList.length > 1 ? 'lancements' : 'lancement'}</span>
              </div>
              {runsList.length > 0 && (
                <div className="creations-kpi-grid" aria-label="Résumé de votre historique de contenus">
                  <div className="creations-kpi">
                    <span className="creations-kpi-val">{generatedCount}</span>
                    <span className="creations-kpi-label">{t.kpiGenerated}</span>
                  </div>
                  <div className={`creations-kpi${pendingCount > 0 ? ' accent' : ''}`}>
                    <span className="creations-kpi-val">{pendingCount}</span>
                    <span className="creations-kpi-label">{t.kpiPending}</span>
                  </div>
                  <div className="creations-kpi ok">
                    <span className="creations-kpi-val">{validatedCount}</span>
                    <span className="creations-kpi-label">{t.kpiValidated}</span>
                  </div>
                  <div className="creations-kpi">
                    <span className="creations-kpi-val">{publishedCount}</span>
                    <span className="creations-kpi-label">{t.kpiPublished}</span>
                  </div>
                </div>
              )}
              {runsList.length === 0 ? (
                <div className="empty-state">
                  <p className="muted">Aucun contenu pour l’instant. Lancez une première veille : vos brouillons sourcés apparaîtront ici.</p>
                  <div className="actions">
                    <button type="button" className="btn" disabled={busy} onClick={launch}>Lancer ma première veille</button>
                  </div>
                </div>
              ) : (
                <ul className="runs" style={{ marginTop: 12 }}>
                  {runsList.map((r: any) => {
                    const [label, tone] = STATUS[r.status] || [r.status, ''];
                    const fmtLabel = r.format ? (FORMAT_LABELS[r.format] || r.format) : '';
                    return (
                      <li key={r.id} className="run-row-item">
                        <Link href={'/run/' + r.id} className="run-row-link">
                          <span className="run-row-text">
                            <span className="run-row-title">
                              {r.title || (r.trigger === 'scheduled' ? 'Veille planifiée' : 'Veille manuelle')}
                            </span>
                            <span className="fine muted">
                              {new Date(r.created_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}
                              {fmtLabel ? ` · ${fmtLabel}` : ''}
                            </span>
                          </span>
                          <span className="run-row-right">
                            <span className={'badge ' + tone}>{label}</span>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="run-row-chevron">
                              <path d="M9 18l6-6-6-6" />
                            </svg>
                          </span>
                        </Link>
                        <button
                          type="button"
                          className="run-row-del"
                          disabled={busy}
                          onClick={removeRun(r.id)}
                          aria-label="Supprimer ce lancement"
                          title="Supprimer ce lancement"
                        >
                          <SvgIcon name="trash" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <aside className="carnet-side" aria-label="Paramètres du profil et connexions">
            <section className="card" aria-labelledby="profile-title">
              <h2 id="profile-title" className="carnet-sec-title"><SvgIcon name="sliders" /><span>{t.carnetProfileTitle}</span></h2>
              <dl className="facts" style={{ marginTop: 14 }}>
                <dt>Secteur</dt><dd>{p.industry || 'À préciser'}</dd>
                <dt>Langue</dt><dd>{displayLang}</dd>
                <dt>Rythme</dt><dd>{isRecurring ? `${scheduleSummary} (${data.watch_active ? 'actif' : 'en pause'})` : 'À la demande'}</dd>
              </dl>
              {tags.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <p className="fine muted" style={{ marginBottom: 8 }}>Sujets suivis</p>
                  <div className="tag-list">
                    {tags.map((tag) => <span key={tag} className="tag-chip">{tag}</span>)}
                  </div>
                </div>
              )}
              <div className="actions carnet-stack-actions">
                <Link className="btn ghost" href="/generer?edit=1">Modifier mon profil de veille</Link>
                <Link className="btn ghost" href="/bienvenue?modifier=1">Modifier mon profil éditorial</Link>
              </div>
            </section>

            <section className="card" aria-labelledby="conn-title">
              <div className="card-head-row">
                <h2 id="conn-title" className="carnet-sec-title"><LinkedInLogo size={20} /><span>{t.carnetConnTitle}</span></h2>
                <span className={'badge ' + (data.linkedin.connected ? 'ok' : '')}>{data.linkedin.connected ? 'Connecté' : 'Non connecté'}</span>
              </div>
              {data.linkedin.connected ? (
                <>
                  <p className="small" style={{ marginTop: 10 }}>Compte LinkedIn : <strong>{data.linkedin.name || 'Connecté'}</strong>. Chaque publication exige votre clic après validation.</p>
                  <div className="actions"><button type="button" className="btn ghost" disabled={busy} onClick={unlink}>Déconnecter</button></div>
                </>
              ) : (
                <>
                  <p className="small muted" style={{ marginTop: 10 }}>Connectez votre compte LinkedIn pour publier vos contenus validés en un clic.</p>
                  <div className="actions"><button type="button" className="btn" disabled={busy} onClick={linkedin}><LinkedInLogo size={18} /><span>Connecter LinkedIn</span></button></div>
                </>
              )}
            </section>
          </aside>
        </div>

        <section className="card danger-zone carnet-bottom-card" aria-labelledby="data-title">
          <div className="carnet-bottom-row">
            <div style={{ minWidth: 0 }}>
              <h2 id="data-title" className="carnet-sec-title"><SvgIcon name="shield" /><span>{t.carnetDataTitle}</span></h2>
              <p className="small muted" style={{ marginTop: 6 }}>
                Vos contenus sont effacés après 30 jours. Vous pouvez tout télécharger ou tout supprimer immédiatement. <Link href="/confidentialite">En savoir plus</Link>
              </p>
            </div>
            <div className="carnet-bottom-actions">
              <button type="button" className="btn ghost" disabled={busy} onClick={exportData}><SvgIcon name="download" /><span>Télécharger mes données</span></button>
              <button type="button" className="btn danger" disabled={busy} onClick={wipe}><SvgIcon name="trash" /><span>Supprimer mon profil</span></button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
