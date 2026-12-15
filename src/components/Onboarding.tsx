'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from './Icon';
import { ErrorBox } from './ErrorBox';
import { Steps } from './Steps';
import { api, ApiFailure, newCarnetCode, store } from '@/lib/client';
import { fieldFor, FIELD_IDS, type FieldKey } from '@/lib/field-errors';
import { DAYS, FREQUENCIES, HOURS, LANGUAGES, TONES } from '@/lib/settings';

type Form = Record<string, string>;
const EMPTY: Form = { startup: '', pitch: '', website: '', social: '', industry: '', keywords: '', topics: '', language: 'Français', customLanguage: '', tone: 'Clair et professionnel', frequency: 'Une seule fois', day1: 'Lundi', day2: 'Jeudi', hour: '09:00' };

export type ControllerInfo = { name: string; email: string; complete: boolean };

export default function Onboarding({ edit, prefill, controller, retentionDays }: { edit: boolean; prefill?: { startup: string; pitch: string }; controller: ControllerInfo; retentionDays: number }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(edit ? 2 : 1);
  const [form, setForm] = useState<Form>(() => ({ ...EMPTY, ...prefill }));
  const [invite, setInvite] = useState('');
  const [code, setCode] = useState('');
  const [notices, setNotices] = useState<string[]>([]);
  const [consulted, setConsulted] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const previousStep = useRef(step);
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
    setInvite(store.invite());
    const existing = store.carnet();
    setCode(existing || newCarnetCode());
    if (edit && existing) {
      api('/api/carnet').then((c) => {
        const p = c.profile;
        setForm((f) => ({ ...f, startup: p.startup_name || '', pitch: p.positioning || '', industry: p.industry || '', keywords: (p.keywords || []).join(', '), topics: p.topics || '', website: (p.public_links || [])[0] || '', social: (p.public_links || []).slice(1).join(' '), language: p.language_choice ? Object.keys(LANGUAGES).find((k) => LANGUAGES[k] === p.language_choice) || 'Français' : 'Français', tone: Object.keys(TONES).find((k) => TONES[k] === p.tone) || 'Clair et professionnel' }));
      }).catch(() => setStep(1));
    }
  }, [edit]);

  useEffect(() => { if (previousStep.current !== step) { heading.current?.focus(); previousStep.current = step; } }, [step]);

  const focusField = (message: string) => { const id = FIELD_IDS[fieldFor(message)]; if (!id) return; const el = document.getElementById(id) || document.getElementById(id + '2'); el?.focus(); };

  async function analyse(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErrors([]);
    try {
      store.setInvite(invite.trim());
      const s = await api('/api/suggest', { method: 'POST', body: { startup: form.startup, pitch: form.pitch, website: form.website, social: form.social } });
      setForm((f) => ({ ...f, startup: s.startup || f.startup, pitch: s.pitch || f.pitch, industry: s.industry, keywords: s.keywords, topics: s.topics }));
      setNotices(s.notices || []); setConsulted(s.consulted || []); setStep(2);
    } catch (e2) { setErrors([(e2 as ApiFailure).message]); } finally { setBusy(false); }
  }

  async function save(launch: boolean) {
    setBusy(true); setErrors([]);
    try {
      const c = code.trim().toLowerCase();
      store.setInvite(invite.trim());
      await api('/api/carnet', { method: 'POST', carnet: c, body: form });
      store.setCarnet(c);
      if (launch) { const r = await api('/api/runs', { method: 'POST', body: {} }); router.push('/run/' + r.id); }
      else router.push('/carnet');
    } catch (e2) { const f = e2 as ApiFailure; setErrors(f.errors.length ? f.errors : [f.message]); } finally { setBusy(false); }
  }

  const summary = errors.length > 0
    ? <ErrorBox title={errors.length > 1 ? `${errors.length} points à corriger avant de continuer` : 'Un point à corriger avant de continuer'} items={errors} onItemClick={focusField}>
        {errors.length > 0 && <p className="small" style={{ marginTop: 8 }}>Ce que vous avez saisi est conservé.</p>}
      </ErrorBox>
    : null;

  return (
    <section id="entreprise" aria-labelledby="onboarding-title" tabIndex={-1}>
      <Steps current={step} />
      {summary}

      {step === 1 && (
        <form className="card" onSubmit={analyse} noValidate>
          <h2 id="onboarding-title" tabIndex={-1} ref={heading}>Présentez votre entreprise</h2>
          <p className="muted" style={{ marginTop: 6 }}>Un nom et une phrase suffisent. Le plus utile : qui sont vos clients et quel problème vous leur évitez.</p>
          <div className="row">
            <div><label htmlFor="invite">Code d’invitation</label><input id="invite" value={invite} onChange={(e) => setInvite(e.target.value)} autoComplete="off" {...err('invite')} /><FieldError k="invite" /></div>
            <div><label htmlFor="startup">Nom de l’entreprise</label><input id="startup" value={form.startup} onChange={(e) => set('startup', e.target.value)} maxLength={100} placeholder="Ex. FactuFacile" {...err('startup')} /><FieldError k="startup" /></div>
          </div>
          <label htmlFor="pitch">Pitch en une phrase <span className="hint">vos clients et leur problème</span></label>
          <textarea id="pitch" value={form.pitch} onChange={(e) => set('pitch', e.target.value)} maxLength={320} placeholder="Ex. Nous aidons les artisans à envoyer leurs factures électroniques sans erreur." aria-describedby="pitch-help" {...err('pitch')} />
          <p className="help" id="pitch-help">Décrivez l’entreprise, pas des personnes. Évitez les noms, les e-mails et toute donnée sensible.</p>
          <FieldError k="pitch" />
          <div className="row">
            <div><label htmlFor="website">Site web</label><input id="website" value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="exemple.fr" inputMode="url" autoComplete="off" {...err('links')} /></div>
            <div><label htmlFor="social">Pages de réseaux sociaux de l’entreprise</label><input id="social" value={form.social} onChange={(e) => set('social', e.target.value)} placeholder="linkedin.com/company/…" autoComplete="off" /></div>
          </div>
          <p className="help">Pages d’entreprise seulement, pas de profils personnels.</p>
          <FieldError k="links" />

          <div className="alert" style={{ background: 'var(--parchment)', borderColor: 'var(--hairline)' }} role="note" aria-labelledby="notice-title">
            <strong id="notice-title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Icon name="info" size={18} />Ce que nous faisons de ces informations</strong>
            <ul className="small">
              <li><strong style={{ display: 'inline' }}>Pourquoi :</strong> chercher des actualités pour vos clients et rédiger un brouillon que vous validez.</li>
              <li><strong style={{ display: 'inline' }}>Qui les reçoit :</strong> des services de recherche et d’IA (Tavily, Jina, Groq), dont certains sont situés hors de l’Union européenne, notamment aux États-Unis.</li>
              <li><strong style={{ display: 'inline' }}>Combien de temps :</strong> vos contenus sont effacés au bout de 30 jours, votre carnet après {retentionDays} jours sans utilisation.</li>
              <li><strong style={{ display: 'inline' }}>Vos droits :</strong> télécharger ou supprimer vos données à tout moment depuis « Mon carnet »{controller.complete ? <>, ou écrire à {controller.name} : <a href={'mailto:' + controller.email}>{controller.email}</a></> : null}.</li>
            </ul>
            <p className="small" style={{ marginTop: 8 }}><Link href="/confidentialite">Lire la page de confidentialité</Link></p>
          </div>
          <div className="actions"><button className="btn" disabled={busy}>{busy ? 'Analyse en cours…' : 'Analyser mon entreprise'}{!busy && <Icon name="arrow" size={17} />}</button></div>
          <p className="fine muted" style={{ marginTop: 12 }}>En cliquant, vous envoyez ces informations aux services listés ci-dessus. Rien n’est publié.</p>
        </form>
      )}

      {step === 2 && (
        <div className="card">
          <h2 id="onboarding-title" tabIndex={-1} ref={heading}>Voici ce que nous avons compris</h2>
          <p className="muted" style={{ marginTop: 6 }}>Corrigez ce qui est faux. La qualité de la veille dépend de ces quelques lignes.</p>
          {notices.length > 0 && <ErrorBox tone="warn" title="À vérifier avant de lancer" items={notices} focusOnShow={false} />}
          {consulted.length > 0 && <p className="small muted" style={{ marginTop: 12 }}>Pages lues : {consulted.map((u, i) => <span key={u}>{i > 0 && ' · '}<a href={u} target="_blank" rel="noopener noreferrer">{u.replace(/^https?:\/\//, '')}</a></span>)}</p>}
          <label htmlFor="startup2">Nom de l’entreprise</label><input id="startup2" value={form.startup} onChange={(e) => set('startup', e.target.value)} {...err('startup')} /><FieldError k="startup" />
          <label htmlFor="pitch2">Pitch en une phrase</label><textarea id="pitch2" value={form.pitch} onChange={(e) => set('pitch', e.target.value)} {...err('pitch')} /><FieldError k="pitch" />
          <label htmlFor="industry2">Secteur de vos clients</label><input id="industry2" value={form.industry} onChange={(e) => set('industry', e.target.value)} placeholder="Ex. Formation en ligne" {...err('industry')} /><FieldError k="industry" />
          <div className="row">
            <div><label htmlFor="keywords2">Mots-clés <span className="hint">séparés par des virgules</span></label><input id="keywords2" value={form.keywords} onChange={(e) => set('keywords', e.target.value)} {...err('keywords')} /><FieldError k="keywords" /></div>
            <div><label htmlFor="topics2">Sujets à suivre</label><input id="topics2" value={form.topics} onChange={(e) => set('topics', e.target.value)} placeholder="Ex. nouvelles pratiques, annonces" {...err('topics')} /><FieldError k="topics" /></div>
          </div>
          <div className="row">
            <div><label htmlFor="website2">Site web</label><input id="website2" value={form.website} onChange={(e) => set('website', e.target.value)} {...err('links')} /></div>
            <div><label htmlFor="social2">Réseaux sociaux de l’entreprise</label><input id="social2" value={form.social} onChange={(e) => set('social', e.target.value)} /></div>
          </div>
          <FieldError k="links" />
          <div className="row">
            <div><label htmlFor="language2">Langue de rédaction</label><select id="language2" value={form.language} onChange={(e) => set('language', e.target.value)} {...err('language')}>{Object.keys(LANGUAGES).map((l) => <option key={l}>{l}</option>)}</select><FieldError k="language" /></div>
            {form.language === 'Autre' && <div><label htmlFor="custom2">Autre langue</label><input id="custom2" value={form.customLanguage} onChange={(e) => set('customLanguage', e.target.value)} /></div>}
            <div><label htmlFor="tone2">Ton</label><select id="tone2" value={form.tone} onChange={(e) => set('tone', e.target.value)} {...err('tone')}>{Object.keys(TONES).map((t) => <option key={t}>{t}</option>)}</select></div>
          </div>
          <div className="row">
            <div><label htmlFor="frequency2">Fréquence de veille</label><select id="frequency2" value={form.frequency} onChange={(e) => set('frequency', e.target.value)} {...err('schedule')}>{Object.keys(FREQUENCIES).map((t) => <option key={t}>{t}</option>)}</select></div>
            {form.frequency === 'Deux fois par semaine' && <>
              <div><label htmlFor="day1">Premier jour</label><select id="day1" value={form.day1} onChange={(e) => set('day1', e.target.value)}>{DAYS.map((d) => <option key={d}>{d}</option>)}</select></div>
              <div><label htmlFor="day2">Deuxième jour</label><select id="day2" value={form.day2} onChange={(e) => set('day2', e.target.value)}>{DAYS.map((d) => <option key={d}>{d}</option>)}</select></div>
              <div><label htmlFor="hour">Heure (Paris)</label><select id="hour" value={form.hour} onChange={(e) => set('hour', e.target.value)}>{HOURS.map((d) => <option key={d}>{d}</option>)}</select></div>
            </>}
          </div>
          <FieldError k="schedule" />
          <label htmlFor="code2">Code de votre carnet <span className="hint">32 caractères</span></label>
          <input id="code2" value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} autoComplete="off" aria-describedby={fe('code') ? 'err-code code-help' : 'code-help'} {...(fe('code') ? { 'aria-invalid': true as const } : {})} />
          <FieldError k="code" />
          <p className="help" id="code-help">Ce code retrouve vos contenus sur n’importe quel appareil. Notez-le : nous ne pouvons pas le retrouver pour vous, car nous n’en gardons que l’empreinte. Si vous avez déjà un carnet, saisissez son code.</p>
          <div className="actions">
            <button className="btn" disabled={busy} onClick={() => save(true)}>{busy ? 'Enregistrement…' : 'Enregistrer et lancer la veille'}</button>
            <button className="btn ghost" disabled={busy} onClick={() => save(false)}>Enregistrer sans lancer</button>
            {!edit && <button className="btn ghost" disabled={busy} onClick={() => setStep(1)}>Retour</button>}
          </div>
        </div>
      )}
    </section>
  );
}
