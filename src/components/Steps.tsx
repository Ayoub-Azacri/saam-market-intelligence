const steps = ['Angle et format', 'Relecture', 'Remise'];

/** Les 3 étapes d'une génération : l'entreprise et le profil sont gérés dans « Mon profil ». */
export function Steps({ current }: { current: number }) {
  return (
    <ol className="steps" aria-label="Étapes de génération">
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
