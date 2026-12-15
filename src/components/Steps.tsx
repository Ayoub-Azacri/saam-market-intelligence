const steps = ['Entreprise', 'Profil', 'Angle', 'Relecture', 'Remise'];

/** Les 5 étapes du parcours : c'est une vraie séquence, d'où la numérotation. */
export function Steps({ current }: { current: number }) {
  return (
    <ol className="steps" aria-label="Étapes du parcours">
      {steps.map((label, index) => {
        const n = index + 1;
        return (
          <li key={label} aria-current={n === current ? 'step' : undefined} data-complete={n < current}>
            <span className="n">{n}.</span>{label}{n < current && <span className="sr-only"> (terminée)</span>}
          </li>
        );
      })}
    </ol>
  );
}
