import Onboarding from '@/components/Onboarding';
import { controller } from '@/lib/legal';
import { welcomeIdentity } from '@/lib/welcome-auth';
import { profileSchema } from '@/lib/welcome-profile';

export const dynamic = 'force-dynamic';

const CONTROLLED = ['Les articles sont triés : pages vendeur, offres d’emploi, pages sans date et doublons sont écartés avant l’IA.', 'Les liens sont limités aux sources de l’angle choisi.', 'Les citations qui ne figurent pas dans la source sont retirées du texte.', 'Les promesses de conformité, de sanction évitée ou d’avantage fiscal sont retirées.', 'Rien n’est publié sans votre validation.'];
const YOURS = ['Les chiffres : l’IA peut en déformer un ou en déduire un qui n’est pas dans la source.', 'La date de l’événement : elle peut différer de la date de l’article.', 'Les attributions : « selon un expert » doit se retrouver dans la source.', 'Ce que fait votre produit : le texte ne doit rien promettre en plus.'];

export default async function Home({ searchParams }: { searchParams: Promise<{ edit?: string; profil?: string }> }) {
  const sp = await searchParams;
  const identity = sp.profil === '1' && sp.edit !== '1' ? await welcomeIdentity() : null;
  const stored = identity ? await identity.client.from('welcome_profiles').select('profile').eq('user_id', identity.user.id).maybeSingle() : null;
  const profile = stored?.data ? profileSchema.safeParse(stored.data.profile) : null;
  const prefill = profile?.success ? { startup: profile.data.company, pitch: profile.data.context.slice(0, 320) } : undefined;
  const c = controller();
  const retention = Number(process.env.RETENTION_DAYS || 90);
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="inner center">
          <h1 id="hero-title">Des angles sourcés sur l’actualité de vos clients.</h1>
          <p className="lead">L’outil lit votre site, cherche des actualités récentes et rédige un brouillon qui ne dépasse pas ses sources. Vous choisissez, vous relisez, vous validez.</p>
          <div className="actions">
            <a className="btn" href="/inscription">Créer mon profil</a>
            <a className="btn ghost" href="/bienvenue/demo">Essayer sans compte</a>
          </div>
        </div>
      </section>

      <div className="band parchment"><div className="inner narrow"><Onboarding edit={sp.edit === '1'} prefill={prefill} controller={{ name: c.name, email: c.email, complete: c.complete }} retentionDays={retention} /></div></div>

      <section className="band dark on-dark" aria-labelledby="how-title">
        <div className="inner">
          <h2 id="how-title">Trois temps, un seul décideur.</h2>
          <ol className="sequence">
            <li><h3>L’outil cherche</h3><p className="muted">Il lit votre site, puis trouve des actualités des 30 derniers jours qui concernent vos clients.</p></li>
            <li><h3>Il propose, vous choisissez</h3><p className="muted">Un à trois angles, chacun lié à un article précis. Vous ouvrez la source avant de choisir.</p></li>
            <li><h3>Vous relisez et validez</h3><p className="muted">Vous vérifiez chaque affirmation dans sa source. Sans votre validation, rien ne sort.</p></li>
          </ol>
        </div>
      </section>

      <section className="band" id="demo" aria-labelledby="demo-title">
        <div className="inner center">
          <h2 id="demo-title">Le parcours en une minute.</h2>
          <p className="lead" style={{ marginTop: 10 }}>De la présentation de l’entreprise à la remise du texte validé.</p>
          <div className="demo-frame">
            <video controls muted playsInline preload="metadata" poster="/demo/poster.jpg" aria-describedby="demo-steps" width={1280} height={720}>
              <source src="/demo/demo.mp4" type="video/mp4" />
              <source src="/demo/demo.webm" type="video/webm" />
              Votre navigateur ne lit pas cette vidéo. Les étapes sont décrites juste en dessous.
            </video>
          </div>
          <ol className="demo-steps" id="demo-steps">
            <li>Vous présentez votre entreprise en quelques lignes.</li>
            <li>Vous vérifiez ce que l’outil a compris de votre activité.</li>
            <li>Vous choisissez un angle en ouvrant sa source.</li>
            <li>Vous cochez chaque point de la relecture, puis vous validez.</li>
            <li>Vous copiez le texte ou vous le publiez, sur votre clic.</li>
          </ol>
        </div>
      </section>

      <section className="band parchment" aria-labelledby="limits-title">
        <div className="inner">
          <h2 id="limits-title">L’IA peut se tromper. Voici qui contrôle quoi.</h2>
          <div className="row" style={{ marginTop: 28, gap: 24 }}>
            <div className="card"><h3>L’outil contrôle</h3><ul style={{ paddingLeft: 20, marginTop: 10 }}>{CONTROLLED.map((t) => <li key={t} style={{ marginTop: 8 }}>{t}</li>)}</ul></div>
            <div className="card"><h3>Vous vérifiez</h3><ul style={{ paddingLeft: 20, marginTop: 10 }}>{YOURS.map((t) => <li key={t} style={{ marginTop: 8 }}>{t}</li>)}</ul></div>
          </div>
        </div>
      </section>
    </>
  );
}
