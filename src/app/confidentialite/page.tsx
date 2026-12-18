import type { Metadata } from 'next';
import Link from 'next/link';
import { controller } from '@/lib/legal';

export const metadata: Metadata = { title: 'Confidentialité' };
export const dynamic = 'force-dynamic';

export default function Privacy() {
  const c = controller();
  const days = Number(process.env.RETENTION_DAYS || 90);
  return (
    <div className="band"><div className="inner narrow legal">
      <h1 style={{ fontSize: 44 }}>Confidentialité et données</h1>
      <p className="lead" style={{ marginTop: 12 }}>Ce que nous collectons, pourquoi, chez qui cela transite, combien de temps cela reste, et comment tout effacer.</p>

      {!c.complete && <div className="alert warn" role="note" style={{ marginTop: 24 }}><strong>À compléter avant l’ouverture au public</strong><p className="small">Le responsable du traitement n’est pas renseigné. Ajoutez CONTROLLER_NAME, CONTROLLER_EMAIL (et CONTROLLER_ADDRESS) dans les variables d’environnement : ces informations ne peuvent pas être devinées par le code.</p></div>}

      <h2>Qui est responsable</h2>
      <p>{c.complete ? <>{c.name}{c.address ? `, ${c.address}` : ''}. Contact : <a href={'mailto:' + c.email}>{c.email}</a>.</> : 'Le responsable du traitement sera indiqué ici avant l’ouverture.'}</p>

      <h2>Pourquoi nous utilisons vos informations</h2>
      <p>Pour rendre le service que vous demandez : chercher des actualités qui concernent vos clients, proposer des angles et rédiger un brouillon que vous validez. Nous n’utilisons pas vos informations pour de la publicité et nous ne les revendons pas.</p>
      <p className="small muted">Base légale retenue : exécution du service demandé (article 6.1.b du RGPD). À confirmer par le responsable du traitement.</p>

      <h2>Ce que nous collectons</h2>
      <ul>
        <li>Nom de l’entreprise, pitch en une phrase, site web, pages de réseaux sociaux de l’entreprise.</li>
        <li>Secteur, mots-clés, sujets, langue, ton et réglages de veille.</li>
        <li>Les brouillons, les textes validés et les fichiers qui en découlent.</li>
        <li>Un code de carnet de 32 caractères : seule son empreinte est stockée, jamais le code lui-même. Nous ne pouvons donc pas le retrouver si vous le perdez.</li>
        <li>Si vous connectez LinkedIn : votre identifiant de membre, votre nom et un jeton chiffré.</li>
        <li>Des compteurs d’usage par jour pour limiter les abus, à partir d’une empreinte non réversible de l’adresse IP.</li>
        <li>Si vous donnez un avis ou répondez à un sondage : votre réponse et la page concernée. Aucun identifiant, aucun e-mail.</li>
      </ul>
      <p className="small muted">Ne saisissez pas de données personnelles sensibles dans les champs libres : l’outil n’en a pas besoin.</p>

      <h2>Chez qui vos informations transitent</h2>
      <div className="table-scroll"><table className="plain"><thead><tr><th>Service</th><th>Rôle</th><th>Données envoyées</th></tr></thead><tbody>
        <tr><td>Tavily (États-Unis)</td><td>Recherche d’actualités, lecture de votre site</td><td>Requête de recherche, adresses de vos pages publiques</td></tr>
        <tr><td>Jina Reader</td><td>Lecture d’articles publics</td><td>Adresse de l’article</td></tr>
        <tr><td>Groq (États-Unis)</td><td>Rédaction par un modèle de langage et transcription vocale</td><td>Votre profil, extraits d’articles ou enregistrement audio dicté</td></tr>
        <tr><td>OpenAI via Vercel AI Gateway (États-Unis)</td><td>Suggestions de réponses du profil éditorial</td><td>Contexte d’entreprise et extrait des fichiers Markdown fournis</td></tr>
        <tr><td>Cloudflare Workers AI</td><td>Image d’illustration, pour le format « post avec image » seulement</td><td>Description de l’image</td></tr>
        <tr><td>Gmail SMTP (Google)</td><td>Envoi des e-mails de veille et de validation</td><td>Votre adresse e-mail, le nom de votre entreprise et le lien sécurisé du brouillon</td></tr>
        <tr><td>LinkedIn</td><td>Publication, uniquement sur votre clic</td><td>Le texte validé et ses fichiers</td></tr>
        <tr><td>Supabase (UE Francfort) et Vercel</td><td>Base de données, authentification et hébergement</td><td>Toutes les données du profil et des lancements</td></tr>
      </tbody></table></div>
      <p className="small muted">Plusieurs de ces services sont situés hors de l’Union européenne. Les transferts reposent sur les clauses contractuelles types (CCT) ou le cadre UE-États-Unis. Vous pouvez mettre en pause ou arrêter les e-mails de veille à tout moment depuis <Link href="/carnet">Mon profil</Link>.</p>

      <h2>Combien de temps</h2>
      <ul>
        <li>Lancements, brouillons et fichiers : effacés automatiquement au bout de 30 jours.</li>
        <li>Profil et historique : effacés automatiquement après {days} jours sans utilisation.</li>
        <li>Compteurs d’usage : effacés après 7 jours.</li>
        <li>Avis et réponses aux sondages : effacés après 12 mois.</li>
      </ul>

      <h2 id="cookies">Cookies et stockage</h2>
      <p>Ce site n’utilise aucun cookie de suivi, de mesure d’audience ni de publicité. Seuls les cookies strictement nécessaires à la connexion Supabase et le stockage local du navigateur (identifiant technique du profil et fermeture du bandeau d’information) sont utilisés. Aucune police n’est chargée depuis un service tiers.</p>

      <h2 id="vos-droits">Vos droits</h2>
      <p>Vous pouvez à tout moment arrêter votre veille, modifier votre profil, <strong>télécharger toutes vos données</strong> ou <strong>supprimer votre profil</strong> depuis la page <Link href="/carnet">Mon profil</Link>, sans nous écrire. Pour l’accès, la rectification, la limitation ou l’opposition, écrivez {c.complete ? <>à <a href={'mailto:' + c.email}>{c.email}</a></> : 'au responsable du traitement'}. Vous pouvez aussi saisir la CNIL.</p>

      <h2 id="profil-editorial">Le profil éditorial de votre compte</h2>
      <p>Si vous créez un compte, Supabase gère votre adresse e-mail et votre connexion. Les réponses et les fichiers Markdown que vous choisissez d’enregistrer restent associés à votre compte jusqu’à leur suppression. Les cookies de connexion servent à vous reconnaître.</p>
      <p>Si vous demandez des suggestions, votre contexte d’entreprise et un extrait de chaque document sont transmis via Vercel AI Gateway au modèle d’OpenAI. Un compteur limite les demandes par compte. N’ajoutez pas de données personnelles ou confidentielles. La démo ne sauvegarde aucune réponse et n’envoie aucun fichier à l’IA.</p>
      <p>Vous pouvez télécharger ou supprimer vos réponses et fichiers dans <Link href="/bienvenue">votre profil éditorial</Link>. Pour supprimer le compte lui-même, contactez le responsable du traitement.</p>

      <h2>Intelligence artificielle</h2>
      <p>Les brouillons sont produits avec l’aide d’un modèle de langage, à partir de sources citées. L’IA peut se tromper : chiffre déformé, date d’événement confondue avec la date de l’article, citation reformulée, promesse en trop. Des contrôles automatiques retirent une partie de ces erreurs, mais pas toutes. C’est pourquoi vous relisez, vous vérifiez chaque affirmation dans sa source et vous validez. Rien n’est publié sans votre action, et vous restez responsable du texte publié.</p>
    </div></div>
  );
}
