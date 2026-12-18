'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { api, ApiFailure, download, downloadSlidePng } from '@/lib/client';
import { FORMAT_LABELS } from '@/lib/settings';
import { ErrorBox } from './ErrorBox';
import { Icon } from './Icon';
import { MicroSurvey } from './Feedback';
import { Steps } from './Steps';
import { LANG_LABEL } from './RunAngles';

const PUBLISHABLE = ['LinkedIn post', 'LinkedIn post + image', 'LinkedIn carousel'];
const AI_LINE = 'Rédigé avec l’aide d’une IA, relu et validé par son auteur.';
const NO_AI_LINE_FORMATS = ['LinkedIn carousel', 'One-pager PDF'];

const REMINDERS = [
  'Ouvrir au moins une source et vérifier les chiffres, noms et dates.',
  'Vérifier qu’aucune citation ni promesse produit n’a été ajoutée.',
] as const;

export function RunReview({ run, onDone }: { run: any; onDone: () => void }) {
  const d = run.draft;
  const [text, setText] = useState<string>(d.draftText);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [verifiedAll, setVerifiedAll] = useState(false);
  const [verified, setVerified] = useState<Record<number, boolean>>({});
  const blocks = d.format === 'LinkedIn carousel' ? text.trim().split(/\r?\n\s*\r?\n/).filter(Boolean) : [];
  const claims: { claim: string; excerpt: string; url: string }[] = d.sources.map((s: any) => ({ claim: s.claim, excerpt: s.supportingExcerpt, url: s.url }));
  const verifiedCount = claims.filter((_, i) => verified[i]).length;
  const allClaimsSelected = claims.length > 0 && verifiedCount === claims.length;
  const canApprove = verifiedAll;
  const canMention = !NO_AI_LINE_FORMATS.includes(d.format);
  const mentioned = useMemo(() => text.includes(AI_LINE), [text]);

  function toggleMention(on: boolean) {
    setText((t) => on ? (t.includes(AI_LINE) ? t : t.replace(/\s+$/, '') + '\n\n' + AI_LINE) : t.replace('\n\n' + AI_LINE, '').replace(AI_LINE, '').replace(/\s+$/, ''));
  }

  function toggleAllClaims() {
    if (allClaimsSelected) { setVerified({}); return; }
    const next: Record<number, boolean> = {};
    claims.forEach((_, i) => { next[i] = true; });
    setVerified(next);
  }

  async function approve() {
    setBusy(true); setErrors([]);
    try { await api(`/api/runs/${run.id}/approve`, { method: 'POST', body: { text, checks: { verifiedAll: true, claims: verifiedCount } } }); onDone(); }
    catch (e) { const f = e as ApiFailure; setErrors(f.errors.length ? f.errors : [f.message]); } finally { setBusy(false); }
  }
  async function goBack() {
    setBusy(true); setErrors([]);
    try { await api(`/api/runs/${run.id}/back`, { method: 'POST', body: {} }); onDone(); }
    catch (e) { const f = e as ApiFailure; setErrors(f.errors.length ? f.errors : [f.message]); } finally { setBusy(false); }
  }
  async function discard() { if (confirm('Écarter ce brouillon ? Rien ne sera publié et il ne pourra pas être récupéré.')) { await api(`/api/runs/${run.id}/discard`, { method: 'POST', body: {} }); onDone(); } }

  return (
    <>
      <div className="page-title"><div className="inner">
        <p className="eyebrow">Relecture · {FORMAT_LABELS[d.format] || d.format} · {LANG_LABEL[d.language] || d.language}</p>
        <h1>{d.title}</h1>
      </div></div>
      <div className="band tight"><div className="inner">
        <Steps current={2} />
        <ErrorBox tone="warn" title="L’IA peut se tromper : relisez avant de valider" focusOnShow={false}>
          <p className="small" style={{ marginTop: 4 }}>Les erreurs les plus fréquentes sont un chiffre déformé, une date d’événement confondue avec la date de l’article, une citation reformulée, une promesse que votre produit ne fait pas.</p>
          {run.review_warnings.length > 0 && <><p className="small" style={{ marginTop: 8 }}>Corrections automatiques déjà faites :</p><ul className="small">{run.review_warnings.map((w: string) => <li key={w}>{w}</li>)}</ul></>}
          {run.link_check && !run.link_check.ok && <p className="small"><strong style={{ display: 'inline' }}>Liens à vérifier :</strong> {run.link_check.unverified.join(', ')}</p>}
          {run.selection?.doubtfulIds?.length > 0 && <p className="small"><strong style={{ display: 'inline' }}>Date à vérifier :</strong> une source a une date de publication non confirmée.</p>}
        </ErrorBox>
        {errors.length > 0 && <ErrorBox title="La validation n’est pas passée" items={errors} />}

        <div className="review-grid">
          <div>
            <section className="card" aria-labelledby="editor-label">
              <label id="editor-label" htmlFor="editor" style={{ marginTop: 0 }}>Texte final <span className="hint">modifiable</span></label>
              <textarea id="editor" className="editor" value={text} onChange={(e) => setText(e.target.value)} aria-describedby={d.format === 'LinkedIn carousel' ? 'slide-counter' : undefined} />
              {d.format === 'LinkedIn carousel' && (
                <div id="slide-counter">{blocks.length === 3 ? <p className="counter">Trois diapositives.</p> : <p className="counter over">Il faut trois blocs séparés par une ligne vide (actuellement {blocks.length}).</p>}
                  {blocks.map((b, i) => <p key={i} className={'counter' + (b.length > 240 ? ' over' : '')}>Diapositive {i + 1} : {b.length} / 240 caractères{b.length > 240 ? ', raccourcissez-la' : ''}</p>)}</div>
              )}
              {d.format === 'LinkedIn post + image' && <p className="small muted" style={{ marginTop: 12 }}>{run.image_status === 'generated' ? 'Le visuel est prêt : vous pourrez le voir et le télécharger après validation.' : 'Le visuel n’a pas pu être généré. Vous pouvez utiliser le texte et le brief.'}{d.assetInstructions && <><br />Brief : {d.assetInstructions}</>}</p>}
              {run.pdf_status === 'failed' && <ErrorBox title="Le PDF ne peut pas être produit" items={[run.pdf_message]} focusOnShow={false} />}
              {canMention && <label className="check" style={{ marginTop: 16 }}><input type="checkbox" checked={mentioned} onChange={(e) => toggleMention(e.target.checked)} /><span>Ajouter la mention « {AI_LINE} » à la fin du texte <span className="hint">(transparence, recommandée)</span></span></label>}
            </section>

            <section className="card" aria-labelledby="checks-title">
              <h2 id="checks-title">Avant de valider</h2>
              <p className="muted" style={{ marginTop: 4 }}>Vous restez responsable de ce qui est publié. Points à garder en tête :</p>
              <ul className="small muted" style={{ marginTop: 8, paddingLeft: 20 }}>
                {REMINDERS.map((r) => <li key={r} style={{ marginTop: 4 }}>{r}</li>)}
              </ul>
              <label className={'check' + (verifiedAll ? ' done' : '')} style={{ marginTop: 14 }}>
                <input type="checkbox" checked={verifiedAll} onChange={(e) => setVerifiedAll(e.target.checked)} />
                <span><strong>J’ai tout vérifié</strong> et je valide ce contenu pour la remise.</span>
              </label>
              <div className="actions">
                <button className="btn" disabled={busy || !canApprove} onClick={approve}>{busy ? 'Contrôle…' : 'Valider le contenu'}</button>
                <button className="btn ghost" disabled={busy} onClick={goBack}>← Changer d’angle</button>
                <button className="btn ghost" disabled={busy} onClick={discard}>Écarter le brouillon</button>
              </div>
            </section>
          </div>

          <aside className="card" aria-labelledby="claims-title">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 id="claims-title" style={{ fontSize: 22, margin: 0 }}>Affirmations et sources</h2>
              {claims.length > 1 && (
                <button type="button" className="btn ghost small" onClick={toggleAllClaims}>
                  {allClaimsSelected ? 'Tout désélectionner' : 'Tout sélectionner'}
                </button>
              )}
            </div>
            <p className="small muted" style={{ marginTop: 6 }}>Cochez les sources que vous souhaitez suivre ({verifiedCount}/{claims.length}). Vous pouvez aussi n’en cocher qu’une partie.</p>
            <div style={{ marginTop: 10 }}>
              {claims.map((c, i) => (
                <div className="claim" key={i}>
                  <label className={'check' + (verified[i] ? ' done' : '')}><input type="checkbox" checked={!!verified[i]} onChange={(e) => setVerified((v) => ({ ...v, [i]: e.target.checked }))} /><span>{c.claim}</span></label>
                  <q className="small">{c.excerpt}</q>
                  <p className="small" style={{ marginLeft: 36 }}><a href={c.url} target="_blank" rel="noopener noreferrer">Ouvrir la source<Icon name="external" size={13} /></a></p>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </div></div>
    </>
  );
}

export function RunDelivered({ run, onDone }: { run: any; onDone: () => void }) {
  const d = run.draft;
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const fmt = d.format;
  const asset = (kind: string, name: string) => download(`/api/runs/${run.id}/asset?kind=${kind}`, name).catch((e) => setMsg(e.message));
  async function publish() {
    if (!confirm('Publier maintenant sur LinkedIn ? Le texte sera visible publiquement. Vous avez relu le texte et vérifié les sources.')) return;
    setBusy(true); setMsg('');
    try { await api(`/api/runs/${run.id}/publish`, { method: 'POST', body: {} }); onDone(); } catch (e) { setMsg((e as ApiFailure).message); } finally { setBusy(false); }
  }
  return (
    <>
      <div className="page-title"><div className="inner">
        <p className="eyebrow">Remise · {FORMAT_LABELS[fmt] || fmt}</p>
        <h1>{d.title}</h1>
      </div></div>
      <div className="band tight"><div className="inner">
        <Steps current={3} />
        {run.status === 'published' && <ErrorBox tone="ok" title="Publié sur LinkedIn" focusOnShow={false} />}
        {msg && <ErrorBox title="Cette action n’a pas abouti" items={[msg]} />}
        <section className="card">
          <h2>Texte validé</h2>
          <pre className="final" style={{ marginTop: 12 }}>{run.final_text}</pre>
          <div className="actions">
            <button className="btn ghost" onClick={async () => { try { await navigator.clipboard.writeText(run.final_text); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setMsg('Le texte n’a pas pu être copié automatiquement. Sélectionnez-le puis copiez-le à la main.'); } }}><Icon name={copied ? 'check' : 'copy'} size={17} />{copied ? 'Copié' : 'Copier le texte'}</button>
            {fmt === 'LinkedIn post + image' && run.image_status === 'generated' && <button className="btn ghost" onClick={() => asset('image', 'visuel.png')}><Icon name="download" size={17} />Télécharger le visuel</button>}
            {fmt === 'LinkedIn carousel' && !run.carousel_pdf_message && <button className="btn ghost" onClick={() => asset('carousel_pdf', 'carrousel-linkedin.pdf')}><Icon name="download" size={17} />Télécharger le carrousel PDF</button>}
            {fmt === 'One-pager PDF' && <button className="btn ghost" onClick={() => asset('document_pdf', 'fiche.pdf')}><Icon name="download" size={17} />Télécharger le PDF</button>}
          </div>
          {fmt === 'LinkedIn carousel' && run.carousel_pdf_message && <ErrorBox tone="warn" title="Le PDF du carrousel n’est pas disponible" items={[run.carousel_pdf_message]} focusOnShow={false} />}
        </section>
        {fmt === 'LinkedIn carousel' && run.slides && (
          <section className="card"><h2>Diapositives</h2><div className="slides" style={{ marginTop: 16 }}>{run.slides.map((svg: string, i: number) => (
            <figure key={i}><img alt={`Diapositive ${i + 1} sur 3`} src={'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)))} />
              <div className="actions"><button className="btn ghost small" onClick={() => downloadSlidePng(svg, `diapositive-${i + 1}.png`).catch(() => setMsg('L’image n’a pas pu être créée. Réessayez ou téléchargez le PDF.'))}><Icon name="download" size={16} />Télécharger le PNG</button></div></figure>))}</div></section>
        )}
        {PUBLISHABLE.includes(fmt) && run.status === 'approved' && (
          <section className="card"><h2>Publier sur LinkedIn</h2>
            <p className="muted" style={{ marginTop: 6 }}>La publication ne part que sur votre clic. Votre compte n’est pas connecté ? <Link href="/carnet">Connectez-le dans votre profil</Link>, ou copiez le texte ci-dessus.</p>
            <div className="actions"><button className="btn" disabled={busy} onClick={publish}>{busy ? 'Publication…' : 'Publier sur LinkedIn'}</button></div></section>
        )}
        <section className="card"><h2>Sources</h2><div style={{ marginTop: 8 }}>{[...new Set<string>(d.sources.map((s: any) => s.url))].map((u) => <p className="src small" key={u}><a href={u} target="_blank" rel="noopener noreferrer">{u}<Icon name="external" size={13} /></a></p>)}</div></section>
        <MicroSurvey id="delivered-time-saved" runId={run.id} stage={run.status} question="Ce contenu vous fait-il gagner du temps ?" options={[{ id: 'oui', label: 'Oui' }, { id: 'un-peu', label: 'Un peu' }, { id: 'non', label: 'Non' }]} followUp="Qu’est-ce qui vous a manqué ou gêné ?" followUpWhen={['un-peu', 'non']} />
        <div className="actions"><Link className="btn ghost" href="/carnet">Retour à mon profil</Link></div>
      </div></div>
    </>
  );
}
