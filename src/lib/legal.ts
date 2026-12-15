/** Identité du responsable du traitement : à renseigner dans les variables d'environnement avant l'ouverture au public. */
export function controller() {
  const name = (process.env.CONTROLLER_NAME || '').trim();
  const email = (process.env.CONTROLLER_EMAIL || '').trim();
  const address = (process.env.CONTROLLER_ADDRESS || '').trim();
  return { name, email, address, complete: !!(name && email) };
}
