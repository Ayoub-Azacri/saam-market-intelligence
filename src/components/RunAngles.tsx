'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiFailure } from '@/lib/client';
import { FORMAT_LABELS, FORMATS } from '@/lib/settings';
import { ErrorBox } from './ErrorBox';
import { useLocale } from './LocaleProvider';
import { PostPreviewCard } from './PostPreviewCard';
import { Steps } from './Steps';
import { FormatThumb, StudioIcon } from './StudioFormatThumb';
import { VoiceInputButton } from './VoiceInputButton';

export const LANG_LABEL: Record<string, string> = {
  French: 'Français',
  English: 'Anglais',
  German: 'Allemand',
  Italian: 'Italien',
  Spanish: 'Espagnol',
  Other: 'Autre',
};

const SHORT_FORMAT: Record<string, string> = {
  'LinkedIn post': 'Post texte',
  'LinkedIn post + image': 'Post avec image',
  'LinkedIn carousel': 'Carrousel',
  'Blog article': 'Article de blog',
  'Newsletter': 'Newsletter',
  'One-pager PDF': 'Fiche PDF',
};

const PREVIEW_LABEL: Record<string, string> = {
  'LinkedIn post': 'LinkedIn · Texte',
  'LinkedIn post + image': 'LinkedIn · Image',
  'LinkedIn carousel': 'LinkedIn · Carrousel',
  'Blog article': 'Article de blog',
  'Newsletter': 'Newsletter',
  'One-pager PDF': 'Fiche PDF · 1 page',
};

const ANGLE_ICONS = ['compass', 'pen', 'grid'] as const;

