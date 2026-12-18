'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ErrorBox } from '@/components/ErrorBox';
import { useLocale } from '@/components/LocaleProvider';
import { LinkedInSvg } from '@/components/PostPreviewCard';
import { StudioIcon } from '@/components/StudioFormatThumb';
import { api, ApiFailure, store } from '@/lib/client';
import type { AnalyticsSummary } from '@/lib/analytics';

type AnalyticsResponse = AnalyticsSummary & {
  startup_name: string;
  is_demo?: boolean;
  linkedin_connected?: boolean;
};

const PERIODS = [
  { days: 7, label: '7 jours' },
  { days: 30, label: '30 jours' },
  { days: 90, label: '90 jours' },
] as const;

function formatMinutes(min: number | null): string {
  if (min === null) return '—';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const rem = min % 60;
  return rem ? `${h} h ${rem} min` : `${h} h`;
}

export default function AnalyticsPage() {
  const { t } = useLocale();
  const [days, setDays] = useState<7 | 30 | 90>(90);
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'nocode' | 'error'>('loading');
  const [errMsg, setErrMsg] = useState('');

  const load = useCallback(async (period: 7 | 30 | 90) => {
    if (!store.carnet()) {
      setState('nocode');
      return;
    }
    setState('loading');
    setErrMsg('');
    try {
      const res = await api(`/api/analytics?days=${period}`);
      setData(res);
      setState('ready');
    } catch (e) {
      setErrMsg((e as ApiFailure).message || 'Impossible de charger les statistiques.');
      setState('error');
    }
  }, []);

  useEffect(() => {
    load(days);
  }, [days, load]);

  if (state === 'nocode') {
    return (
      <div className="band parchment">
        <div className="inner">
          <h1>Statistiques</h1>
          <p className="lead" style={{ marginTop: 8 }}>Suivez vos contenus générés, validés et publiés, ainsi que vos sources les plus utilisées.</p>
          <section className="card" style={{ marginTop: 22 }}>
            <h2>Aucun profil actif sur ce navigateur</h2>
            <p className="muted" style={{ marginTop: 8 }}>Créez ou ouvrez votre profil de veille pour consulter vos statistiques.</p>
            <div className="actions">
              <Link className="btn" href="/generer">Lancer une veille</Link>
              <Link className="btn ghost" href="/carnet">Mon profil</Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="band parchment">
        <div className="inner narrow stack">
          <h1>Statistiques</h1>
          <ErrorBox title="Le chargement a échoué" items={[errMsg]} />
          <div className="actions">
            <button type="button" className="btn" onClick={() => load(days)}>Réessayer</button>
            <Link className="btn ghost" href="/carnet">Retour à mon profil</Link>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'loading' || !data) {
    return (
      <div className="band parchment" aria-busy="true" aria-label="Chargement des statistiques">
        <div className="inner">
          <div className="skeleton-line" style={{ width: 220, height: 34 }} />
          <div className="analytics-kpi-grid" style={{ marginTop: 22 }}>
            <div className="skeleton-card" style={{ height: 108 }} />
            <div className="skeleton-card" style={{ height: 108 }} />
            <div className="skeleton-card" style={{ height: 108 }} />
            <div className="skeleton-card" style={{ height: 108 }} />
          </div>
          <div className="analytics-two-col" style={{ marginTop: 20 }}>
            <div className="skeleton-card" style={{ height: 260 }} />
            <div className="skeleton-card" style={{ height: 260 }} />
          </div>
        </div>
      </div>
    );
  }

  const maxWeekly = Math.max(1, ...data.weekly.map((w) => Math.max(w.generated, w.validated, w.published)));
  const maxFormat = Math.max(1, ...data.formats.map((f) => f.count));

  return (
    <div className="band parchment">
      <div className="inner">
        {data.is_demo && (
          <div className="demo-account-banner" role="note">
            <strong>Compte démo, données d’exemple</strong>
            <span>Les statistiques ci-dessous illustrent 90 jours d’historique de veille.</span>
          </div>
        )}

        <div className="carnet-head">
          <div>
            <h1>{t.statsTitle}{data.startup_name ? ` · ${data.startup_name}` : ''}</h1>
            <p className="lead" style={{ marginTop: 6 }}>{t.statsLead}</p>
          </div>
          <div className="pill-row" role="group" aria-label="Période d’analyse" style={{ marginTop: 0 }}>
            {PERIODS.map((p) => (
              <button
                key={p.days}
                type="button"
                className={`pill-choice${days === p.days ? ' active' : ''}`}
                aria-pressed={days === p.days}
                onClick={() => setDays(p.days)}
              >
                {p.days === 7 ? t.days7 : p.days === 30 ? t.days30 : t.days90}
              </button>
            ))}
          </div>
        </div>

        <div className="analytics-kpi-grid">
          <div className="card analytics-kpi">
            <span className="fine muted">{t.kpiGenerated}</span>
            <strong className="analytics-kpi-val">{data.totals.generated}</strong>
          </div>
          <div className="card analytics-kpi">
            <span className="fine muted">{t.kpiValidated}</span>
            <strong className="analytics-kpi-val" style={{ color: 'var(--ok)' }}>{data.totals.validated}</strong>
          </div>
          <div className="card analytics-kpi">
            <span className="fine muted">{t.kpiPublished}</span>
            <strong className="analytics-kpi-val" style={{ color: 'var(--accent)' }}>{data.totals.published}</strong>
          </div>
          <div className="card analytics-kpi">
            <span className="fine muted">{t.statsAvgDelay}</span>
            <strong className="analytics-kpi-val">{formatMinutes(data.totals.avgValidationMinutes)}</strong>
          </div>
        </div>

        <div className="analytics-two-col">
          <section className="card" aria-labelledby="weekly-chart-title">
            <div className="card-head-row">
              <h2 id="weekly-chart-title" style={{ fontSize: 19 }}>{t.statsWeekly}</h2>
              <div className="analytics-legend">
                <span><i style={{ background: '#c4b5fd' }} /> Générés</span>
                <span><i style={{ background: '#6b3fd4' }} /> Validés</span>
                <span><i style={{ background: '#18181b' }} /> Publiés</span>
              </div>
            </div>
            {data.weekly.length === 0 ? (
              <p className="muted small" style={{ marginTop: 16 }}>Aucun contenu sur cette période. Lancez une veille pour voir la courbe apparaître.</p>
            ) : (
              <div className="analytics-chart" role="img" aria-label="Graphique hebdomadaire des contenus générés, validés et publiés">
                {data.weekly.slice(-10).map((w) => (
                  <div key={w.weekKey} className="analytics-week-col">
                    <div className="analytics-bars">
                      <span className="analytics-bar gen" style={{ height: `${Math.max(4, Math.round((w.generated / maxWeekly) * 100))}%` }} title={`Générés : ${w.generated}`} />
                      <span className="analytics-bar val" style={{ height: `${Math.max(4, Math.round((w.validated / maxWeekly) * 100))}%` }} title={`Validés : ${w.validated}`} />
                      <span className="analytics-bar pub" style={{ height: `${Math.max(4, Math.round((w.published / maxWeekly) * 100))}%` }} title={`Publiés : ${w.published}`} />
                    </div>
                    <span className="fine muted">{w.label}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card" aria-labelledby="formats-chart-title">
            <h2 id="formats-chart-title" style={{ fontSize: 19 }}>{t.statsFormats}</h2>
            {data.formats.length === 0 ? (
              <p className="muted small" style={{ marginTop: 16 }}>Aucun format enregistré sur cette période.</p>
            ) : (
              <ul className="analytics-hbar-list">
                {data.formats.map((f) => (
                  <li key={f.format}>
                    <div className="analytics-hbar-head">
                      <span>{f.label}</span>
                      <strong>{f.count}</strong>
                    </div>
                    <div className="analytics-hbar-track">
                      <span className="analytics-hbar-fill" style={{ width: `${Math.round((f.count / maxFormat) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="analytics-two-col">
          <section className="card" aria-labelledby="sources-title">
            <h2 id="sources-title" style={{ fontSize: 19 }}>{t.statsSources}</h2>
            {data.topSources.length === 0 ? (
              <p className="muted small" style={{ marginTop: 14 }}>Aucune source enregistrée sur cette période.</p>
            ) : (
              <ul className="analytics-source-list">
                {data.topSources.map((s) => (
                  <li key={s.domain}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="studio-source-link" style={{ minHeight: 36, padding: 0 }}>
                      <span>{s.domain}</span>
                      <StudioIcon name="arrowUpRight" size={14} />
                    </a>
                    <span className="badge">{s.count} {s.count > 1 ? 'citations' : 'citation'}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="stack">
            <section className="card" aria-labelledby="survey-title">
              <h2 id="survey-title" style={{ fontSize: 19 }}>{t.statsSurvey}</h2>
              {data.timeSaved.total === 0 ? (
                <p className="muted small" style={{ marginTop: 12 }}>Aucune réponse enregistrée sur cette période.</p>
              ) : (
                <div className="analytics-survey-row">
                  <div><strong>{data.timeSaved.oui}</strong><span className="fine muted">Oui</span></div>
                  <div><strong>{data.timeSaved.unPeu}</strong><span className="fine muted">Un peu</span></div>
                  <div><strong>{data.timeSaved.non}</strong><span className="fine muted">Non</span></div>
                </div>
              )}
            </section>

            <section className="card" aria-labelledby="li-stats-title">
              <div className="card-head-row">
                <h2 id="li-stats-title" className="carnet-sec-title"><LinkedInSvg size={20} /><span>Statistiques LinkedIn</span></h2>
                <span className="badge">Bientôt</span>
              </div>
              <p className="small muted" style={{ marginTop: 10 }}>
                Les impressions, réactions, commentaires et partages nécessitent l’accès LinkedIn Community Management API. Aucune donnée LinkedIn n’est inventée tant que cette autorisation n’est pas activée.
              </p>
              <div className="actions">
                <Link className="btn ghost small" href="/carnet">Connecter les statistiques LinkedIn</Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
