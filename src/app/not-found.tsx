import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="band"><div className="inner narrow stack">
      <h1 style={{ fontSize: 44 }}>Cette page n’existe pas</h1>
      <p className="lead">L’adresse est peut-être mal saisie, ou le contenu a été supprimé.</p>
      <div className="actions"><Link className="btn" href="/">Retour à l’accueil</Link><Link className="btn ghost" href="/carnet">Ouvrir mon profil</Link></div>
    </div></div>
  );
}