export function RunAngles({ run, onDone }: { run: any; onDone: () => void }) {
  const router = useRouter();
  const { t } = useLocale();
  const sl = run.shortlist;
  const angles: any[] = sl.angles || [];
  const stories: any[] = sl.stories || [];
  const rec = sl.formatRecommendation?.format;
  const defaultFormat = rec && (FORMATS as readonly string[]).includes(rec) ? rec : 'LinkedIn post';

  const shortFormatLabel: Record<string, string> = {
    'LinkedIn post': t.stFmtPost,
    'LinkedIn post + image': t.stFmtPostImg,
    'LinkedIn carousel': t.stFmtCarousel,
    'Blog article': t.stFmtBlog,
    'Newsletter': t.stFmtNews,
    'One-pager PDF': t.stFmtPdf,
  };

  const [angle, setAngle] = useState<string>(angles[0]?.label || '');
  const [format, setFormat] = useState<string>(defaultFormat);
  const [slideIdx, setSlideIdx] = useState(0);
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>(run.message ? [run.message] : []);

  const chosen = angles.find((a: any) => a.label === angle) || angles[0];
  const doubtful = chosen?.articleRefs?.some((r: any) => r.dateStatus === 'doubtful');
  const primaryStory = stories.find((s: any) => chosen?.articleRefs?.some((r: any) => r.articleId === s.articleId)) || stories[0];
  const company = run.startup_name || 'Votre entreprise';
  const formatIdx = Math.max(0, (FORMATS as readonly string[]).indexOf(format));

  function cycleFormat(delta: number) {
    const next = FORMATS[(formatIdx + FORMATS.length + delta) % FORMATS.length];
    setFormat(next);
    setSlideIdx(0);
  }

  function resetAll() {
    setAngle(angles[0]?.label || '');
    setFormat(defaultFormat);
    setSlideIdx(0);
    setNote('');
    setConfirmed(false);
    setErrors([]);
  }

  async function go(abort = false) {
    if (!abort && !angle) {
      setErrors(['Choisissez un angle avant de rédiger. Ouvrez la source de chaque angle pour comparer.']);
      return;
    }
    if (abort && !confirm('Arrêter cette veille et la supprimer définitivement ?')) return;
    setBusy(true);
    setErrors([]);
    try {
      await api(`/api/runs/${run.id}/draft`, {
        method: 'POST',
        body: { angle: abort ? 'Abort' : angle, format, note, confirmed },
      });
      if (abort) router.push('/carnet');
      else onDone();
    } catch (e) {
      const f = e as ApiFailure;
      setErrors(f.errors.length ? f.errors : [f.message]);
    } finally {
      setBusy(false);
    }
  }

  const previewSources = useMemo(
    () => (primaryStory ? [{ url: primaryStory.url }] : []),
    [primaryStory],
  );

  const previewSlides = useMemo(
    () => [
      { num: '1 / 3', heading: chosen?.hook || primaryStory?.headline || 'Titre de l’angle', body: chosen?.stance || '' },
      { num: '2 / 3', heading: 'Ce que montre la source', body: primaryStory?.summary || chosen?.stance || '' },
      { num: '3 / 3', heading: 'Votre point de vue', body: note.trim() || 'Ajoutez votre point de vue à gauche pour personnaliser cette diapositive.' },
    ],
    [chosen?.hook, chosen?.stance, primaryStory?.headline, primaryStory?.summary, note],
  );

  return (
    <div className="band parchment">
      <div className="inner studio-wrap">
        <Steps current={1} />
        <h1 className="studio-h1">Quel angle souhaitez-vous partager ?</h1>

        {errors.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <ErrorBox title={errors.length > 1 ? 'Quelques points à corriger' : 'Un point à corriger'} items={errors} />
          </div>
        )}

        {primaryStory && (
          <section className="studio-source" aria-label="Source retenue">
            <div className="studio-source-body">
              <div className="studio-source-meta">
                <span className="studio-fav" aria-hidden="true">{(primaryStory.domain || 'S').slice(0, 1).toUpperCase()}</span>
                <span>{primaryStory.domain}</span>
                {primaryStory.publishedDate && (
                  <span>· {new Date(primaryStory.publishedDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                )}
                <span className={'badge ' + (primaryStory.dateStatus === 'ok' ? 'ok' : 'warn')}>
                  {primaryStory.dateStatus === 'ok' ? 'Date vérifiée' : 'Date à vérifier'}
                </span>
              </div>
              <strong className="studio-source-title">{primaryStory.headline}</strong>
              {primaryStory.summary && <p className="small muted" style={{ marginTop: 4 }}>{primaryStory.summary}</p>}
            </div>
            <a href={primaryStory.url} target="_blank" rel="noopener noreferrer" className="studio-source-link">
              <span>Lire la source</span>
              <StudioIcon name="arrowUpRight" size={16} />
            </a>
          </section>
        )}

        {stories.length > 1 && (
          <details className="studio-more-sources">
            <summary>Voir toutes les actualités retenues ({stories.length})</summary>
            <div className="studio-more-list">
              {stories.map((s: any) => (
                <div key={s.articleId} className="studio-more-item">
                  <div>
                    <strong>{s.headline}</strong>
                    <p className="small muted" style={{ marginTop: 3 }}>{s.summary}</p>
                  </div>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="studio-source-link">
                    <span>{s.domain}</span>
                    <StudioIcon name="arrowUpRight" size={14} />
                  </a>
                </div>
              ))}
            </div>
          </details>
        )}

        <div className="studio-layout">
          <div className="studio-controls">
            <section aria-labelledby="studio-angles-title">
              <h2 id="studio-angles-title" className="studio-h2">Choisissez un angle</h2>
              <div className="studio-angles" role="group" aria-label="Angles proposés">
                {angles.map((a: any, idx: number) => {
                  const selected = angle === a.label;
                  const iconName = ANGLE_ICONS[idx % ANGLE_ICONS.length];
                  return (
                    <button
                      key={a.label}
                      type="button"
                      className="studio-angle-btn"
                      aria-pressed={selected}
                      onClick={() => { setAngle(a.label); setSlideIdx(0); }}
                    >
                      <span className="studio-angle-ico" aria-hidden="true">
                        <StudioIcon name={iconName} size={19} />
                      </span>
                      <span className="studio-angle-text">
                        <strong>{a.hook}</strong>
                        <small>{a.stance}</small>
                      </span>
                      <span className="studio-radio" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
              {doubtful && (
                <label className="check" style={{ marginTop: 12 }}>
                  <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                  <span>J’ai ouvert la source : la date de l’événement (pas seulement celle de l’article) est correcte.</span>
                </label>
              )}
            </section>

            <section aria-labelledby="studio-formats-title" style={{ marginTop: 22 }} data-no-translate="1">
              <h2 id="studio-formats-title" className="studio-h2">{t.stChooseFmt}</h2>
              <div className="studio-formats" role="group" aria-label={t.stChooseFmt}>
                {FORMATS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className="studio-format-btn"
                    aria-pressed={format === f}
                    onClick={() => { setFormat(f); setSlideIdx(0); }}
                  >
                    <FormatThumb format={f} />
                    <span>{shortFormatLabel[f] || SHORT_FORMAT[f] || FORMAT_LABELS[f]}</span>
                  </button>
                ))}
              </div>
              {sl.formatRecommendation && (
                <p className="studio-rec">
                  <StudioIcon name="sparkle" size={16} />
                  <span>
                    <strong>{SHORT_FORMAT[sl.formatRecommendation.format] || FORMAT_LABELS[sl.formatRecommendation.format]} conseillé</strong> : {sl.formatRecommendation.reason}
                  </span>
                </p>
              )}
            </section>

            <section className="studio-field" aria-labelledby="studio-note-label">
              <div className="studio-field-head">
                <label id="studio-note-label" htmlFor="note" style={{ margin: 0 }}>
                  <strong>Votre point de vue</strong> <span className="hint">· Facultatif</span>
                </label>
              </div>
              <div className="textarea-wrap">
                <textarea
                  id="note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={600}
                  rows={3}
                  placeholder="Quelle expérience ou idée souhaitez-vous ajouter ?"
                  aria-describedby="note-help"
                />
                <VoiceInputButton onTranscript={(t) => setNote((prev) => [prev.trim(), t].filter(Boolean).join(' ').slice(0, 600))} />
              </div>
              <p className="help" id="note-help">Sans point de vue, le texte est rédigé du point de vue de {company} sans inventer d’opinion personnelle.</p>

              <div className="studio-cta-row">
                <button type="button" className="btn ghost" disabled={busy} onClick={resetAll}>Réinitialiser</button>
                <button type="button" className="btn studio-primary" disabled={busy} onClick={() => go(false)}>
                  <StudioIcon name="sparkle" size={16} />
                  <span>{busy ? 'Génération…' : 'Générer le brouillon'}</span>
                </button>
              </div>
              <div style={{ marginTop: 10 }}>
                <button type="button" className="link-btn small muted" disabled={busy} onClick={() => go(true)}>
                  Arrêter ici et supprimer
                </button>
              </div>
            </section>
          </div>

          <aside className="studio-preview" aria-label={t.stPreview} data-no-translate="1">
            <div className="studio-preview-top">
              <strong>{t.stPreview} · {shortFormatLabel[format] || PREVIEW_LABEL[format] || FORMAT_LABELS[format]}</strong>
              <div className="studio-preview-nav">
                <button type="button" className="studio-arrow-btn" aria-label="Format précédent" onClick={() => cycleFormat(-1)}>
                  <StudioIcon name="chevronLeft" size={18} />
                </button>
                <button type="button" className="studio-arrow-btn" aria-label="Format suivant" onClick={() => cycleFormat(1)}>
                  <StudioIcon name="chevronRight" size={18} />
                </button>
              </div>
            </div>

            <div className="studio-canvas">
              {(format === 'LinkedIn post' || format === 'LinkedIn post + image' || format === 'LinkedIn carousel') && (
                <PostPreviewCard
                  authorName={company}
                  title={chosen?.hook || primaryStory?.headline || 'Titre de l’angle'}
                  format={format}
                  text={[chosen?.hook, chosen?.stance, note.trim()].filter(Boolean).join('\n\n')}
                  sources={previewSources}
                  slides={previewSlides}
                  showTabs={false}
                  compact
                />
              )}

              {format === 'Blog article' && (
                <article className="studio-paper studio-doc">
                  <p className="studio-doc-kicker">{company} · Article de blog</p>
                  <h3>{chosen?.hook}</h3>
                  <p className="muted small">{chosen?.stance}</p>
                  {note.trim() && <p className="studio-doc-note">{note.trim()}</p>}
                  <p className="fine muted" style={{ marginTop: 14 }}>Source : {primaryStory?.domain || 'Actualité vérifiée'}</p>
                </article>
              )}

              {format === 'Newsletter' && (
                <article className="studio-paper studio-doc">
                  <div className="studio-mail-head">
                    <strong>La Lettre</strong>
                    <span className="fine muted">{company}</span>
                  </div>
                  <div className="studio-mail-lead">
                    <h3>{chosen?.hook}</h3>
                    <p className="small">{chosen?.stance}</p>
                  </div>
                  {note.trim() && <p className="small" style={{ marginTop: 12 }}>{note.trim()}</p>}
                  <p className="fine muted" style={{ marginTop: 14 }}>Rédigé avec l’aide d’une IA, relu et validé par {company}.</p>
                </article>
              )}

              {format === 'One-pager PDF' && (
                <article className="studio-paper studio-pdf">
                  <p className="studio-doc-kicker">{company} / Fiche pratique</p>
                  <h3>{chosen?.hook}</h3>
                  <div className="studio-pdf-box">
                    <p className="fine" style={{ fontWeight: 700, color: '#6b3fd4' }}>{t.stSynthesis}</p>
                    <p className="small" style={{ marginTop: 4 }}>{chosen?.stance}</p>
                  </div>
                  {note.trim() && (
                    <div className="studio-pdf-box">
                      <p className="fine" style={{ fontWeight: 700, color: '#6b3fd4' }}>Point de vue</p>
                      <p className="small" style={{ marginTop: 4 }}>{note.trim()}</p>
                    </div>
                  )}
                  <p className="fine muted" style={{ marginTop: 'auto', paddingTop: 12 }}>Source : {primaryStory?.domain || 'Actualité vérifiée'} · Page 1 / 1</p>
                </article>
              )}
            </div>

            <p className="fine muted studio-preview-foot">Aperçu indicatif · Vérifiez la source avant de rédiger.</p>
          </aside>
        </div>
      </div>
    </div>
  );
}
