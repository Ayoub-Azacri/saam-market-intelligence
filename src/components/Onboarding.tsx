'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from './Icon';
import { ErrorBox } from './ErrorBox';
import { useLocale } from './LocaleProvider';
import { VoiceInputButton } from './VoiceInputButton';
import { api, ApiFailure, newCarnetCode, store } from '@/lib/client';
import { fieldFor, FIELD_IDS, type FieldKey } from '@/lib/field-errors';
import { DAYS, DURATIONS, FREQUENCIES, HOURS, LANGUAGES, MONTH_DAYS, TONES } from '@/lib/settings';
import { computeEndDateIso, formatEndDateFr } from '@/lib/schedule';

type Form = Record<string, string>;
const EMPTY: Form = { startup: '', pitch: '', website: '', social: '', industry: '', keywords: '', topics: '', language: 'Français', customLanguage: '', tone: 'Clair et professionnel', frequency: 'Une seule fois', onceMode: 'now', onceDate: '', day1: 'Lundi', day2: 'Jeudi', customDays: '1,3,5', hour: '09:00', hour1: '09:00', hour2: '09:00', dayOfMonth: '1', durationMonths: '0' };

export type ControllerInfo = { name: string; email: string; complete: boolean };

function matchToneLabel(raw?: string) {
  if (!raw) return 'Clair et professionnel';
  if (Object.hasOwn(TONES, raw)) return raw;
  return Object.keys(TONES).find((k) => TONES[k] === raw) || 'Clair et professionnel';
}

