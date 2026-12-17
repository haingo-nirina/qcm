"""
Tableur de traduction du site (FR → EN) pour un traducteur non développeur.

  Export : node scripts/i18n/extraire.mjs > textes.json
           python3 scripts/i18n/tableur.py export textes.json Traduction.xlsx
  Import : python3 scripts/i18n/tableur.py import Traduction.xlsx corrections.json
           node scripts/i18n/appliquer.mjs corrections.json

Seule la colonne « Anglais » est réimportée ; le français et la mise en forme sont ignorés.
"""
import json
import re
import sys

from openpyxl import Workbook, load_workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

POLICE = "Arial"
NAVY = "0A2463"
JAUNE = "FFF6D5"
GRIS = "F2F4F8"
ENTETES = ["N°", "Page", "Emplacement", "Français (référence)", "Anglais (à relire)", "Statut", "Contrôle", "Remarques du traducteur", "Clé technique (ne pas modifier)"]
STATUTS = ["À relire", "Validé", "Modifié", "Question"]

# (préfixe de clé, page affichée) dans l'ordre de visite du site
PAGES = [
    ("json:meta", "Tout le site – référencement Google"),
    ("json:navigation", "Menu"),
    ("json:entete", "En-tête"),
    ("json:commun", "Tout le site – boutons communs"),
    ("json:cta", "Tout le site – boutons communs"),
    ("json:whatsapp", "Messages WhatsApp pré-remplis"),
    ("json:accueil", "Accueil"),
    ("content/accueil.ts", "Accueil – diaporama et engagements"),
    ("content/a-propos.ts#pourquoi", "Accueil – Pourquoi nous choisir"),
    ("json:services", "Services"),
    ("content/services.ts", "Services – fiches détaillées"),
    ("json:destinations", "Destinations"),
    ("content/destinations.ts", "Destinations – fiches pays"),
    ("json:apropos", "À propos"),
    ("content/a-propos.ts#engagements", "À propos – nos engagements"),
    ("json:equipe", "À propos – équipe"),
    ("content/equipe.ts", "À propos – équipe (postes et phrases)"),
    ("json:contact", "Contact"),
    ("config/site.ts", "Contact – horaires d’ouverture"),
    ("json:devis", "Contact – formulaire de devis"),
    ("json:faq", "FAQ"),
    ("content/faq.ts", "FAQ – questions et réponses"),
    ("json:newsletter", "Pied de page – newsletter"),
    ("json:pied", "Pied de page"),
    ("json:introuvable", "Page introuvable (404)"),
    ("json:erreur", "Page d’erreur"),
]


def page_de(cle):
    for i, (prefixe, page) in enumerate(PAGES):
        if cle == prefixe or cle.startswith(prefixe + ".") or cle.startswith(prefixe + "#") or (
            "#" in prefixe and cle.startswith(prefixe)
        ):
            return i, page
    return len(PAGES), "Autre"


def emplacement(cle):
    """content/services.ts#services[0].points[1] → « services 1 › points 2 » ; json:accueil.hero.titre → « hero › titre »."""
    chemin = cle.split("#", 1)[1] if "#" in cle else ".".join(cle[5:].split(".")[1:]) or cle[5:]
    chemin = re.sub(r"\[(\d+)\]", lambda m: f" {int(m.group(1)) + 1}", chemin)
    return chemin.replace(".", " › ")


def variables(texte):
    return sorted(re.findall(r"\{\w+\}", texte or ""))


def bordure():
    fin = Side(style="thin", color="D5DCE8")
    return Border(left=fin, right=fin, top=fin, bottom=fin)


