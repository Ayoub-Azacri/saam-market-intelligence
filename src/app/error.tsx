'use client';
import Link from 'next/link';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="band"><div className="inner narrow stack">
      <h1 style={{ fontSize: 44 }}>Cette page ne s’est pas affichée</h1>
      <div className="alert bad" role="alert"><strong>Un problème est survenu de notre côté</strong><p className="small">Vos données ne sont pas touchées. Réessayez ; si cela continue, dites-le-nous avec « Donner un avis ».</p></div>
      <div className="actions"><button className="btn" onClick={reset}>Réessayer</button><Link className="btn ghost" href="/">Retour à l’accueil</Link></div>
    </div></div>
  );
}
