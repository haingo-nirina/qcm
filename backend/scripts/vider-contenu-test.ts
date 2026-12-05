/**
 * Supprime le contenu de test (venu du staging ou de « yarn db:seed --exemples ») avant la mise en ligne :
 *   - toutes les publications (avec leurs commentaires et cœurs, supprimés en cascade)
 *   - tous les départs groupage (les demandes de devis liées sont conservées, sans départ)
 *   - les visiteurs d'exemple du seed (adresses en @exemple.invalid)
 * Les pays, points de départ, administrateurs, abonnés et vrais comptes clients ne sont pas touchés.
 *
 *   yarn contenu:vider              → aperçu : affiche ce qui serait supprimé, ne modifie rien
 *   yarn contenu:vider --confirmer  → supprime réellement (en une seule transaction)
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const confirmer = process.argv.includes('--confirmer');
const visiteursExemple = { email: { endsWith: '@exemple.invalid' } };

async function main() {
  const [publications, commentaires, departs, devisLies, visiteurs] = await Promise.all([
    prisma.publication.findMany({ select: { id: true, titre: true, statut: true }, orderBy: { id: 'asc' } }),
    prisma.commentaire.count(),
    prisma.departGroupage.findMany({
      select: { id: true, date_cloture: true, statut: true, point_depart: { select: { nom: true } } },
      orderBy: { id: 'asc' },
    }),
    prisma.demandeDevis.count({ where: { depart_id: { not: null } } }),
    prisma.utilisateur.findMany({ where: visiteursExemple, select: { id: true, email: true } }),
  ]);

  const base = new URL(process.env.DATABASE_URL ?? '').host || '(inconnue)';
  console.log(`Base : ${base}\n`);
  console.log(`Publications (${publications.length}) :`);
  publications.forEach((p) => console.log(`  #${p.id} [${p.statut}] ${p.titre}`));
  console.log(`Commentaires : ${commentaires}`);
  console.log(`Départs groupage (${departs.length}) :`);
  departs.forEach((d) =>
    console.log(`  #${d.id} ${d.point_depart.nom} — clôture ${d.date_cloture.toISOString().slice(0, 10)} [${d.statut}]`),
  );
  console.log(`Demandes de devis liées à un départ (conservées, départ retiré) : ${devisLies}`);
  console.log(`Visiteurs d'exemple : ${visiteurs.map((v) => v.email).join(', ') || 'aucun'}\n`);

  if (!confirmer) {
    console.log('Aperçu seulement. Relancer avec --confirmer pour supprimer.');
    return;
  }

  const [pub, dep, vis] = await prisma.$transaction([
    prisma.publication.deleteMany(), // commentaires et réactions : onDelete Cascade
    prisma.departGroupage.deleteMany(), // demandes_devis.depart_id : onDelete SetNull
    prisma.utilisateur.deleteMany({ where: visiteursExemple }),
  ]);
  console.log(`Supprimé : ${pub.count} publication(s), ${dep.count} départ(s), ${vis.count} visiteur(s) d'exemple.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