def exporter(source, sortie):
    lignes = json.load(open(source, encoding="utf-8"))
    lignes = sorted(enumerate(lignes), key=lambda x: (page_de(x[1]["cle"])[0], x[0]))
    lignes = [l for _, l in lignes]
    n = len(lignes)
    der = n + 1  # dernière ligne de données

    wb = Workbook()

    # ---------- Feuille 1 : mode d'emploi ----------
    me = wb.active
    me.title = "Mode d'emploi"
    me.sheet_view.showGridLines = False
    me.column_dimensions["A"].width = 3
    me.column_dimensions["B"].width = 34
    me.column_dimensions["C"].width = 70
    titre = Font(name=POLICE, size=16, bold=True, color=NAVY)
    gras = Font(name=POLICE, size=11, bold=True, color=NAVY)
    normal = Font(name=POLICE, size=11)
    enveloppe = Alignment(wrap_text=True, vertical="top")

    me["B2"] = "Traduction du site Quick Cargo Madagascar (français → anglais)"
    me["B2"].font = titre
    me["B3"] = (
        "Une première version anglaise est déjà en place sur le site. Merci de la relire et de la corriger "
        "dans l’onglet « Traductions »."
    )
    me["B3"].font = normal
    me["B3"].alignment = enveloppe
    me.merge_cells("B3:C3")
    me.row_dimensions[3].height = 32

    r = 5
    me.cell(r, 2, "Ce que vous pouvez modifier").font = gras
    r += 1
    consignes = [
        ("Colonne « Anglais (à relire) »", "Fond jaune. C’est la seule colonne réimportée sur le site."),
        ("Colonne « Statut »", "Choisissez « Validé » si le texte est bon, « Modifié » si vous l’avez corrigé, « Question » en cas de doute."),
        ("Colonne « Remarques »", "Libre : une question, un doute sur un terme métier…"),
    ]
    for a, b in consignes:
        me.cell(r, 2, a).font = Font(name=POLICE, size=11, bold=True)
        me.cell(r, 3, b).font = normal
        me.cell(r, 3).alignment = enveloppe
        me.cell(r, 2).fill = PatternFill("solid", fgColor=JAUNE) if "Anglais" in a else PatternFill()
        r += 1

    r += 1
    me.cell(r, 2, "Règles importantes").font = gras
    r += 1
    regles = [
        ("Ne pas toucher", "Aux colonnes Français, N°, Page, Emplacement et Clé technique (elles servent à replacer le texte sur le site)."),
        ("Variables { }", "Gardez tels quels les mots entre accolades : {pays}, {nom}, {poste}, {numero}, {entreprise}, {message}. Vous pouvez les déplacer dans la phrase, pas les traduire. La colonne « Contrôle » signale un oubli."),
        ("Retours à la ligne", "Certaines cellules contiennent plusieurs lignes (message WhatsApp) : gardez le même découpage."),
        ("Ponctuation anglaise", "Pas d’espace avant « ? », « ! » et « : » (contrairement au français)."),
        ("Ne pas ajouter ni supprimer de lignes", "Une ligne = un texte du site. Le tri et les filtres sont autorisés."),
        ("Termes métier à vérifier", "Groupage maritime = « sea consolidation » ; clôture des réceptions = « cargo cut-off » ; Publications = « News » ; dédouanement = « customs clearance »."),
    ]
    for a, b in regles:
        me.cell(r, 2, a).font = Font(name=POLICE, size=11, bold=True)
        me.cell(r, 3, b).font = normal
        me.cell(r, 3).alignment = enveloppe
        me.cell(r, 2).alignment = enveloppe
        r += 1

    r += 1
    me.cell(r, 2, "Exemple (ligne remplie correctement)").font = gras
    r += 1
    exemple = [
        ("Français (référence)", "Devis pour {pays}"),
        ("Anglais (à relire)", "Quote for {pays}"),
        ("Statut", "Validé"),
        ("Contrôle", "✓ (le {pays} est bien présent)"),
    ]
    for a, b in exemple:
        me.cell(r, 2, a).font = Font(name=POLICE, size=11, italic=True)
        c = me.cell(r, 3, b)
        c.font = Font(name=POLICE, size=11, italic=True)
        if a.startswith("Anglais"):
            c.fill = PatternFill("solid", fgColor=JAUNE)
        r += 1

    r += 1
    me.cell(r, 2, "Avancement").font = gras
    r += 1
    avancement_debut = r
    plage = f"Traductions!$F$2:$F${der}"
    for statut in STATUTS:
        me.cell(r, 2, statut).font = normal
        me.cell(r, 3, f'=COUNTIF({plage},"{statut}")').font = normal
        r += 1
    me.cell(r, 2, "Total des textes").font = Font(name=POLICE, size=11, bold=True)
    me.cell(r, 3, f"=SUM(C{avancement_debut}:C{r - 1})").font = Font(name=POLICE, size=11, bold=True)
    r += 1
    me.cell(r, 2, "Textes traités").font = normal
    me.cell(r, 3, f"=IF(C{r - 1}=0,0,(C{avancement_debut + 1}+C{avancement_debut + 2})/C{r - 1})").font = normal
    me.cell(r, 3).number_format = "0%"
    r += 1
    me.cell(r, 2, "Alertes (colonne Contrôle)").font = normal
    me.cell(r, 3, f'=COUNTIF(Traductions!$G$2:$G${der},"⚠*")').font = normal
    for rr in range(avancement_debut, r + 1):
        me.cell(rr, 3).alignment = Alignment(horizontal="left")

    # ---------- Feuille 2 : traductions ----------
    ws = wb.create_sheet("Traductions")
    largeurs = [6, 30, 30, 60, 60, 13, 22, 34, 44]
    for i, (h, w) in enumerate(zip(ENTETES, largeurs), start=1):
        c = ws.cell(1, i, h)
        c.font = Font(name=POLICE, size=11, bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor=NAVY if i != 5 else "F58A07")
        c.alignment = Alignment(vertical="center", wrap_text=True)
        c.border = bordure()
        ws.column_dimensions[c.column_letter].width = w
    ws.row_dimensions[1].height = 30

    police = Font(name=POLICE, size=10)
    police_tech = Font(name=POLICE, size=8, color="8A94A6")
    for i, l in enumerate(lignes, start=2):
        _, page = page_de(l["cle"])
        valeurs = [i - 1, page, emplacement(l["cle"]), l["fr"], l["en"], STATUTS[0], None, None, l["cle"]]
        for j, v in enumerate(valeurs, start=1):
            c = ws.cell(i, j, v)
            c.font = police_tech if j == 9 else police
            c.alignment = Alignment(vertical="top", wrap_text=j in (2, 3, 4, 5, 8))
            c.border = bordure()
            if j == 5:
                c.fill = PatternFill("solid", fgColor=JAUNE)
            elif j in (1, 2, 3, 4, 9):
                c.fill = PatternFill("solid", fgColor=GRIS)
        ws.cell(i, 7).value = (
            f'=IF(TRIM(E{i})="","⚠ Texte anglais vide",'
            f'IF(LEN(D{i})-LEN(SUBSTITUTE(D{i},"{{",""))<>LEN(E{i})-LEN(SUBSTITUTE(E{i},"{{","")),'
            f'"⚠ Variable {{…}} à vérifier","✓"))'
        )
        # hauteur approximative selon le texte le plus long
        lignes_txt = max(len(l["fr"]) / 62, len(l["en"]) / 62, l["fr"].count("\n") + 1, 1)
        ws.row_dimensions[i].height = min(15 * (int(lignes_txt) + 1), 140)

    ws.freeze_panes = "D2"
    ws.auto_filter.ref = f"A1:I{der}"
    dv = DataValidation(type="list", formula1='"' + ",".join(STATUTS) + '"', allow_blank=False)
    dv.add(f"F2:F{der}")
    ws.add_data_validation(dv)
    rouge = PatternFill("solid", fgColor="FDECEC")
    vert = PatternFill("solid", fgColor="E6F7EC")
    ws.conditional_formatting.add(f"G2:G{der}", FormulaRule(formula=[f'LEFT(G2,1)="⚠"'], fill=rouge, font=Font(color="A61B1B", bold=True)))
    ws.conditional_formatting.add(f"G2:G{der}", FormulaRule(formula=['G2="✓"'], font=Font(color="157F3B")))
    ws.conditional_formatting.add(f"F2:F{der}", FormulaRule(formula=['OR(F2="Validé",F2="Modifié")'], fill=vert))
    ws.conditional_formatting.add(f"F2:F{der}", FormulaRule(formula=['F2="Question"'], fill=PatternFill("solid", fgColor="FFE3C2")))

    wb.active = 0
    wb.save(sortie)
    print(f"{n} textes exportés → {sortie}")


