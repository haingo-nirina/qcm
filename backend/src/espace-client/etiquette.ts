import { PDFDocument, PDFFont, rgb, StandardFonts, type PDFPage } from 'pdf-lib';

/** Informations imprimées sur l'étiquette envoyée au fournisseur. */
export interface DonneesEtiquette {
  shipping_mark: string;
  prenom: string | null;
  nom: string;
  societe: string | null;
  telephone: string | null;
}

const NAVY = rgb(10 / 255, 36 / 255, 99 / 255);
const ORANGE = rgb(245 / 255, 138 / 255, 7 / 255);
const GRIS = rgb(90 / 255, 105 / 255, 135 / 255);
const LIGNE = rgb(227 / 255, 233 / 255, 245 / 255);

const A4 = { largeur: 595.28, hauteur: 841.89 };
const MARGE = 48;

/**
 * Étiquette A4 bilingue (français / anglais) : le shipping mark en grand, le client, les consignes
 * pour le fournisseur, puis six petites étiquettes à découper et coller sur les cartons.
 */
export async function genererEtiquette(d: DonneesEtiquette): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Shipping mark ${d.shipping_mark}`);
  pdf.setAuthor('Quick Cargo Madagascar');
  pdf.setLanguage('fr-FR');
  const page = pdf.addPage([A4.largeur, A4.hauteur]);
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const gras = await pdf.embedFont(StandardFonts.HelveticaBold);
  const largeurUtile = A4.largeur - 2 * MARGE;

  // Bandeau
  page.drawRectangle({ x: 0, y: A4.hauteur - 70, width: A4.largeur, height: 70, color: NAVY });
  page.drawText('QUICK CARGO MADAGASCAR', { x: MARGE, y: A4.hauteur - 44, size: 18, font: gras, color: rgb(1, 1, 1) });
  page.drawText('www.quickcargomadagascar.mg', {
    x: A4.largeur - MARGE - normal.widthOfTextAtSize('www.quickcargomadagascar.mg', 10),
    y: A4.hauteur - 42,
    size: 10,
    font: normal,
    color: rgb(1, 1, 1),
  });

  let y = A4.hauteur - 120;
  centrer(page, 'SHIPPING MARK', y, 13, gras, ORANGE);
  y -= 22;
  centrer(page, 'Marque à inscrire sur chaque carton  /  Mark to write on every carton', y, 10, normal, GRIS);

  // Shipping mark en grand, dans un cadre pointillé
  y -= 100;
  const taille = tailleQuiTient(d.shipping_mark, gras, largeurUtile - 40, 60);
  page.drawRectangle({
    x: MARGE,
    y: y - 28,
    width: largeurUtile,
    height: taille + 56,
    borderColor: ORANGE,
    borderWidth: 2.5,
    borderDashArray: [10, 6],
  });
  centrer(page, d.shipping_mark, y, taille, gras, NAVY);

  // Client
  y -= 80;
  const client = [d.prenom, d.nom.toUpperCase()].filter(Boolean).join(' ');
  const lignes: [string, string | null][] = [
    ['Client / Customer', client],
    ['Société / Company', d.societe],
    ['Téléphone / Phone', d.telephone],
  ];
  for (const [libelle, valeur] of lignes) {
    if (!valeur) continue;
    texte(page, libelle, MARGE, y, 10, normal, GRIS);
    texte(page, valeur, MARGE + 150, y, 12, gras, NAVY);
    y -= 22;
  }

  // Consignes
  y -= 14;
  page.drawLine({ start: { x: MARGE, y }, end: { x: A4.largeur - MARGE, y }, thickness: 1, color: LIGNE });
  y -= 26;
  y = paragraphe(page, 'Consignes pour le fournisseur', MARGE, y, 12, gras, NAVY, largeurUtile);
  y = paragraphe(
    page,
    `Merci d’inscrire ce shipping mark en grand et de façon lisible sur chaque carton, avant l’envoi à l’entrepôt de Quick Cargo Madagascar. Il est valable pour toutes nos origines : Chine, Dubaï, Indonésie et Inde.`,
    MARGE,
    y - 4,
    10.5,
    normal,
    NAVY,
    largeurUtile,
  );
  y -= 12;
  y = paragraphe(page, 'Instructions for the supplier', MARGE, y, 12, gras, NAVY, largeurUtile);
  y = paragraphe(
    page,
    'Please write this shipping mark in large, clearly readable letters on every carton before sending it to the Quick Cargo Madagascar warehouse. It is valid for all our origins: China, Dubai, Indonesia and India.',
    MARGE,
    y - 4,
    10.5,
    normal,
    NAVY,
    largeurUtile,
  );

  // Étiquettes à découper (3 lignes × 2 colonnes) en bas de page
  const hauteurCase = 70;
  const largeurCase = largeurUtile / 2;
  const basGrille = MARGE;
  texte(page, 'Étiquettes à découper et coller  /  Labels to cut out and stick', MARGE, basGrille + 3 * hauteurCase + 12, 9, normal, GRIS);
  const tailleCase = tailleQuiTient(d.shipping_mark, gras, largeurCase - 24, 22);
  for (let ligne = 0; ligne < 3; ligne++) {
    for (let col = 0; col < 2; col++) {
      const x = MARGE + col * largeurCase;
      const yCase = basGrille + ligne * hauteurCase;
      page.drawRectangle({ x, y: yCase, width: largeurCase, height: hauteurCase, borderColor: GRIS, borderWidth: 0.6, borderDashArray: [3, 3] });
      const t = propre(d.shipping_mark, gras);
      page.drawText(t, {
        x: x + (largeurCase - gras.widthOfTextAtSize(t, tailleCase)) / 2,
        y: yCase + hauteurCase / 2 - tailleCase / 3,
        size: tailleCase,
        font: gras,
        color: NAVY,
      });
    }
  }

  return pdf.save();
}

/* ---------- utilitaires ---------- */

/** Les polices standard du PDF ne couvrent que l'alphabet latin : tout autre caractère devient « ? ». */
function propre(t: string, police: PDFFont): string {
  // Découpage par point de code voulu : chaque caractère est testé seul contre la police
  // oxlint-disable-next-line typescript/no-misused-spread
  return [...t]
    .map((c) => {
      try {
        police.encodeText(c);
        return c;
      } catch {
        return '?';
      }
    })
    .join('');
}

function texte(page: PDFPage, t: string, x: number, y: number, size: number, font: PDFFont, color = NAVY) {
  page.drawText(propre(t, font), { x, y, size, font, color });
}

function centrer(page: PDFPage, t: string, y: number, size: number, font: PDFFont, color = NAVY) {
  const p = propre(t, font);
  page.drawText(p, { x: (A4.largeur - font.widthOfTextAtSize(p, size)) / 2, y, size, font, color });
}

/** Plus grande taille (jusqu'à `max`) pour que le texte tienne dans `largeur`. */
function tailleQuiTient(t: string, font: PDFFont, largeur: number, max: number): number {
  const p = propre(t, font);
  return Math.min(max, (largeur / font.widthOfTextAtSize(p, 1)) * 0.98);
}

/** Texte sur plusieurs lignes ; renvoie la position sous le dernier mot. */
function paragraphe(page: PDFPage, t: string, x: number, y: number, size: number, font: PDFFont, color: ReturnType<typeof rgb>, largeur: number): number {
  const mots = propre(t, font).split(' ');
  let ligne = '';
  for (const mot of mots) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (font.widthOfTextAtSize(essai, size) > largeur && ligne) {
      page.drawText(ligne, { x, y, size, font, color });
      y -= size * 1.45;
      ligne = mot;
    } else {
      ligne = essai;
    }
  }
  if (ligne) {
    page.drawText(ligne, { x, y, size, font, color });
    y -= size * 1.45;
  }
  return y;
}
