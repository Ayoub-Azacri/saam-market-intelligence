import { randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { db } from './db';

export type EmailKind = 'angles_ready' | 'reminder_1' | 'reminder_2' | 'no_news' | 'run_failed' | 'published' | 'publish_failed';
export type NotifyStage = 'none' | 'reminder_1' | 'reminder_2' | 'close' | 'done';

const HOUR_MS = 3600 * 1000;

export const NEXT_NOTIFY_TRANSITION: Record<'reminder_1' | 'reminder_2' | 'close', { emailKind: EmailKind | null; nextStage: NotifyStage; delayMs: number | null }> = {
  reminder_1: { emailKind: 'reminder_1', nextStage: 'reminder_2', delayMs: 3 * HOUR_MS },
  reminder_2: { emailKind: 'reminder_2', nextStage: 'close', delayMs: 1 * HOUR_MS },
  close: { emailKind: null, nextStage: 'done', delayMs: null },
};

export function nextTransitionFor(stage: string) {
  if (stage === 'reminder_1' || stage === 'reminder_2' || stage === 'close') return NEXT_NOTIFY_TRANSITION[stage];
  return null;
}

export function appBaseUrl(): string {
  const raw = process.env.APP_URL || process.env.NEXT_PUBLIC_BASE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://saam-market-intelligence.vercel.app');
  return raw.replace(/\/+$/, '');
}

export function linkedInPostUrl(postUrn: string): string {
  return `https://www.linkedin.com/feed/update/${encodeURIComponent(postUrn)}`;
}

export function buildRunEmail(kind: EmailKind, ctx: { startupName: string; runUrl: string; postUrl?: string; errorMessage?: string }) {
  const brand = 'Newsjacking';
  const company = ctx.startupName || 'votre entreprise';

  if (kind === 'angles_ready') {
    return {
      subject: `Votre contenu ${brand} est prêt (${company})`,
      heading: 'Votre contenu est prêt',
      body: `Votre contenu est prêt. Relisez-le et validez-le avant publication. Votre veille planifiée pour ${company} a trouvé des actualités pertinentes.`,
      ctaLabel: 'Relire mon contenu',
      ctaUrl: ctx.runUrl,
    };
  }
  if (kind === 'reminder_1') {
    return {
      subject: `Rappel : votre contenu ${brand} vous attend`,
      heading: 'Votre contenu vous attend',
      body: `Votre contenu pour ${company} est prêt depuis une heure. Relisez-le et validez-le avant publication.`,
      ctaLabel: 'Relire mon contenu',
      ctaUrl: ctx.runUrl,
    };
  }
  if (kind === 'reminder_2') {
    return {
      subject: `Dernier rappel : ce lancement expire dans 1 heure`,
      heading: 'Dernier rappel avant clôture',
      body: `Sans action de votre part, ce lancement planifié pour ${company} sera clôturé dans 1 heure. Aucun contenu ne sera publié sans votre validation.`,
      ctaLabel: 'Relire mon contenu',
      ctaUrl: ctx.runUrl,
    };
  }
  if (kind === 'no_news') {
    return {
      subject: `Rien à publier cette fois (${company})`,
      heading: 'Rien à publier cette fois',
      body: `Votre veille planifiée pour ${company} n’a trouvé aucune actualité suffisamment pertinente. Mieux vaut ne rien publier qu’un contenu forcé. Vous pouvez ajuster vos sujets à suivre depuis votre profil.`,
      ctaLabel: 'Voir le détail',
      ctaUrl: ctx.runUrl,
    };
  }
  if (kind === 'run_failed') {
    const extra = ctx.errorMessage ? ` Motif : ${ctx.errorMessage}` : '';
    return {
      subject: `Votre veille planifiée n’a pas abouti (${company})`,
      heading: 'La veille n’a pas abouti',
      body: `Malgré une nouvelle tentative automatique, la veille planifiée pour ${company} a rencontré une erreur.${extra} Votre profil est conservé et rien n’a été publié.`,
      ctaLabel: 'Ouvrir mon profil',
      ctaUrl: `${appBaseUrl()}/carnet`,
    };
  }
  if (kind === 'published') {
    return {
      subject: `Votre publication est en ligne sur LinkedIn (${company})`,
      heading: 'Votre publication est en ligne',
      body: `Votre contenu validé pour ${company} vient d’être publié sur LinkedIn.`,
      ctaLabel: 'Voir la publication',
      ctaUrl: ctx.postUrl || ctx.runUrl,
    };
  }
  const extra = ctx.errorMessage ? ` Motif : ${ctx.errorMessage}` : '';
  return {
    subject: `La publication LinkedIn n’a pas abouti (${company})`,
    heading: 'Publication impossible',
    body: `La publication LinkedIn pour ${company} a rencontré une erreur.${extra} Si le délai d’attente a expiré, vérifiez votre profil LinkedIn avant de publier manuellement pour éviter un doublon. Votre texte validé reste disponible sur la plateforme.`,
    ctaLabel: 'Voir les détails et le texte',
    ctaUrl: ctx.runUrl,
  };
}

function renderHtml(tpl: { heading: string; body: string; ctaLabel: string; ctaUrl: string }) {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const manageUrl = `${appBaseUrl()}/carnet`;
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181b;">
<div style="max-width:540px;margin:0 auto;background:#ffffff;border:1px solid #e2e2e8;border-radius:16px;padding:28px;">
<p style="margin:0 0 14px;font-size:13px;font-weight:700;color:#6b3fd4;letter-spacing:0.02em;">Newsjacking</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;color:#18181b;">${esc(tpl.heading)}</h1>
<p style="margin:0 0 22px;font-size:15px;line-height:1.55;color:#5e5e66;">${esc(tpl.body)}</p>
<p style="margin:0 0 22px;"><a href="${esc(tpl.ctaUrl)}" style="display:inline-block;padding:12px 22px;border-radius:9999px;background:#6b3fd4;color:#ffffff;font-weight:600;font-size:15px;text-decoration:none;">${esc(tpl.ctaLabel)}</a></p>
<p style="margin:0 0 8px;font-size:12px;color:#636368;">Rien n’est publié sans votre validation sur la plateforme.</p>
<p style="margin:0;font-size:12px;color:#636368;"><a href="${esc(manageUrl)}" style="color:#6b3fd4;text-decoration:underline;">Mettre en pause ou désactiver ces e-mails dans Mon profil</a></p>
</div></body></html>`;
}

function createTransport() {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  if (!user || !pass) return null;
  return {
    user,
    transporter: nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 465),
      secure: Number(process.env.SMTP_PORT || 465) === 465,
      auth: { user, pass },
    }),
  };
}

/** Envoie un e-mail transactionnel idempotent (jamais envoyé 2 fois pour le même run_id + kind). */
export async function sendNotificationEmail(opts: {
  runId: string;
  kind: EmailKind;
  to: string;
  startupName: string;
  runUrl: string;
  postUrl?: string;
  errorMessage?: string;
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const recipient = String(opts.to || '').trim();
  if (!recipient || !recipient.includes('@')) return { sent: false, skipped: true };

  // Réservation idempotente via contrainte unique (run_id, kind)
  const claim = await db().from('email_logs').insert({ run_id: opts.runId, kind: opts.kind, recipient });
  if (claim.error) return { sent: false, skipped: true };

  const smtp = createTransport();
  if (!smtp) {
    await db().from('email_logs').update({ error: 'SMTP_USER / SMTP_PASS non configurés' }).eq('run_id', opts.runId).eq('kind', opts.kind);
    return { sent: false, error: 'SMTP non configuré' };
  }

  const tpl = buildRunEmail(opts.kind, opts);
  try {
    const info = await smtp.transporter.sendMail({
      from: `Newsjacking <${smtp.user}>`,
      to: recipient,
      subject: tpl.subject,
      text: `${tpl.heading}\n\n${tpl.body}\n\n${tpl.ctaLabel} : ${tpl.ctaUrl}`,
      html: renderHtml(tpl),
    });
    await db().from('email_logs').update({ provider_id: info.messageId || 'sent' }).eq('run_id', opts.runId).eq('kind', opts.kind);
    return { sent: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 300) : 'Erreur SMTP';
    await db().from('email_logs').update({ error: msg }).eq('run_id', opts.runId).eq('kind', opts.kind);
    return { sent: false, error: msg };
  }
}

/** Appelé dès que runSearch() trouve des angles : génère le token et envoie le 1er e-mail si lancement planifié. */
export async function onAnglesReady(run: { id: string; profile_key: string; trigger: string }) {
  const now = new Date();
  const token = randomBytes(24).toString('base64url');

  if (run.trigger !== 'scheduled') {
    await db().from('runs').update({ review_token: token, notify_stage: 'done', next_notify_at: null }).eq('id', run.id);
    return;
  }

  const { data: carnet } = await db().from('carnets').select('startup_name, notify_email').eq('profile_key', run.profile_key).maybeSingle();
  const nextAt = new Date(now.getTime() + HOUR_MS).toISOString();
  await db().from('runs').update({
    review_token: token,
    first_email_at: now.toISOString(),
    notify_stage: carnet?.notify_email ? 'reminder_1' : 'done',
    next_notify_at: carnet?.notify_email ? nextAt : null,
  }).eq('id', run.id);

  if (carnet?.notify_email) {
    const runUrl = `${appBaseUrl()}/run/${run.id}?t=${token}`;
    await sendNotificationEmail({ runId: run.id, kind: 'angles_ready', to: carnet.notify_email, startupName: carnet.startup_name || '', runUrl });
  }
}

/** Appelé quand une veille planifiée ne trouve aucune actualité pertinente. */
export async function onNoNews(run: { id: string; profile_key: string; trigger: string }) {
  if (run.trigger !== 'scheduled') return;
  const { data: carnet } = await db().from('carnets').select('startup_name, notify_email').eq('profile_key', run.profile_key).maybeSingle();
  await db().from('runs').update({ notify_stage: 'done', next_notify_at: null }).eq('id', run.id);
  if (carnet?.notify_email) {
    const runUrl = `${appBaseUrl()}/run/${run.id}`;
    await sendNotificationEmail({ runId: run.id, kind: 'no_news', to: carnet.notify_email, startupName: carnet.startup_name || '', runUrl });
  }
}

/** Appelé quand une veille planifiée échoue encore après sa relance automatique. */
export async function onRunFailed(run: { id: string; profile_key: string; trigger: string }, errorMessage?: string) {
  if (run.trigger !== 'scheduled') return;
  const { data: carnet } = await db().from('carnets').select('startup_name, notify_email').eq('profile_key', run.profile_key).maybeSingle();
  await db().from('runs').update({ notify_stage: 'done', next_notify_at: null, last_error: (errorMessage || '').slice(0, 500) }).eq('id', run.id);
  if (carnet?.notify_email) {
    const runUrl = `${appBaseUrl()}/run/${run.id}`;
    await sendNotificationEmail({ runId: run.id, kind: 'run_failed', to: carnet.notify_email, startupName: carnet.startup_name || '', runUrl, errorMessage });
  }
}

/** Stoppe immédiatement toute relance dès que l'utilisateur ouvre son lancement. */
export async function markRunOpened(runId: string) {
  await db().from('runs').update({
    opened_at: new Date().toISOString(),
    notify_stage: 'done',
    next_notify_at: null,
  }).eq('id', runId).is('opened_at', null);
}

/** Envoie l'e-mail final après publication réussie ou échouée sur LinkedIn. */
export async function onPublishOutcome(
  run: { id: string; profile_key: string; review_token?: string | null },
  carnet: { startup_name?: string; notify_email?: string | null },
  outcome: { ok: true; postId: string } | { ok: false; error: string }
) {
  const nowIso = new Date().toISOString();
  const runUrl = `${appBaseUrl()}/run/${run.id}${run.review_token ? `?t=${run.review_token}` : ''}`;

  if (outcome.ok) {
    const postUrl = linkedInPostUrl(outcome.postId);
    await db().from('runs').update({ post_url: postUrl, notify_stage: 'done', next_notify_at: null }).eq('id', run.id);
    if (carnet.notify_email) {
      await sendNotificationEmail({ runId: run.id, kind: 'published', to: carnet.notify_email, startupName: carnet.startup_name || '', runUrl, postUrl });
    }
    return;
  }

  await db().from('runs').update({ last_error: outcome.error.slice(0, 500) }).eq('id', run.id);
  if (carnet.notify_email) {
    await sendNotificationEmail({ runId: run.id, kind: 'publish_failed', to: carnet.notify_email, startupName: carnet.startup_name || '', runUrl, errorMessage: outcome.error });
  }
}

/** Job 2 du tick : envoie les relances dues (+1h, +3h) ou clôture (+1h) atomiquement. */
export async function processDueNotifications(now = new Date()): Promise<{ reminded: number; expired: number }> {
  const nowIso = now.toISOString();
  const { data: dueRuns } = await db()
    .from('runs')
    .select('id, profile_key, status, state, review_token, notify_stage, opened_at')
    .in('notify_stage', ['reminder_1', 'reminder_2', 'close'])
    .lte('next_notify_at', nowIso)
    .limit(50);

  let reminded = 0;
  let expired = 0;

  for (const r of dueRuns || []) {
    const tr = nextTransitionFor(r.notify_stage);
    if (!tr) continue;
    const nextAt = tr.delayMs ? new Date(now.getTime() + tr.delayMs).toISOString() : null;

    // Prise atomique : un seul tick gagne cette étape
    const { data: claimed } = await db()
      .from('runs')
      .update({ notify_stage: tr.nextStage, next_notify_at: nextAt })
      .eq('id', r.id)
      .eq('notify_stage', r.notify_stage)
      .select('id, profile_key, status, state, review_token, opened_at')
      .maybeSingle();

    if (!claimed) continue;

    if (claimed.opened_at || claimed.status !== 'awaiting_angle') {
      await db().from('runs').update({ notify_stage: 'done', next_notify_at: null }).eq('id', claimed.id);
      continue;
    }

    if (tr.emailKind) {
      const { data: carnet } = await db().from('carnets').select('startup_name, notify_email').eq('profile_key', claimed.profile_key).maybeSingle();
      if (carnet?.notify_email) {
        const runUrl = `${appBaseUrl()}/run/${claimed.id}${claimed.review_token ? `?t=${claimed.review_token}` : ''}`;
        const sent = await sendNotificationEmail({ runId: claimed.id, kind: tr.emailKind, to: carnet.notify_email, startupName: carnet.startup_name || '', runUrl });
        if (sent.sent) reminded++;
      }
    } else {
      const nextState = { ...(claimed.state || {}), stage: 'expired', message: 'Ce lancement planifié a expiré sans réponse après les relances.' };
      await db().from('runs').update({ status: 'expired', closed_at: nowIso, notify_stage: 'done', next_notify_at: null, state: nextState, updated_at: nowIso }).eq('id', claimed.id);
      expired++;
    }
  }

  return { reminded, expired };
}