export default function Onboarding({ edit, prefill, controller, retentionDays }: { edit: boolean; prefill?: { startup: string; pitch: string; tone?: string }; controller: ControllerInfo; retentionDays: number }) {
  const { t } = useLocale();
  const router = useRouter();
  const langLabel = (k: string) => ({ Français: t.langFr, Anglais: t.langEn, Allemand: t.langDe, Italien: t.langIt, Espagnol: t.langEs, Autre: t.langOther }[k] || k);
  const toneLabelFor = (k: string) => ({ 'Clair et professionnel': t.toneClear, Conversationnel: t.toneConv, Pédagogique: t.toneEdu, 'Expert et analytique': t.toneExpert, Énergique: t.toneEnergy }[k] || k);
  const freqLabelFor = (k: string) => ({ 'Une seule fois': t.freqOnce, 'Une fois par semaine': t.freqWeekly, 'Deux fois par semaine': t.freqTwice, 'Une fois par mois': t.freqMonthly, Personnalisée: t.freqCustom }[k] || k);
  const hasPrefill = Boolean(prefill?.startup && prefill?.pitch);
  const [mode, setMode] = useState<'launch' | 'edit' | 'setup'>(edit ? 'edit' : hasPrefill ? 'launch' : 'setup');
  const [form, setForm] = useState<Form>(() => ({ ...EMPTY, startup: prefill?.startup || '', pitch: prefill?.pitch || '', tone: matchToneLabel(prefill?.tone) }));
  const [code, setCode] = useState('');
  const [carnetLoaded, setCarnetLoaded] = useState(false);
  const [notices, setNotices] = useState<string[]>([]);
  const [consulted, setConsulted] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const byField = useMemo(() => {
    const m: Partial<Record<FieldKey, string[]>> = {};
    for (const e of errors) (m[fieldFor(e)] ||= []).push(e);
    return m;
  }, [errors]);
  const fe = (k: FieldKey) => byField[k]?.[0];
  const err = (k: FieldKey) => fe(k) ? { 'aria-invalid': true as const, 'aria-describedby': `err-${k}` } : {};
  const FieldError = ({ k }: { k: FieldKey }) => fe(k) ? <p className="field-error" id={`err-${k}`}><Icon name="error" size={16} />{fe(k)}</p> : null;

  useEffect(() => {
    const existing = store.carnet();
    setCode(existing || newCarnetCode());
    if (existing) {
      api('/api/carnet').then((c) => {
        const p = c.profile;
        const schedDays: number[] = p.schedule?.days || c.schedule_days || [1, 4];
        const schedTimes: string[] = p.schedule?.times || [p.schedule?.time || c.schedule_time || '09:00', p.schedule?.time || c.schedule_time || '09:00'];
        setForm((f) => ({
          ...f,
          startup: p.startup_name || f.startup,
          pitch: p.positioning || f.pitch,
          industry: p.industry || '',
          keywords: (p.keywords || []).join(', '),
          topics: p.topics || '',
          website: (p.public_links || [])[0] || '',
          social: (p.public_links || []).slice(1).join(' '),
          language: p.language_choice ? Object.keys(LANGUAGES).find((k) => LANGUAGES[k] === p.language_choice) || 'Français' : 'Français',
          tone: matchToneLabel(p.tone),
          frequency: Object.keys(FREQUENCIES).find((k) => FREQUENCIES[k] === p.frequency) || 'Une seule fois',
          onceMode: p.frequency === 'Run once' && p.schedule?.onceDate ? 'scheduled' : 'now',
          onceDate: p.schedule?.onceDate || '',
          day1: DAYS[(schedDays[0] || 1) - 1] || 'Lundi',
          day2: DAYS[(schedDays[1] || 4) - 1] || 'Jeudi',
          customDays: schedDays.length ? schedDays.join(',') : '1,3,5',
          hour: schedTimes[0] || '09:00',
          hour1: schedTimes[0] || '09:00',
          hour2: schedTimes[1] || schedTimes[0] || '09:00',
          dayOfMonth: String(p.schedule?.dayOfMonth || 1),
          durationMonths: String(p.schedule?.durationMonths || 0),
        }));
        setCarnetLoaded(true);
        if (!edit) setMode('launch');
      }).catch(() => {
        if (edit && !hasPrefill) setMode('setup');
      });
    }
  }, [edit, hasPrefill]);

  const focusField = (message: string) => { const id = FIELD_IDS[fieldFor(message)]; if (!id) return; const el = document.getElementById(id) || document.getElementById(id + '2'); el?.focus(); };

  async function analyse(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setBusyLabel('Analyse en cours…'); setErrors([]);
    try {
      const s = await api('/api/suggest', { method: 'POST', body: { startup: form.startup, pitch: form.pitch, website: form.website, social: form.social } });
      setForm((f) => ({ ...f, startup: s.startup || f.startup, pitch: s.pitch || f.pitch, industry: s.industry, keywords: s.keywords, topics: s.topics }));
      setNotices(s.notices || []); setConsulted(s.consulted || []); setMode('edit');
    } catch (e2) { setErrors([(e2 as ApiFailure).message]); } finally { setBusy(false); setBusyLabel(''); }
  }

  async function save(launch: boolean) {
    setBusy(true); setBusyLabel(launch ? 'Préparation de votre veille…' : 'Enregistrement…'); setErrors([]);
    try {
      let payload: Form = { ...form, hour: form.hour1 };
      // Si l'utilisateur vient de l'onboarding sans profil de veille enrichi, on complète secteur/mots-clés automatiquement sans écran intermédiaire.
      if (!carnetLoaded && (!payload.industry.trim() || !payload.keywords.trim() || !payload.topics.trim())) {
        const s = await api('/api/suggest', { method: 'POST', body: { startup: payload.startup, pitch: payload.pitch, website: payload.website, social: payload.social } });
        payload = {
          ...payload,
          startup: s.startup || payload.startup,
          pitch: s.pitch || payload.pitch,
          industry: payload.industry.trim() || s.industry || 'Services B2B',
          keywords: payload.keywords.trim() || s.keywords || payload.startup,
          topics: payload.topics.trim() || s.topics || payload.pitch.slice(0, 120),
        };
        setForm(payload);
      }
      const c = (code || newCarnetCode()).trim().toLowerCase();
      await api('/api/carnet', { method: 'POST', carnet: c, body: payload });
      store.setCarnet(c);
      setCarnetLoaded(true);
      if (launch) {
        const r = await api('/api/runs', { method: 'POST', carnet: c, body: {} });
        router.push('/run/' + r.id);
      } else {
        router.push('/carnet');
      }
    } catch (e2) {
      const f = e2 as ApiFailure;
      setErrors(f.errors.length ? f.errors : [f.message]);
    } finally {
      setBusy(false); setBusyLabel('');
    }
  }

  const summary = errors.length > 0
    ? <ErrorBox title={errors.length > 1 ? `${errors.length} points à corriger avant de continuer` : 'Un point à corriger avant de continuer'} items={errors} onItemClick={focusField}>
        {errors.length > 0 && <p className="small" style={{ marginTop: 8 }}>Ce que vous avez saisi est conservé.</p>}
      </ErrorBox>
    : null;

  return (
    <section id="entreprise" aria-labelledby="onboarding-title" tabIndex={-1}>
      {summary}

      {mode === 'launch' && (
        <div className="card">
          <div className="card-head-row">
            <h2 id="onboarding-title" tabIndex={-1} ref={heading}>Lancer une veille</h2>
            <button type="button" className="link-btn small" onClick={() => setMode('edit')}>Modifier les réglages du profil</button>
          </div>
          <p className="muted" style={{ marginTop: 6 }}>Votre profil est déjà prêt. Lancez la recherche d’actualités ou ajustez votre planning ci-dessous.</p>
          <dl className="facts" style={{ marginTop: 16 }}>
            <dt>Entreprise</dt><dd><strong>{form.startup}</strong></dd>
            <dt>Secteur</dt><dd>{form.industry || 'À préciser dans les réglages'}</dd>
            <dt>Sujets suivis</dt><dd>{form.topics || 'À préciser dans les réglages'}</dd>
          </dl>
          <div className="row" style={{ marginTop: 14 }}>
            <div><label htmlFor="language-launch" data-no-translate="1">{t.genLang}</label><select id="language-launch" data-no-translate="1" value={form.language} onChange={(e) => set('language', e.target.value)} {...err('language')}>{Object.keys(LANGUAGES).map((l) => <option key={l} value={l}>{langLabel(l)}</option>)}</select><FieldError k="language" /></div>
            {form.language === 'Autre' && <div><label htmlFor="custom-launch">Autre langue</label><input id="custom-launch" value={form.customLanguage} onChange={(e) => set('customLanguage', e.target.value)} /></div>}
            <div><label htmlFor="frequency-launch" data-no-translate="1">{t.formFreq}</label><select id="frequency-launch" data-no-translate="1" value={form.frequency} onChange={(e) => set('frequency', e.target.value)} {...err('schedule')}>{Object.keys(FREQUENCIES).map((freqLabel) => <option key={freqLabel} value={freqLabel}>{freqLabelFor(freqLabel)}</option>)}</select></div>
          </div>
          <ScheduleControls form={form} set={set} suffix="launch" />
          <FieldError k="schedule" />
          <div className="actions">
            <button className="btn" disabled={busy} onClick={() => save(true)}>{busy ? busyLabel : 'Lancer la veille maintenant'}{!busy && <Icon name="arrow" size={17} />}</button>
            <button className="btn ghost" disabled={busy} onClick={() => save(false)}>Enregistrer le planning</button>
          </div>
          <p className="fine muted" style={{ marginTop: 12 }}>L’agent cherche des actualités des 30 derniers jours et vous propose 1 à 3 angles sourcés. Rien n’est publié sans votre validation.</p>
        </div>
      )}

      {mode === 'setup' && (
        <form className="card" onSubmit={analyse} noValidate>
          <h2 id="onboarding-title" tabIndex={-1} ref={heading}>Présentez votre entreprise</h2>
          <p className="muted" style={{ marginTop: 6 }}>Un nom et une phrase suffisent. Le plus utile : qui sont vos clients et quel problème vous leur évitez.</p>
          <label htmlFor="startup">Nom de l’entreprise <span className="required-star" aria-hidden="true">*</span></label>
          <input id="startup" value={form.startup} onChange={(e) => set('startup', e.target.value)} maxLength={100} placeholder="Ex. FactuFacile" required {...err('startup')} />
          <FieldError k="startup" />
          <label htmlFor="pitch">Pitch en une phrase <span className="required-star" aria-hidden="true">*</span> <span className="hint">vos clients et leur problème</span></label>
          <div className="textarea-wrap">
            <textarea id="pitch" value={form.pitch} onChange={(e) => set('pitch', e.target.value)} maxLength={320} placeholder="Ex. Nous aidons les artisans à envoyer leurs factures électroniques sans erreur." aria-describedby="pitch-help" required {...err('pitch')} />
            <VoiceInputButton onTranscript={(t) => set('pitch', [form.pitch.trim(), t].filter(Boolean).join(' ').slice(0, 320))} />
          </div>
          <p className="help" id="pitch-help">Décrivez l’entreprise, pas des personnes. Évitez les noms, les e-mails et toute donnée sensible.</p>
          <FieldError k="pitch" />
          <div className="row">
            <div><label htmlFor="website">Site web <span className="hint">(facultatif)</span></label><input id="website" value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="exemple.fr" inputMode="url" autoComplete="off" {...err('links')} /></div>
            <div><label htmlFor="company-links">Pages de réseaux sociaux <span className="hint">(facultatif)</span></label><input id="company-links" value={form.social} onChange={(e) => set('social', e.target.value)} placeholder="linkedin.com/company/…" autoComplete="off" /></div>
          </div>
          <p className="help">Pages d’entreprise seulement, pas de profils personnels.</p>
          <FieldError k="links" />

          <div className="alert" style={{ background: 'var(--parchment)', borderColor: 'var(--hairline)' }} role="note" aria-labelledby="notice-title">
            <strong id="notice-title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Icon name="info" size={18} />Ce que nous faisons de ces informations</strong>
            <ul className="small">
              <li><strong style={{ display: 'inline' }}>Pourquoi :</strong> chercher des actualités pour vos clients et rédiger un brouillon que vous validez.</li>
              <li><strong style={{ display: 'inline' }}>Qui les reçoit :</strong> des services de recherche et d’IA (Tavily, Jina, Groq), dont certains sont situés hors de l’Union européenne, notamment aux États-Unis.</li>
              <li><strong style={{ display: 'inline' }}>Combien de temps :</strong> vos contenus sont effacés au bout de 30 jours, votre profil après {retentionDays} jours sans utilisation.</li>
              <li><strong style={{ display: 'inline' }}>Vos droits :</strong> télécharger ou supprimer vos données à tout moment depuis « Mon profil »{controller.complete ? <>, ou écrire à {controller.name} : <a href={'mailto:' + controller.email}>{controller.email}</a></> : null}.</li>
            </ul>
            <p className="small" style={{ marginTop: 8 }}><Link href="/confidentialite">Lire la page de confidentialité</Link></p>
          </div>
          <div className="actions"><button className="btn" disabled={busy}>{busy ? busyLabel : 'Analyser mon entreprise'}{!busy && <Icon name="arrow" size={17} />}</button></div>
          <p className="fine muted" style={{ marginTop: 12 }}>En cliquant, vous envoyez ces informations aux services listés ci-dessus. Rien n’est publié.</p>
        </form>
      )}

      {mode === 'edit' && (
        <div className="card">
          <h2 id="onboarding-title" tabIndex={-1} ref={heading} data-no-translate="1">{t.genEditTitle}</h2>
          <p className="muted" style={{ marginTop: 6 }} data-no-translate="1">{t.genEditSub}</p>
          {notices.length > 0 && <ErrorBox tone="warn" title="À vérifier avant de lancer" items={notices} focusOnShow={false} />}
          {consulted.length > 0 && <p className="small muted" style={{ marginTop: 12 }}>Pages lues : {consulted.map((u, i) => <span key={u}>{i > 0 && ' · '}<a href={u} target="_blank" rel="noopener noreferrer">{u.replace(/^https?:\/\//, '')}</a></span>)}</p>}
          <label htmlFor="startup2" data-no-translate="1">{t.genCompany} <span className="required-star" aria-hidden="true">*</span></label><input id="startup2" value={form.startup} onChange={(e) => set('startup', e.target.value)} required {...err('startup')} /><FieldError k="startup" />
          <label htmlFor="pitch2" data-no-translate="1">{t.genPitch} <span className="required-star" aria-hidden="true">*</span></label>
          <div className="textarea-wrap">
            <textarea id="pitch2" value={form.pitch} onChange={(e) => set('pitch', e.target.value)} required {...err('pitch')} />
            <VoiceInputButton onTranscript={(t) => set('pitch', [form.pitch.trim(), t].filter(Boolean).join(' ').slice(0, 320))} />
          </div>
          <FieldError k="pitch" />
          <label htmlFor="industry2" data-no-translate="1">{t.genIndustry} <span className="required-star" aria-hidden="true">*</span></label><input id="industry2" value={form.industry} onChange={(e) => set('industry', e.target.value)} placeholder="Ex. Formation en ligne" required {...err('industry')} /><FieldError k="industry" />
          <div className="row">
            <div><label htmlFor="keywords2" data-no-translate="1">{t.genKeywords} <span className="required-star" aria-hidden="true">*</span> <span className="hint">{t.genCommaSep}</span></label><input id="keywords2" value={form.keywords} onChange={(e) => set('keywords', e.target.value)} required {...err('keywords')} /><FieldError k="keywords" /></div>
            <div><label htmlFor="topics2" data-no-translate="1">{t.genTopics} <span className="required-star" aria-hidden="true">*</span></label><input id="topics2" value={form.topics} onChange={(e) => set('topics', e.target.value)} placeholder="Ex. nouvelles pratiques, annonces" required {...err('topics')} /><FieldError k="topics" /></div>
          </div>
          <div className="row">
            <div><label htmlFor="website2" data-no-translate="1">{t.genWebsite} <span className="hint">{t.genOptional}</span></label><input id="website2" value={form.website} onChange={(e) => set('website', e.target.value)} {...err('links')} /></div>
            <div><label htmlFor="company-links-2" data-no-translate="1">{t.genSocial} <span className="hint">{t.genOptional}</span></label><input id="company-links-2" value={form.social} onChange={(e) => set('social', e.target.value)} placeholder="linkedin.com/company/…" autoComplete="off" /></div>
          </div>
          <FieldError k="links" />
          <div className="row">
            <div><label htmlFor="language2" data-no-translate="1">{t.genLang}</label><select id="language2" data-no-translate="1" value={form.language} onChange={(e) => set('language', e.target.value)} {...err('language')}>{Object.keys(LANGUAGES).map((l) => <option key={l} value={l}>{langLabel(l)}</option>)}</select><FieldError k="language" /></div>
            {form.language === 'Autre' && <div><label htmlFor="custom2">Autre langue</label><input id="custom2" value={form.customLanguage} onChange={(e) => set('customLanguage', e.target.value)} /></div>}
            <div><label htmlFor="tone2" data-no-translate="1">{t.formTone}</label><select id="tone2" data-no-translate="1" value={form.tone} onChange={(e) => set('tone', e.target.value)} {...err('tone')}>{Object.keys(TONES).map((toneLabel) => <option key={toneLabel} value={toneLabel}>{toneLabelFor(toneLabel)}</option>)}</select></div>
          </div>
          <div className="row">
            <div><label htmlFor="frequency2" data-no-translate="1">{t.formFreq}</label><select id="frequency2" data-no-translate="1" value={form.frequency} onChange={(e) => set('frequency', e.target.value)} {...err('schedule')}>{Object.keys(FREQUENCIES).map((freqLabel) => <option key={freqLabel} value={freqLabel}>{freqLabelFor(freqLabel)}</option>)}</select></div>
          </div>
          <ScheduleControls form={form} set={set} suffix="edit" />
          <FieldError k="schedule" />
          <div className="actions">
            {form.frequency === 'Une seule fois' && form.onceMode === 'scheduled' ? (
              <button className="btn" disabled={busy} onClick={() => save(false)} data-no-translate="1">{busy ? busyLabel : t.onceSavePlan}</button>
            ) : (
              <>
                <button className="btn" disabled={busy} onClick={() => save(true)} data-no-translate="1">{busy ? busyLabel : t.formSaveLaunch}</button>
                <button className="btn ghost" disabled={busy} onClick={() => save(false)} data-no-translate="1">{t.formSaveOnly}</button>
              </>
            )}
            {!edit && (carnetLoaded || hasPrefill) && <button className="btn ghost" disabled={busy} onClick={() => setMode('launch')} data-no-translate="1">{t.formBack}</button>}
          </div>
        </div>
      )}
    </section>
  );
}

function ScheduleControls({ form, set, suffix }: { form: Form; set: (k: string, v: string) => void; suffix: string }) {
  const { t } = useLocale();
  const freq = form.frequency;
  const todayIso = new Date().toISOString().slice(0, 10);

  if (freq === 'Une seule fois') {
    const scheduled = form.onceMode === 'scheduled';
    return (
      <div style={{ marginTop: 12 }} data-no-translate="1">
        <div className="pill-row" role="group" aria-label="Moment du lancement">
          <button
            type="button"
            className={`pill-choice${!scheduled ? ' active' : ''}`}
            aria-pressed={!scheduled}
            onClick={() => set('onceMode', 'now')}
          >
            {t.onceNow}
          </button>
          <button
            type="button"
            className={`pill-choice${scheduled ? ' active' : ''}`}
            aria-pressed={scheduled}
            onClick={() => {
              set('onceMode', 'scheduled');
              if (!form.onceDate) set('onceDate', todayIso);
            }}
          >
            {t.onceLater}
          </button>
        </div>
        {scheduled && (
          <div className="custom-sched-box" style={{ marginTop: 10 }}>
            <div className="row" style={{ marginTop: 0 }}>
              <div>
                <label htmlFor={`once-date-${suffix}`}>{t.onceDateLabel}</label>
                <input
                  id={`once-date-${suffix}`}
                  type="date"
                  min={todayIso}
                  value={form.onceDate || todayIso}
                  onChange={(e) => set('onceDate', e.target.value)}
                />
              </div>
              <div>
                <label htmlFor={`hour1-${suffix}`}>{t.formTimeParis}</label>
                <select id={`hour1-${suffix}`} value={form.hour1} onChange={(e) => set('hour1', e.target.value)}>
                  {HOURS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const dayShorts = [t.dayMon, t.dayTue, t.dayWed, t.dayThu, t.dayFri, t.daySat, t.daySun];
  const dayFulls = [t.dayFull1, t.dayFull2, t.dayFull3, t.dayFull4, t.dayFull5, t.dayFull6, t.dayFull7];
  const durLabel = (val: string) => (val === '0' ? t.genContinuous : `${val} ${t.genMonthUnit}`);

  const dur = parseInt(form.durationMonths || '0', 10) || 0;
  const endDateIso = dur > 0 ? computeEndDateIso(dur) : '';
  const endDateFr = endDateIso ? formatEndDateFr(endDateIso) : '';

  return (
    <>
      {freq === 'Une fois par semaine' && (
        <div className="row" data-no-translate="1">
          <div><label htmlFor={`day1-${suffix}`}>{t.genWatchDay}</label><select id={`day1-${suffix}`} value={form.day1} onChange={(e) => set('day1', e.target.value)}>{DAYS.map((d, i) => <option key={d} value={d}>{dayFulls[i]}</option>)}</select></div>
          <div><label htmlFor={`hour1-${suffix}`}>{t.formTimeParis}</label><select id={`hour1-${suffix}`} value={form.hour1} onChange={(e) => set('hour1', e.target.value)}>{HOURS.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
        </div>
      )}
      {freq === 'Deux fois par semaine' && (
        <div data-no-translate="1">
          <div className="row">
            <div><label htmlFor={`day1-${suffix}`}>{t.genDay1}</label><select id={`day1-${suffix}`} value={form.day1} onChange={(e) => set('day1', e.target.value)}>{DAYS.map((d, i) => <option key={d} value={d}>{dayFulls[i]}</option>)}</select></div>
            <div><label htmlFor={`hour1-${suffix}`}>{t.genHour1}</label><select id={`hour1-${suffix}`} value={form.hour1} onChange={(e) => set('hour1', e.target.value)}>{HOURS.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
          </div>
          <div className="row">
            <div><label htmlFor={`day2-${suffix}`}>{t.genDay2}</label><select id={`day2-${suffix}`} value={form.day2} onChange={(e) => set('day2', e.target.value)}>{DAYS.map((d, i) => <option key={d} value={d}>{dayFulls[i]}</option>)}</select></div>
            <div><label htmlFor={`hour2-${suffix}`}>{t.genHour2}</label><select id={`hour2-${suffix}`} value={form.hour2} onChange={(e) => set('hour2', e.target.value)}>{HOURS.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
          </div>
        </div>
      )}
      {freq === 'Une fois par mois' && (
        <div className="row" data-no-translate="1">
          <div><label htmlFor={`dom-${suffix}`}>{t.genMonthDay}</label><select id={`dom-${suffix}`} value={form.dayOfMonth || '1'} onChange={(e) => set('dayOfMonth', e.target.value)}>{MONTH_DAYS.map((d) => <option key={d} value={d}>{d === '1' ? t.genFirstOfMonth : d}</option>)}</select></div>
          <div><label htmlFor={`hour1-${suffix}`}>{t.formTimeParis}</label><select id={`hour1-${suffix}`} value={form.hour1} onChange={(e) => set('hour1', e.target.value)}>{HOURS.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
        </div>
      )}
      {freq === 'Personnalisée' && (() => {
        const selectedDays = (form.customDays || '')
          .split(',')
          .map((s) => parseInt(s.trim(), 10))
          .filter((n) => Number.isFinite(n) && n >= 1 && n <= 7);
        const toggleDay = (dayNum: number) => {
          const next = selectedDays.includes(dayNum)
            ? selectedDays.filter((d) => d !== dayNum)
            : [...selectedDays, dayNum].sort((a, b) => a - b);
          set('customDays', next.join(','));
        };
        const normKey = selectedDays.join(',');
        const summaryDays = selectedDays.length === 7
          ? t.presetDaily
          : selectedDays.map((d) => dayShorts[d - 1]).join(', ');
        return (
          <div className="custom-sched-box">
            <div className="custom-sched-head" data-no-translate="1">
              <label style={{ margin: 0 }}>{t.formCustomDays}</label>
              <span className={`custom-sched-count${selectedDays.length === 0 ? ' empty' : ''}`}>
                {selectedDays.length} {t.formTimesWeek}
              </span>
            </div>
            <div className="day-pill-grid" role="group" aria-label={t.formCustomDays} data-no-translate="1">
              {dayShorts.map((shortLabel, idx) => {
                const dayNum = idx + 1;
                const active = selectedDays.includes(dayNum);
                return (
                  <button
                    key={DAYS[idx]}
                    type="button"
                    className={`day-pill${active ? ' active' : ''}`}
                    aria-pressed={active}
                    onClick={() => toggleDay(dayNum)}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>
            <div className="preset-row" data-no-translate="1">
              <button type="button" className={`preset-chip${normKey === '1,3,5' ? ' active' : ''}`} onClick={() => set('customDays', '1,3,5')}>{t.preset3x}</button>
              <button type="button" className={`preset-chip${normKey === '1,2,3,4,5' ? ' active' : ''}`} onClick={() => set('customDays', '1,2,3,4,5')}>{t.presetWeekdays}</button>
              <button type="button" className={`preset-chip${normKey === '1,2,3,4,5,6,7' ? ' active' : ''}`} onClick={() => set('customDays', '1,2,3,4,5,6,7')}>{t.presetDaily}</button>
            </div>
            <div className="row" style={{ marginTop: 14 }}>
              <div>
                <label htmlFor={`hour1-${suffix}`} data-no-translate="1">{t.formTimeParis}</label>
                <select id={`hour1-${suffix}`} value={form.hour1} onChange={(e) => set('hour1', e.target.value)}>
                  {HOURS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`dur-${suffix}`} data-no-translate="1">{t.formDuration}</label>
                <select id={`dur-${suffix}`} data-no-translate="1" value={form.durationMonths || '0'} onChange={(e) => set('durationMonths', e.target.value)}>
                  {DURATIONS.map((d) => <option key={d.value} value={d.value}>{durLabel(d.value)}</option>)}
                </select>
              </div>
            </div>
            {selectedDays.length > 0 && (
              <p className="custom-sched-summary" data-no-translate="1">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="17" rx="3" />
                  <path d="M8 2v4M16 2v4M3 10h18" />
                </svg>
                <span>
                  <strong>{summaryDays}</strong> · {form.hour1} (Paris)
                  {endDateFr ? ` · → ${endDateFr}` : ''}
                </span>
              </p>
            )}
          </div>
        );
      })()}
      {freq !== 'Personnalisée' && (
        <div className="row">
          <div>
            <label htmlFor={`dur-${suffix}`} data-no-translate="1">{t.formDuration}</label>
            <select id={`dur-${suffix}`} data-no-translate="1" value={form.durationMonths || '0'} onChange={(e) => set('durationMonths', e.target.value)}>
              {DURATIONS.map((d) => <option key={d.value} value={d.value}>{durLabel(d.value)}</option>)}
            </select>
          </div>
          {endDateFr && (
            <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 10 }}>
              <p className="small muted">Date de fin prévue : <strong>{endDateFr}</strong></p>
            </div>
          )}
        </div>
      )}
    </>
  );
}
