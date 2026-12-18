import type { Metadata } from 'next';
import Link from 'next/link';
import { controller } from '@/lib/legal';

export const metadata: Metadata = { title: 'Mentions légales' };
export const dynamic = 'force-dynamic';

export default function MentionsLegales() {
  const c = controller();
  return (
    <div className="band"><div className="inner narrow legal">
      <h1 style={{ fontSize: 44 }}>Mentions légales</h1>
      <p className="lead" style={{ marginTop: 12 }}>Informations légales relatives au service Newsjacking.</p>

      <h2>Éditeur du site</h2>
      <p>
        {c.complete
          ? <>{c.name}{c.address ? `, ${c.address}` : ''}.</>
          : 'Équipe projet Newsjacking (HETIC MD5 / CMO5, Montreuil, France).'}
      </p>
      <p>
        Contact : {c.complete
          ? <a href={'mailto:' + c.email}>{c.email}</a>
          : 'contact disponible sur demande auprès de l’équipe projet.'}
      </p>

      <h2>Hébergement</h2>
      <p>
        L’application web est hébergée par <strong>Vercel Inc.</strong>, 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (<a href="https://vercel.com" target="_blank" rel="noopener noreferrer">vercel.com</a>).
      </p>
      <p>
        La base de données applicative est hébergée en Union européenne (Francfort, <code>eu-central-1</code>) via <strong>Supabase Inc.</strong> (<a href="https://supabase.com" target="_blank" rel="noopener noreferrer">supabase.com</a>).
      </p>

      <h2>Données personnelles et cookies</h2>
      <p>
        Ce site n’utilise aucun cookie publicitaire ni outil de mesure d’audience. Consultez la page <Link href="/confidentialite">Confidentialité et données</Link> pour connaître la liste complète des sous-traitants, les durées de conservation et les modalités de suppression de vos données.
      </p>

      <h2>Intelligence artificielle et responsabilité</h2>
      <p>
        Les brouillons proposés sur Newsjacking sont générés à l’aide de modèles d’intelligence artificielle à partir de sources publiques citées. Aucun contenu n’est publié automatiquement : vous relisez, vérifiez et validez chaque texte avant sa publication.
      </p>
    </div></div>
  );
}