def importer(classeur, sortie):
    wb = load_workbook(classeur, data_only=True)
    ws = wb["Traductions"]
    entetes = {str(c.value).strip(): c.column for c in ws[1] if c.value}
    col = lambda debut: next(v for k, v in entetes.items() if k.startswith(debut))
    c_cle, c_fr, c_en = col("Clé technique"), col("Français"), col("Anglais")
    resultat, alertes = [], []
    for row in ws.iter_rows(min_row=2):
        cle = row[c_cle - 1].value
        if not cle:
            continue
        fr = str(row[c_fr - 1].value or "")
        en = str(row[c_en - 1].value or "").replace("\r\n", "\n").replace("\r", "\n").strip()
        num = row[0].row
        if not en:
            alertes.append(f"ligne {num} : texte anglais vide (ignoré) – {cle}")
            continue
        if variables(fr) != variables(en):
            alertes.append(f"ligne {num} : variables différentes {variables(fr)} ≠ {variables(en)} (ignoré) – {cle}")
            continue
        resultat.append({"cle": cle, "en": en})
    json.dump(resultat, open(sortie, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"{len(resultat)} textes prêts → {sortie}")
    for a in alertes:
        print("  ⚠ " + a)


if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[1] not in ("export", "import"):
        print(__doc__)
        sys.exit(1)
    (exporter if sys.argv[1] == "export" else importer)(sys.argv[2], sys.argv[3])
