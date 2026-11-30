// Refuge — partie visible de l'app
const { invoke } = window.__TAURI__.core;
const { getCurrentWindow } = window.__TAURI__.window;

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MOIS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

// ---------- Une seule horloge pour les petites tâches régulières ----------
// Au lieu de plusieurs minuteries qui réveillent l'ordinateur chacune de leur côté,
// une seule fait le tour une fois par minute (nouvelle journée, renard, moment du jour, copies…).
const TACHES_REGULIERES = [];
function chaqueMinute(tache, toutesLes = 1) {
  TACHES_REGULIERES.push({ tache, toutesLes });
}
let minutesEcoulees = 0;
setInterval(() => {
  minutesEcoulees++;
  for (const { tache, toutesLes } of TACHES_REGULIERES) {
    if (minutesEcoulees % toutesLes === 0) {
      try { tache(); } catch {}
    }
  }
}, 60000);

// ---------- La journée commence à 4 h du matin ----------
// Écrire à 1 h du matin, c'est encore « la journée d'hier ».
function journeeDuMoment() {
  const d = new Date();
  if (d.getHours() < 4) d.setDate(d.getDate() - 1);
  return d;
}

function versIso(d) {
  const a = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const j = String(d.getDate()).padStart(2, "0");
  return `${a}-${m}-${j}`;
}

function versTexte(d) {
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`;
}

// ---------- Les petites phrases d'accueil ----------
const PHRASES = {
  matin: [
    "Un petit café ?",
    "Bonjour. Le jour se lève doucement.",
    "Tu te souviens de ton rêve ?",
    "Encore un peu de sommeil dans les yeux ? Prends ton temps.",
    "Une nouvelle page t'attend.",
    "Le refuge s'éveille avec toi.",
  ],
  midi: [
    "Une pause au milieu de la journée.",
    "Respire un instant. Tu es là.",
    "La journée est à moitié faite.",
    "Une pause au refuge ?",
  ],
  apresMidi: [
    "L'après-midi s'étire tranquillement.",
    "Un thé, et quelques mots ?",
    "Comment se passe ta journée ?",
    "Te revoilà au refuge.",
  ],
  soir: [
    "Bonsoir. Installe-toi.",
    "La journée se pose enfin.",
    "Rien ne presse ce soir.",
    "Qu'est-ce qui reste de cette journée ?",
    "Bienvenue dans ton refuge.",
    "Le refuge t'attendait.",
  ],
  nuit: [
    "Il est tard. Quelques mots suffisent.",
    "Tout est calme. Prends ton temps.",
    "La nuit écoute.",
    "Avant de dormir, dépose ce qui te pèse.",
    "Le refuge veille avec toi.",
  ],
};

function phrasesDuMoment() {
  const maintenant = new Date();
  const h = maintenant.getHours();
  const jour = maintenant.getDay();
  let liste;
  if (h >= 4 && h < 11) liste = [...PHRASES.matin];
  else if (h < 14 && h >= 11) liste = [...PHRASES.midi];
  else if (h >= 14 && h < 18) liste = [...PHRASES.apresMidi];
  else if (h >= 18 && h < 22) liste = [...PHRASES.soir];
  else liste = [...PHRASES.nuit];

  if (jour === 0 && h >= 18) liste.push("Dimanche soir. Rien ne presse.");
  if (jour === 5 && h >= 18) liste.push("Vendredi soir. La semaine est derrière toi.");
  if (jour === 1 && h >= 4 && h < 11) liste.push("Lundi matin. Doucement.");
  return liste;
}

function choisirPhrase() {
  const liste = phrasesDuMoment();
  let derniere = null;
  try {
    derniere = localStorage.getItem("refuge.dernierePhrase");
  } catch {}
  const possibles = liste.length > 1 ? liste.filter((p) => p !== derniere) : liste;
  const phrase = possibles[Math.floor(Math.random() * possibles.length)];
  try {
    localStorage.setItem("refuge.dernierePhrase", phrase);
  } catch {}
  return phrase;
}

const MOTS_DOUX = [
  "Merci de t'être confié.",
  "Tes mots sont bien rangés. À bientôt.",
  "Prends soin de toi.",
  "Ton refuge t'attendra.",
  "Merci pour ce moment.",
  "C'est noté, en lieu sûr.",
  "À la prochaine page.",
  "Tout est gardé. Va en paix.",
  "Merci d'être passé.",
  "Ici, rien ne se perd.",
  "Le refuge garde tes mots au chaud.",
  "Reviens quand tu veux, le refuge est là.",
  "Le refuge veille sur tes mots.",
  "Ton refuge reste ouvert pour toi.",
];

function choisirMotDoux() {
  // De temps en temps, une petite stat absurde à la place du mot doux.
  if (typeof statsGlobales !== "undefined" && statsGlobales.length && Math.random() < 0.15) {
    return statsGlobales[Math.floor(Math.random() * statsGlobales.length)];
  }
  const h = new Date().getHours();
  const liste = [...MOTS_DOUX];
  if (h >= 21 || h < 4) liste.push("Bonne nuit.", "Repose-toi bien.", "Dors bien.");
  if (h >= 4 && h < 11) liste.push("Belle journée à toi.");
  let dernier = null;
  try {
    dernier = localStorage.getItem("refuge.dernierMotDoux");
  } catch {}
  const possibles = liste.filter((m) => m !== dernier);
  const mot = possibles[Math.floor(Math.random() * possibles.length)];
  try {
    localStorage.setItem("refuge.dernierMotDoux", mot);
  } catch {}
  return mot;
}

// ---------- L'éditeur : on écrit, la mise en forme apparaît tout de suite ----------
// Le journal est enregistré en texte simple (Markdown) :
//   # Titre   ## Sous-titre   - liste   **gras**   *italique*   ==surligné==   ![](photos/…jpg)
const editeur = document.querySelector("#texte");
const zoneDate = document.querySelector("#date");
const zoneEtat = document.querySelector("#etat");

document.execCommand("defaultParagraphSeparator", false, "p");

let dateCourante = versIso(journeeDuMoment());
let minuterie = null;
let dernierEnregistre = "";

function echapper(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function inlineVersHtml(texte) {
  return echapper(texte)
    .replace(/==(.+?)==/g, "<mark>$1</mark>")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\*([^*]+)\*/g, "<i>$1</i>");
}

function paragrapheVide() {
  const p = document.createElement("p");
  p.innerHTML = "<br>";
  return p;
}

// Renvoie les photos trouvées dans le texte (anciennes pages), qui vont désormais dans le coin photo.
function construireEditeur(md) {
  const photosTrouvees = [];
  editeur.innerHTML = "";
  const lignes = md.replace(/\r\n/g, "\n").split("\n");
  let liste = null;
  for (const ligne of lignes) {
    if (ligne.startsWith("- ")) {
      if (!liste) {
        liste = document.createElement("ul");
        editeur.append(liste);
      }
      const li = document.createElement("li");
      li.innerHTML = inlineVersHtml(ligne.slice(2)) || "<br>";
      liste.append(li);
      continue;
    }
    liste = null;
    const separation = ligne.match(RE_SEPARATEUR);
    if (separation) {
      editeur.append(creerSeparateur(separation[1].trim(), false));
      continue;
    }
    const question = ligne.match(RE_QUESTION);
    if (question) {
      editeur.append(creerQuestionPage(question[1].trim()));
      continue;
    }
    const photo = ligne.match(/^!\[[^\]]*\]\((photos\/[A-Za-z0-9._-]+)\)\s*$/);
    if (photo) {
      photosTrouvees.push(photo[1]);
      continue;
    }
    let el;
    if (ligne.startsWith("## ")) {
      el = document.createElement("h3");
      el.innerHTML = inlineVersHtml(ligne.slice(3));
    } else if (ligne.startsWith("# ")) {
      el = document.createElement("h2");
      el.innerHTML = inlineVersHtml(ligne.slice(2));
    } else {
      el = document.createElement("p");
      el.innerHTML = inlineVersHtml(ligne);
    }
    if (!el.innerHTML) el.innerHTML = "<br>";
    editeur.append(el);
  }
  if (!editeur.firstChild) editeur.append(paragrapheVide());
  majVide();
  return photosTrouvees;
}

function inlineVersMd(noeud) {
  let s = "";
  for (const n of noeud.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) {
      s += n.textContent.replace(/\u00a0/g, " ").replace(/\n/g, " ");
    } else if (n.nodeType === Node.ELEMENT_NODE) {
      const t = n.tagName;
      if (t === "BR" || t === "FIGURE" || t === "BUTTON") continue;
      const dedans = inlineVersMd(n);
      if (!dedans) continue;
      if (t === "B" || t === "STRONG") s += `**${dedans}**`;
      else if (t === "I" || t === "EM") s += `*${dedans}*`;
      else if (t === "MARK") s += `==${dedans}==`;
      else s += dedans;
    }
  }
  return s;
}

function editeurVersMarkdown() {
  const lignes = [];
  for (const n of editeur.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = n.textContent.replace(/\u00a0/g, " ");
      if (t.trim()) lignes.push(t);
      continue;
    }
    if (n.nodeType !== Node.ELEMENT_NODE) continue;
    const t = n.tagName;
    if (n.classList.contains("question-page")) {
      lignes.push(`<!-- question: ${(n.dataset.texte || "").replace(/-->/g, "")} -->`);
      continue;
    }
    if (n.classList.contains("separateur")) {
      lignes.push(`<!-- separateur: ${(n.dataset.texte || "").replace(/-->/g, "")} -->`);
      continue;
    }
    if (t === "FIGURE") {
      if (n.dataset.chemin) lignes.push(`![](${n.dataset.chemin})`);
    } else if (t === "UL" || t === "OL") {
      for (const li of n.querySelectorAll(":scope > li")) lignes.push("- " + inlineVersMd(li));
    } else if (t === "H2") {
      lignes.push("# " + inlineVersMd(n));
    } else if (t === "H3") {
      lignes.push("## " + inlineVersMd(n));
    } else {
      lignes.push(inlineVersMd(n));
    }
  }
  // Une séparation n'est gardée que si quelque chose a été écrit après elle.
  const sortie = [];
  let enAttente = null;
  let blancs = [];
  for (const l of lignes) {
    if (RE_SEPARATEUR.test(l)) {
      enAttente = l;
      blancs = [];
      continue;
    }
    if (enAttente && !l.trim()) {
      blancs.push(l);
      continue;
    }
    if (enAttente) {
      sortie.push(enAttente, ...blancs);
      enAttente = null;
      blancs = [];
    }
    sortie.push(l);
  }
  while (sortie.length && sortie[sortie.length - 1].trim() === "") sortie.pop();
  return sortie.join("\n");
}

// ---------- Plusieurs onglets pour un même jour ----------
// Dans le fichier du jour, chaque onglet commence par une ligne <!-- onglet: Nom -->
// (sauf le premier s'il n'a pas de nom) : un seul fichier, rien ne se perd.
const RE_ONGLET = /^<!-- onglet:(.*?)-->\s*$/;
const RE_SEPARATEUR = /^<!-- separateur:(.*?)-->\s*$/;
const RE_QUESTION = /^<!-- question:(.*?)-->\s*$/;

function creerQuestionPage(texte) {
  const p = document.createElement("p");
  p.className = "question-page";
  p.contentEditable = "false";
  p.dataset.texte = texte;
  p.textContent = texte;
  return p;
}
let onglets = [{ nom: "", md: "" }];
let ongletActif = 0;

function decouperOnglets(md) {
  const liste = [{ nom: "", lignes: [], marque: false }];
  for (const ligne of md.replace(/\r\n/g, "\n").split("\n")) {
    const m = ligne.match(RE_ONGLET);
    if (!m) {
      liste[liste.length - 1].lignes.push(ligne);
      continue;
    }
    const premier = liste[0];
    if (liste.length === 1 && !premier.marque && !premier.lignes.length) {
      premier.nom = m[1].trim();
      premier.marque = true;
    } else {
      liste.push({ nom: m[1].trim(), lignes: [], marque: true });
    }
  }
  return liste.map((o) => ({ nom: o.nom, md: o.lignes.join("\n").replace(/\n+$/, "") }));
}

function markdownDuJour() {
  onglets[ongletActif].md = editeurVersMarkdown();
  return onglets
    .map((o, i) => (i === 0 && !o.nom ? o.md : `<!-- onglet: ${o.nom} -->${o.md ? `\n${o.md}` : ""}`))
    .join("\n")
    .replace(/\n+$/, "");
}

// La phrase d'accueil reste en filigrane tant que la page est vide.
const accueil = document.querySelector("#accueil");
const phraseAccueil = document.querySelector("#phrase-accueil");
let introFinie = false;

function majVide() {
  const vide = editeur.textContent.trim() === "";
  editeur.classList.toggle("vide", vide);
  if (introFinie) {
    accueil.classList.toggle("integree", vide);
    accueil.classList.toggle("partie", !vide);
  }
}

function montrerAccueil() {
  introFinie = false;
  // De temps en temps, l'accueil propose d'écrire une lettre à son futur soi.
  const boutonLettre = document.querySelector("#accueil-lettre");
  const proposerLettre = Math.random() < 0.1;
  boutonLettre.hidden = !proposerLettre;
  phraseAccueil.textContent = proposerLettre
    ? "Et si tu écrivais quelques mots à toi, dans un an\u00a0?"
    : choisirPhrase();
  accueil.className = "accueil";
  clearTimeout(retraitAuto);
  retraitAuto = setTimeout(() => {
    introFinie = true;
    majVide();
    if (!ouvertExpres) basculerPanneau(false);
  }, 2000);
}

function blocCourant() {
  const sel = getSelection();
  if (!sel.rangeCount) return null;
  let n = sel.anchorNode;
  while (n && n.parentNode !== editeur) n = n.parentNode;
  return n && n.nodeType === Node.ELEMENT_NODE ? n : null;
}

function curseurDans(el, auDebut) {
  const r = document.createRange();
  r.selectNodeContents(el);
  r.collapse(auDebut);
  const s = getSelection();
  s.removeAllRanges();
  s.addRange(r);
}

// « # », « ## » ou « - » suivi d'une espace en début de ligne : titre, sous-titre ou liste.
function reglesDeSaisie() {
  const bloc = blocCourant();
  if (!bloc || (bloc.tagName !== "P" && bloc.tagName !== "DIV")) return;
  const texte = bloc.textContent.replace(/\u00a0/g, " ");
  let format = null;
  let prefixe = 0;
  if (texte.startsWith("## ")) [format, prefixe] = ["h3", 3];
  else if (texte.startsWith("# ")) [format, prefixe] = ["h2", 2];
  else if (texte.startsWith("- ")) [format, prefixe] = ["liste", 2];
  if (!format) return;

  const sel = getSelection();
  const avant = document.createRange();
  avant.setStart(bloc, 0);
  avant.setEnd(sel.anchorNode, sel.anchorOffset);
  if (avant.toString().length !== prefixe) return;

  const parcours = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
  let reste = prefixe;
  let noeud;
  while (reste > 0 && (noeud = parcours.nextNode())) {
    const enleve = Math.min(reste, noeud.textContent.length);
    noeud.textContent = noeud.textContent.slice(enleve);
    reste -= enleve;
  }
  if (!bloc.textContent) bloc.innerHTML = "<br>";
  curseurDans(bloc, true);
  if (format === "liste") document.execCommand("insertUnorderedList");
  else document.execCommand("formatBlock", false, format);
}

function brouillonCle(date) {
  return `refuge.brouillon.${date}`;
}

let minuterieBrouillon = null;
let enregistrementEnAttente = false;
async function enregistrer() {
  clearTimeout(minuterie);
  enregistrementEnAttente = false;
  clearTimeout(minuterieBrouillon); // on enregistre pour de vrai : le brouillon attendra un éventuel échec
  minuterieBrouillon = null;
  const contenu = markdownDuJour();
  if (contenu === dernierEnregistre) return;
  try {
    await invoke("save_entry", { date: dateCourante, content: contenu });
    dernierEnregistre = contenu;
    majJourDansCalendrier(contenu);
    try {
      const cle = brouillonCle(dateCourante);
      if (localStorage.getItem(cle) === contenu) localStorage.removeItem(cle);
    } catch {}
    zoneEtat.textContent = "";
    zoneEtat.classList.remove("erreur");
  } catch (e) {
    // Le texte reste gardé dans l'app en attendant, et on réessaie.
    try {
      localStorage.setItem(brouillonCle(dateCourante), contenu);
    } catch {}
    zoneEtat.textContent = "Enregistrement en attente… tes mots sont gardés ici.";
    zoneEtat.classList.add("erreur");
    minuterie = setTimeout(enregistrer, 3000);
  }
}

// Le brouillon de secours n'est plus réécrit à chaque touche : on attend une courte pause
// (la page entière est retranscrite à chaque fois, ce qui alourdissait la frappe sur les longues pages).
function ecrireBrouillon() {
  clearTimeout(minuterieBrouillon);
  minuterieBrouillon = null;
  try {
    localStorage.setItem(brouillonCle(dateCourante), markdownDuJour());
  } catch {}
}
// Une seule copie par pause : l'enregistrement sur le disque. Le brouillon de secours (dans l'app)
// n'est plus écrit puis effacé à chaque pause : seulement si l'enregistrement échoue, ou si la fenêtre
// se ferme pendant la courte pause.
function planifierEnregistrement() {
  enregistrementEnAttente = true;
  clearTimeout(minuterie);
  minuterie = setTimeout(enregistrer, 500);
}
window.addEventListener("pagehide", () => { if (enregistrementEnAttente) ecrireBrouillon(); });

editeur.addEventListener("input", (e) => {
  if (e.inputType === "insertText" && e.data === " ") reglesDeSaisie();
  nettoyerSeparateur();
  noterSaisie();
  majVide();
  planifierEnregistrement();
});
editeur.addEventListener("blur", enregistrer);

// Majuscule automatique au début d'un élément de liste ou d'un titre.
editeur.addEventListener("beforeinput", (e) => {
  if (e.inputType !== "insertText" || !e.data || e.data.length !== 1) return;
  const sel = getSelection();
  if (!sel.rangeCount) return;
  const n = sel.anchorNode;
  const el = n && (n.nodeType === Node.ELEMENT_NODE ? n : n.parentElement);
  const bloc = el && el.closest("li, h2, h3");
  if (!bloc || !editeur.contains(bloc)) return;
  if (bloc.textContent.replace(/\u00a0/g, " ").trim() !== "") return;
  const majuscule = e.data.toLocaleUpperCase("fr");
  if (majuscule === e.data) return;
  e.preventDefault();
  document.execCommand("insertText", false, majuscule);
});

// Le point du jour dans le calendrier : présent s'il y a du texte, une humeur ou une photo.
// Le calendrier n'est redessiné que si le point du jour change vraiment (apparaît, disparaît, change de couleur).
function majJourDansCalendrier(contenu) {
  const rempli =
    texteBrut(contenu ?? markdownDuJour()).trim() !== "" || !!meta.humeur || (meta.photos || []).length > 0;
  const avant = joursEcrits.has(dateCourante) ? joursEcrits.get(dateCourante) : undefined;
  const apres = rempli ? meta.humeur ?? null : undefined;
  if (avant === apres) return;
  if (rempli) joursEcrits.set(dateCourante, apres);
  else joursEcrits.delete(dateCourante);
  dessinerCalendrier();
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

function depuisIso(iso) {
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(a, m - 1, j);
}

// Ouvre la page d'un jour. À l'ouverture de l'app, avec la phrase d'accueil ;
// depuis le calendrier, sans (juste la page, en douceur).
async function ouvrirJournee(date, { accueil = true } = {}) {
  await enregistrer(); // on range d'abord la page qu'on quitte
  // Changement de jour en douceur : la page s'efface, on charge, elle réapparaît.
  const enDouceur = !accueil;
  if (enDouceur) document.body.classList.add("changement-jour");
  const attente = enDouceur ? pause(140) : Promise.resolve();
  const nouvelleDate = versIso(date);
  let fichier = "";
  try {
    [fichier] = await Promise.all([invoke("load_entry", { date: nouvelleDate }), attente]);
  } catch {
    await attente;
  }
  // On ne change de jour qu'une fois l'ancienne page effacée, pour ne rien mélanger.
  dateCourante = nouvelleDate;
  const aujourdhui = versIso(journeeDuMoment());
  const estAujourdhui = dateCourante === aujourdhui;
  const memeAnnee = date.getFullYear() === journeeDuMoment().getFullYear();
  zoneDate.textContent = versTexte(date) + (memeAnnee ? "" : ` ${date.getFullYear()}`);
  lienAujourdhui.hidden = estAujourdhui;
  document.body.classList.toggle("jour-passe", !estAujourdhui);
  // Filet de sécurité : si un brouillon plus complet existe (enregistrement interrompu), on le reprend.
  let contenu = fichier;
  let brouillon = null;
  try {
    brouillon = localStorage.getItem(brouillonCle(dateCourante));
  } catch {}
  if (brouillon && brouillon.length > fichier.length) contenu = brouillon;

  onglets = decouperOnglets(contenu);
  ongletActif = onglets.length - 1;
  const photosDuTexte = construireEditeur(onglets[ongletActif].md);
  dessinerOnglets();
  dernierEnregistre = fichier;
  if (accueil) {
    montrerAccueil();
  } else {
    document.querySelector("#accueil-lettre").hidden = true;
    phraseAccueil.textContent = estAujourdhui ? choisirPhrase() : "Rien d'écrit ce jour-là.";
    introFinie = true;
    majVide();
  }
  editeur.focus();
  curseurDans(editeur, false);
  montrerFinDuTexte();
  if (contenu !== fichier) enregistrer();
  if (estAujourdhui) proposerSeparateur();

  await chargerMeta();
  const nouvelles = photosDuTexte.filter((p) => !meta.photos.includes(p));
  if (nouvelles.length) {
    meta.photos.push(...nouvelles);
    afficherPhotos();
    enregistrerMeta();
    enregistrer();
  }
  chargerMeteo();
  dessinerCalendrier();
  chercherSouvenir();
  verifierLettreArrivee();
  if (enDouceur) requestAnimationFrame(() => document.body.classList.remove("changement-jour"));
}

// ---------- Photo du jour : en haut à droite de la page ----------
const coinPhotos = document.querySelector("#photos");
const cadre = document.querySelector("#cadre");
const imagesEnMemoire = new Map();

// ---------- Le style de chaque photo : bord ondulé et fixation, tirés au hasard ----------
// Chaque photo a sa « graine » : même graine = même style. Elle est gardée dans la page.
function graineDe(texte) {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hasard(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Un bord de papier irrégulier, dessiné à neuf pour chaque photo.
function bordOndule(alea) {
  const cotes = [
    { de: [0, 0], a: [100, 0], n: [0, 1] },
    { de: [100, 0], a: [100, 100], n: [-1, 0] },
    { de: [100, 100], a: [0, 100], n: [0, -1] },
    { de: [0, 100], a: [0, 0], n: [1, 0] },
  ];
  const f = (p) => p.map((v) => v.toFixed(1)).join(",");
  const d = [];
  for (const c of cotes) {
    const point = (t, k) => [
      c.de[0] + (c.a[0] - c.de[0]) * t + c.n[0] * k,
      c.de[1] + (c.a[1] - c.de[1]) * t + c.n[1] * k,
    ];
    const nb = 5 + Math.floor(alea() * 5);
    const arrets = [0, 1];
    for (let i = 1; i < nb; i++) arrets.push(0.05 + alea() * 0.9);
    arrets.sort((x, y) => x - y);
    if (!d.length) d.push(`M${f(point(0, 1.5))}`);
    for (let i = 0; i < arrets.length - 1; i++) {
      const milieu = (arrets[i] + arrets[i + 1]) / 2;
      d.push(`Q${f(point(milieu, alea() * 4.2))} ${f(point(arrets[i + 1], 0.8 + alea() * 2.2))}`);
    }
  }
  d.push("Z");
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path d='${d.join(" ")}' fill='black'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const FIXATIONS = ["ruban", "ruban", "deux-rubans", "punaise", "trombone", "coins"];
// Toujours dans la famille terre cuite.
const TEINTES_RUBAN = [
  "rgba(217, 119, 74, 0.45)",
  "rgba(194, 85, 42, 0.38)",
  "rgba(232, 145, 95, 0.5)",
  "rgba(242, 176, 130, 0.65)",
];

function appliquerStyle(fig, cadrePhoto, graine) {
  const alea = hasard(graine);
  const masque = bordOndule(alea);
  cadrePhoto.style.webkitMaskImage = masque;
  cadrePhoto.style.maskImage = masque;

  const type = FIXATIONS[Math.floor(alea() * FIXATIONS.length)];
  const fixation = document.createElement("span");
  fixation.className = `fixation ${type}`;
  fixation.setAttribute("aria-hidden", "true");
  fixation.style.setProperty("--teinte", TEINTES_RUBAN[Math.floor(alea() * TEINTES_RUBAN.length)]);
  fixation.style.setProperty("--angle", `${(alea() * 16 - 8).toFixed(1)}deg`);
  if (type === "trombone") {
    fixation.innerHTML =
      '<svg viewBox="0 0 14 34" width="14" height="34"><path d="M4 10v17a3 3 0 0 0 6 0V6a4.5 4.5 0 0 0-9 0v20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }
  fig.append(fixation);
}

function creerPolaroid(chemin) {
  const fig = document.createElement("figure");
  fig.className = "polaroid";
  const img = document.createElement("img");
  img.alt = "Photo du jour";
  // La photo est posée dans un cadre aux bords ondulés.
  const cadrePhoto = document.createElement("span");
  cadrePhoto.className = "photo-cadre";
  cadrePhoto.append(img);
  fig.append(cadrePhoto);

  const graine = (meta.styles && meta.styles[chemin]) ?? graineDe(chemin);
  appliquerStyle(fig, cadrePhoto, graine);

  // Au survol : une petite flèche pour tirer un autre style au hasard.
  const changer = document.createElement("button");
  changer.type = "button";
  changer.className = "changer-style";
  changer.setAttribute("aria-label", "Changer le style de la photo");
  changer.innerHTML =
    '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4.5h-4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  changer.addEventListener("click", () => {
    memoriser("style de la photo");
    if (!meta.styles || typeof meta.styles !== "object") meta.styles = {};
    meta.styles[chemin] = Math.floor(Math.random() * 4294967295);
    // On change le style sur place : la photo reste agrandie sous la souris.
    const ancienne = fig.querySelector(".fixation");
    if (ancienne) ancienne.remove();
    appliquerStyle(fig, cadrePhoto, meta.styles[chemin]);
    enregistrerMeta();
  });
  fig.append(changer);

  const retirer = document.createElement("button");
  retirer.type = "button";
  retirer.className = "retirer";
  retirer.textContent = "Retirer";
  retirer.addEventListener("click", () => {
    memoriser("photo retirée");
    meta.photos = meta.photos.filter((p) => p !== chemin);
    afficherPhotos();
    enregistrerMeta();
  });
  fig.append(retirer);
  const dateDeLaPhoto = dateCourante;
  if (imagesEnMemoire.has(chemin)) {
    img.src = imagesEnMemoire.get(chemin);
  } else {
    invoke("read_photo", { date: dateDeLaPhoto, chemin })
      .then((b64) => {
        const src = `data:image/jpeg;base64,${b64}`;
        imagesEnMemoire.set(chemin, src);
        img.src = src;
      })
      .catch(() => fig.classList.add("introuvable"));
  }
  return fig;
}

function afficherPhotos() {
  const photos = Array.isArray(meta.photos) ? meta.photos : [];
  coinPhotos.innerHTML = "";
  // Les trois dernières, en petite pile.
  for (const chemin of photos.slice(-3)) coinPhotos.append(creerPolaroid(chemin));
  coinPhotos.hidden = photos.length === 0;
  const aAjouter = document.querySelector("#photo-a-ajouter");
  const coche = document.querySelector("#coche-photo");
  if (aAjouter) aAjouter.hidden = photos.length > 0;
  // Une icône SVG n'a pas la propriété « hidden » : on passe par l'attribut.
  if (coche) coche.toggleAttribute("hidden", photos.length === 0);
  cadre.classList.toggle("avec-photo", photos.length > 0);
}

// On réduit la photo (1600 px max) pour garder l'app légère.
async function preparerImage(fichier) {
  const image = await createImageBitmap(fichier);
  const ratio = Math.min(1, 1600 / Math.max(image.width, image.height));
  const toile = document.createElement("canvas");
  toile.width = Math.round(image.width * ratio);
  toile.height = Math.round(image.height * ratio);
  toile.getContext("2d").drawImage(image, 0, 0, toile.width, toile.height);
  const dataUrl = toile.toDataURL("image/jpeg", 0.85);
  return { dataUrl, base64: dataUrl.split(",")[1] };
}

async function ajouterPhoto(fichier) {
  try {
    const { dataUrl, base64 } = await preparerImage(fichier);
    const chemin = await invoke("save_photo", { date: dateCourante, data: base64 });
    imagesEnMemoire.set(chemin, dataUrl);
    memoriser("photo ajoutée");
    if (!Array.isArray(meta.photos)) meta.photos = [];
    meta.photos.push(chemin);
    afficherPhotos();
    enregistrerMeta();
  } catch {
    zoneEtat.textContent = "Cette photo n'a pas pu être ajoutée.";
    zoneEtat.classList.add("erreur");
  }
}

// Coller : une image devient une photo, un texte arrive sans mise en forme parasite.
editeur.addEventListener("paste", (e) => {
  const elements = [...(e.clipboardData?.items || [])];
  const image = elements.find((i) => i.kind === "file" && i.type.startsWith("image/"));
  e.preventDefault();
  if (image) {
    ajouterPhoto(image.getAsFile());
    return;
  }
  const texte = e.clipboardData.getData("text/plain");
  if (texte) document.execCommand("insertText", false, texte);
});

// Glisser-déposer une photo sur la page.
function contientUneImage(e) {
  const types = [...(e.dataTransfer?.types || [])];
  return types.includes("Files") || types.includes("text/uri-list");
}

window.addEventListener("dragover", (e) => {
  if (contientUneImage(e)) e.preventDefault();
});

window.addEventListener("drop", async (e) => {
  if (!contientUneImage(e)) return;
  e.preventDefault();
  if (!(await autoriserModification())) return;
  const fichier = [...(e.dataTransfer.files || [])].find((f) => f.type.startsWith("image/"));
  if (fichier) {
    ajouterPhoto(fichier);
    return;
  }
  const lien = e.dataTransfer.getData("text/uri-list");
  if (lien) {
    try {
      const blob = await (await fetch(lien.split("\n")[0].trim())).blob();
      if (!blob.type.startsWith("image/")) throw new Error();
      ajouterPhoto(blob);
    } catch {
      zoneEtat.textContent =
        "Cette image ne se laisse pas glisser. Fais plutôt clic droit › Copier l'image, puis Ctrl+V.";
      zoneEtat.classList.add("erreur");
    }
  }
});

const choixPhoto = document.querySelector("#choix-photo");
// (La photo s'ajoute en la collant ou en la glissant sur la page.)
choixPhoto.addEventListener("change", () => {
  const fichier = choixPhoto.files && choixPhoto.files[0];
  if (fichier) ajouterPhoto(fichier);
  choixPhoto.value = "";
});

// ---------- Les à-côtés du jour (météo, musiques) ----------
let meta = {};

async function chargerMeta() {
  try {
    meta = JSON.parse(await invoke("load_meta", { date: dateCourante })) || {};
  } catch {
    meta = {};
  }
  if (!Array.isArray(meta.musiques)) meta.musiques = [];
  if (!Array.isArray(meta.photos)) meta.photos = [];
  afficherMusiques();
  afficherPhotos();
  afficherHumeur();
  afficherSpeciales();
  afficherTroisChoses();
  afficherTitre();
}

async function enregistrerMeta() {
  try {
    await invoke("save_meta", { date: dateCourante, content: JSON.stringify(meta) });
  } catch {}
}

// ---------- Ctrl+Z / Ctrl+Y : revenir en arrière sur les petits gestes ----------
// Humeur, musiques, photos, bulles, trois petites choses… Avant chaque geste,
// on garde une photo de l'état ; Ctrl+Z la remet, Ctrl+Y refait le geste.
// Le texte de la page garde son propre Ctrl+Z, celui de Windows.
const pileAnnuler = [];
const pileRefaire = [];
let dernierGeste = 0;
let derniereSaisieTexte = 0;
document.addEventListener(
  "input",
  (e) => {
    if (e.isTrusted) derniereSaisieTexte = Date.now();
  },
  true,
);

function memoriser(libelle, type = "meta") {
  let entree;
  if (type === "tete") entree = { type, libelle, etat: JSON.stringify(tete) };
  else if (type === "texte") entree = { type, libelle, date: dateCourante, etat: markdownDuJour() };
  else entree = { type, libelle, date: dateCourante, etat: JSON.stringify(meta) };
  pileAnnuler.push(entree);
  if (pileAnnuler.length > 80) pileAnnuler.shift();
  pileRefaire.length = 0;
  dernierGeste = Date.now();
}

async function etatPour(entree) {
  if (entree.type === "tete") return { ...entree, etat: JSON.stringify(tete) };
  if (entree.type === "texte") {
    if (entree.date === dateCourante) return { ...entree, etat: markdownDuJour() };
    let etat = "";
    try {
      etat = await invoke("load_entry", { date: entree.date });
    } catch {}
    return { ...entree, etat };
  }
  if (entree.date === dateCourante) return { ...entree, etat: JSON.stringify(meta) };
  let etat = "{}";
  try {
    etat = await invoke("load_meta", { date: entree.date });
  } catch {}
  return { ...entree, etat };
}

async function retablir(entree) {
  if (entree.type === "texte") {
    if (entree.date === dateCourante) {
      onglets = decouperOnglets(entree.etat);
      ongletActif = Math.min(ongletActif, onglets.length - 1);
      construireEditeur(onglets[ongletActif].md);
      dessinerOnglets();
      await enregistrer();
    } else {
      await invoke("save_entry", { date: entree.date, content: entree.etat }).catch(() => {});
    }
    return;
  }
  if (entree.type === "tete") {
    tete = JSON.parse(entree.etat);
    if (!Array.isArray(tete.soirees)) tete.soirees = [];
    enregistrerTete();
    if (!calqueVider.hidden) dessinerNuages();
    afficherSpeciales();
    return;
  }
  if (entree.date === dateCourante) {
    meta = JSON.parse(entree.etat) || {};
    if (!Array.isArray(meta.musiques)) meta.musiques = [];
    if (!Array.isArray(meta.photos)) meta.photos = [];
    afficherMusiques();
    afficherPhotos();
    afficherHumeur();
    afficherSpeciales();
    afficherTroisChoses();
    afficherTitre();
    await enregistrerMeta();
    majJourDansCalendrier();
  } else {
    // Le geste concernait un autre jour : on le remet sans quitter la page.
    await invoke("save_meta", { date: entree.date, content: entree.etat }).catch(() => {});
    chargerJours();
  }
}

let enCours = false;
async function annulerGeste() {
  if (enCours || !pileAnnuler.length) return;
  enCours = true;
  const entree = pileAnnuler.pop();
  pileRefaire.push(await etatPour(entree));
  await retablir(entree);
  dernierGeste = Date.now();
  enCours = false;
  petitRetour(`Annulé · ${entree.libelle}`, "annuler");
  montrerRamener();
}

async function refaireGeste() {
  if (enCours || !pileRefaire.length) return;
  enCours = true;
  const entree = pileRefaire.pop();
  pileAnnuler.push(await etatPour(entree));
  await retablir(entree);
  dernierGeste = Date.now();
  enCours = false;
  petitRetour(`Rétabli · ${entree.libelle}`, "refaire");
  montrerRamener();
}

// Un petit mot discret en bas de l'écran, qui s'efface tout seul.
const zoneRetour = document.querySelector("#petit-retour");
let minuteurRetour = null;
function petitRetour(texte, sens) {
  zoneRetour.querySelector(".petit-retour-texte").textContent = texte;
  zoneRetour.classList.toggle("refaire", sens === "refaire");
  zoneRetour.classList.add("visible");
  clearTimeout(minuteurRetour);
  minuteurRetour = setTimeout(() => zoneRetour.classList.remove("visible"), 2200);
}

window.addEventListener(
  "keydown",
  (e) => {
    if (!e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k !== "z" && k !== "y") return;
    const refaire = k === "y" || e.shiftKey;
    if (!(refaire ? pileRefaire : pileAnnuler).length) return;
    if (reponseAvertissement) return;
    // Dans un champ de texte où l'on vient d'écrire, c'est le texte qu'on annule.
    const a = document.activeElement;
    const dansTexte =
      a && (a.isContentEditable || a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && a.type === "text"));
    if (dansTexte && derniereSaisieTexte > dernierGeste) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (refaire) refaireGeste();
    else annulerGeste();
  },
  true,
);

// ---------- Le panneau de droite ----------
const panneau = document.querySelector("#panneau");
const onglet = document.querySelector("#onglet");
let ouvertExpres = false;

// ---------- Les panneaux glissent (sans recalculer la page à chaque image) ----------
// On note où est chaque élément, on change la disposition d'un coup (un seul recalcul),
// puis chacun glisse de son ancienne place à la nouvelle par un simple déplacement,
// que la carte graphique fait seule. Un nouveau clic en plein mouvement repart d'où on en est.
const SUIVENT_LES_PANNEAUX =
  ".panneau-interieur, #onglet, #onglet-gauche, .page, #accueil > *, .renard, .patte, .reglages, .compteur-mots, .fenetre-souvenir";
function glisserEnDouceur(changer) {
  const lent = document.body.classList.contains("repli-doux"); // mode concentration du plein écran
  const els = [...document.querySelectorAll(SUIVENT_LES_PANNEAUX)];
  const avant = els.map((el) => el.getBoundingClientRect());
  for (const el of els) for (const a of el.getAnimations()) if (a.id === "glisse") a.cancel();
  changer();
  els.forEach((el, i) => {
    const r0 = avant[i];
    if (!r0.width && !r0.height) return; // caché : rien à faire glisser
    const dx = r0.left - el.getBoundingClientRect().left;
    if (Math.abs(dx) < 0.5) return;
    const a = el.animate([{ transform: `translateX(${dx}px)` }, { transform: "translateX(0)" }], {
      duration: lent ? 1600 : 300,
      easing: lent ? "cubic-bezier(0.77, 0, 0.175, 1)" : "cubic-bezier(0.32, 0.72, 0, 1)",
      composite: "add",
    });
    a.id = "glisse";
  });
}

function basculerPanneau(ouvert) {
  glisserEnDouceur(() => {
    panneau.classList.toggle("ouvert", ouvert);
    document.body.classList.toggle("panneau-ouvert", ouvert);
  });
  onglet.setAttribute("aria-expanded", String(ouvert));
  onglet.setAttribute("aria-label", ouvert ? "Masquer le panneau" : "Afficher le panneau");
}

// Visible à l'ouverture, il se replie en même temps que la phrase d'accueil se fond dans la page.
let retraitAuto = null;

editeur.addEventListener("input", () => {
  if (!ouvertExpres && panneau.classList.contains("ouvert")) {
    basculerPanneau(false);
  }
});

onglet.addEventListener("click", () => {
  const ouvrir = !panneau.classList.contains("ouvert");
  ouvertExpres = ouvrir;
  basculerPanneau(ouvrir);
  editeur.focus();
});

// ---------- Météo (Open-Meteo, gratuit, sans compte) ----------
const zoneMeteo = document.querySelector("#meteo");
const formVille = document.querySelector("#form-ville");
const champVille = document.querySelector("#ville");
const boutonChangerVille = document.querySelector("#changer-ville");

const CIELS = {
  0: "Ciel dégagé", 1: "Plutôt dégagé", 2: "Quelques nuages", 3: "Ciel couvert",
  45: "Brouillard", 48: "Brouillard givrant",
  51: "Petite bruine", 53: "Bruine", 55: "Bruine dense",
  56: "Bruine verglaçante", 57: "Bruine verglaçante",
  61: "Petite pluie", 63: "Pluie", 65: "Forte pluie",
  66: "Pluie verglaçante", 67: "Pluie verglaçante",
  71: "Quelques flocons", 73: "Neige", 75: "Forte neige", 77: "Grésil",
  80: "Averses", 81: "Averses", 82: "Fortes averses",
  85: "Averses de neige", 86: "Averses de neige",
  95: "Orage", 96: "Orage et grêle", 99: "Orage et grêle",
};

function lireLieu() {
  try {
    return JSON.parse(localStorage.getItem("refuge.lieu"));
  } catch {
    return null;
  }
}

// Une petite icône pour chaque temps (soleil, nuages, pluie…), en terre cuite.
const ICONES_METEO = {
  soleil:
    '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  lune: '<path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z"/>',
  eclaircie:
    '<path d="M9 4.5v1.3M4.8 9H3.5M5.9 5.9l.9.9M12.6 6.8a3.5 3.5 0 0 0-6.1 3"/><path d="M9.5 19h8a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.4 1.5A2.8 2.8 0 0 0 9.5 19z"/>',
  nuage: '<path d="M7.5 18h9a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.4 1.8A3.1 3.1 0 0 0 7.5 18z"/>',
  brouillard: '<path d="M4 9h16M6 13h12M4 17h16"/>',
  pluie:
    '<path d="M7.5 14h9a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.4 1.8A3.1 3.1 0 0 0 7.5 14z"/><path d="M9 17l-1 2.5M13 17l-1 2.5M17 17l-1 2.5"/>',
  neige:
    '<path d="M7.5 13h9a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.4 1.8A3.1 3.1 0 0 0 7.5 13z"/><path d="M9 17h.01M12 19h.01M15 17h.01M12 15.5h.01"/>',
  orage:
    '<path d="M7.5 14h9a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.4 1.8A3.1 3.1 0 0 0 7.5 14z"/><path d="M12.5 14l-2 3.5h3l-2 3.5"/>',
};

function iconeDuTemps(code) {
  const h = new Date().getHours();
  const nuit = h >= 20 || h < 7;
  if (code === 0 || code === 1) return nuit ? "lune" : "soleil";
  if (code === 2) return nuit ? "nuage" : "eclaircie";
  if (code === 3) return "nuage";
  if (code === 45 || code === 48) return "brouillard";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "neige";
  if (code >= 95) return "orage";
  if (code >= 51) return "pluie";
  return "nuage";
}

function afficherMeteo(m) {
  zoneMeteo.innerHTML = "";
  // Les anciennes pages n'ont pas gardé le code du temps : on le retrouve d'après son nom.
  let code = m.code;
  if (code === undefined) {
    const trouve = Object.entries(CIELS).find(([, nom]) => nom === m.ciel);
    code = trouve ? Number(trouve[0]) : 3;
  }
  // L'icône suffit à dire le temps ; son nom reste lisible pour les lecteurs d'écran.
  const icone = document.createElement("span");
  icone.className = "icone-meteo";
  icone.innerHTML = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${m.ciel}">${ICONES_METEO[iconeDuTemps(code)]}</svg>`;
  zoneMeteo.append(icone);
  const texte = document.createElement("span");
  texte.className = "temps";
  texte.textContent = `${m.temperature}°C`;
  zoneMeteo.append(texte);
  if (m.ville) {
    const v = document.createElement("span");
    v.className = "ville";
    v.textContent = m.ville;
    zoneMeteo.append(v);
  }
}

async function chargerMeteo() {
  const lieu = lireLieu();
  const estAujourdhui = dateCourante === versIso(journeeDuMoment());

  // Une page passée garde la météo notée ce jour-là (et n'en invente pas).
  if (!estAujourdhui) {
    formVille.hidden = true;
    boutonChangerVille.hidden = true;
    if (meta.meteo) afficherMeteo(meta.meteo);
    else zoneMeteo.textContent = "—";
    return;
  }
  if (!lieu) {
    let sansMeteo = false;
    try {
      sansMeteo = localStorage.getItem("refuge.sansMeteo") === "oui";
    } catch {}
    zoneMeteo.textContent = sansMeteo ? "—" : "";
    formVille.hidden = sansMeteo;
    boutonChangerVille.hidden = !sansMeteo;
    return;
  }
  formVille.hidden = true;
  boutonChangerVille.hidden = false;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lieu.lat}&longitude=${lieu.lon}&current=temperature_2m,weather_code&timezone=auto`;
    const reponse = await fetch(url);
    const donnees = await reponse.json();
    const m = {
      code: donnees.current.weather_code,
      ciel: CIELS[donnees.current.weather_code] ?? "Temps variable",
      temperature: Math.round(donnees.current.temperature_2m),
      ville: lieu.nom,
    };
    afficherMeteo(m);
    if (!meta.meteo) {
      meta.meteo = m;
      enregistrerMeta();
    }
  } catch {
    if (meta.meteo) afficherMeteo(meta.meteo);
    else zoneMeteo.textContent = "hors ligne";
  }
}

formVille.addEventListener("submit", async (e) => {
  e.preventDefault();
  const nom = champVille.value.trim();
  if (!nom) return;
  zoneMeteo.textContent = "…";
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(nom)}&count=1&language=fr`;
    const donnees = await (await fetch(url)).json();
    const r = donnees.results && donnees.results[0];
    if (!r) {
      zoneMeteo.textContent = "";
      champVille.placeholder = "Ville introuvable, essaie encore";
      return;
    }
    localStorage.setItem(
      "refuge.lieu",
      JSON.stringify({ nom: r.name, lat: r.latitude, lon: r.longitude }),
    );
    champVille.value = "";
    chargerMeteo();
  } catch {
    zoneMeteo.textContent = "hors ligne";
  }
});

// La croix du formulaire : on renonce, et tout redevient comme avant.
document.querySelector("#annuler-ville").addEventListener("click", () => {
  champVille.value = "";
  if (!lireLieu()) {
    try {
      localStorage.setItem("refuge.sansMeteo", "oui");
    } catch {}
  }
  chargerMeteo();
});

boutonChangerVille.addEventListener("click", () => {
  formVille.hidden = false;
  boutonChangerVille.hidden = true;
  champVille.focus();
});

// ---------- Humeur du jour ----------
// Chaque humeur a sa couleur et sa petite icône, comme une météo intérieure.
const ICONES = {
  soleil:
    '<circle cx="12" cy="12" r="3.6"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M6 18l1.4-1.4M16.6 7.4L18 6"/>',
  feuille: '<path d="M6 18C6 10.5 11 6 18.5 5.5 18 13 13 18 6 18z"/><path d="M6 18l6.5-6.5"/>',
  nuage: '<path d="M7.5 17h8.5a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.5 1.6A2.8 2.8 0 0 0 7.5 17z"/>',
  lune: '<path d="M18.5 14.5A7 7 0 1 1 9.5 5.5a5.5 5.5 0 0 0 9 9z"/>',
  pluie:
    '<path d="M7.5 13.5h8.5a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.5 1.6A2.8 2.8 0 0 0 7.5 13.5z"/><path d="M9 16.5l-1 2.5M12.5 16.5l-1 2.5M16 16.5l-1 2.5"/>',
};

const HUMEURS = [
  { id: "rayonnant", nom: "Rayonnant", couleur: "#F2B35A", icone: "soleil" },
  { id: "serein", nom: "Serein", couleur: "#9CC5A1", icone: "feuille" },
  { id: "mitige", nom: "Mitigé", couleur: "#D9C7AE", icone: "nuage" },
  { id: "fatigue", nom: "Fatigué", couleur: "#9DB4CF", icone: "lune" },
  { id: "lourd", nom: "Le cœur lourd", couleur: "#8E8AA8", icone: "pluie" },
];
const zoneHumeurs = document.querySelector("#humeurs");
const texteHumeur = document.querySelector("#titre-humeur");

function afficherHumeur() {
  zoneHumeurs.innerHTML = "";
  for (const h of HUMEURS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "humeur-bouton";
    b.style.backgroundColor = h.couleur;
    b.setAttribute("aria-label", h.nom);
    b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[h.icone]}</svg>`;
    // Au survol, le nom de l'humeur s'écrit à la place de la question.
    const apercu = () => changerTexteHumeur(h.nom);
    b.addEventListener("mouseenter", apercu);
    b.addEventListener("focus", apercu);
    b.addEventListener("mouseleave", texteHumeurParDefaut);
    b.addEventListener("blur", texteHumeurParDefaut);
    b.setAttribute("aria-pressed", String(meta.humeur === h.id));
    b.addEventListener("click", async () => {
      // Un jour passé garde son humeur, sauf si on confirme vouloir la changer.
      if (dateCourante !== aujourdhuiIso() && !humeursAutorisees.has(dateCourante)) {
        const ok = await demander(
          `Tu es sur le point de changer l'humeur du ${versTexte(depuisIso(dateCourante))}. Le faire quand même ?`,
          "Oui, la changer",
          "Annuler",
        );
        if (!ok) return;
        humeursAutorisees.add(dateCourante);
      }
      // Un second clic sur la même humeur l'enlève.
      const avant = meta.humeur;
      memoriser("changement d'humeur");
      meta.humeur = meta.humeur === h.id ? undefined : h.id;
      noterChangementHumeur(avant, meta.humeur);
      afficherHumeur();
      enregistrerMeta();
      majJourDansCalendrier();
    });
    zoneHumeurs.append(b);
  }
  texteHumeurParDefaut();
  dessinerFilHumeur();
}

// ---------- Le fil de l'humeur : chaque changement de la journée ----------
const boutonFilHumeur = document.querySelector("#ouvrir-fil-humeur");
const filHumeur = document.querySelector("#fil-humeur");

function noterChangementHumeur(avant, apres) {
  if (!Array.isArray(meta.humeursJournee)) meta.humeursJournee = [];
  const fil = meta.humeursJournee;
  // Une humeur choisie avant que le fil existe : on la garde comme « plus tôt ».
  if (!fil.length && avant) fil.push({ humeur: avant, heure: null });
  fil.push({ humeur: apres ?? null, heure: heureMaintenant() });
}

function dessinerFilHumeur() {
  const fil = Array.isArray(meta.humeursJournee) ? meta.humeursJournee : [];
  boutonFilHumeur.hidden = fil.length < 2;
  if (fil.length < 2) {
    filHumeur.hidden = true;
    boutonFilHumeur.setAttribute("aria-expanded", "false");
    boutonFilHumeur.classList.remove("actif");
  }
  filHumeur.innerHTML = "";
  for (const [i, e] of fil.entries()) {
    const li = document.createElement("li");
    const heure = document.createElement("span");
    heure.className = "fil-heure";
    heure.textContent = e.heure || "plus tôt";
    li.append(heure);
    const h = HUMEURS.find((x) => x.id === e.humeur);
    const point = document.createElement("span");
    point.className = "fil-point";
    if (h) {
      point.style.backgroundColor = h.couleur;
      point.innerHTML = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[h.icone]}</svg>`;
    } else point.classList.add("vide-point");
    li.append(point);
    const nom = document.createElement("span");
    nom.className = "fil-nom";
    nom.textContent = h ? h.nom : "humeur retirée";
    li.append(nom);
    // Une petite croix en bout de ligne, au survol, pour effacer ce changement.
    const effacer = document.createElement("button");
    effacer.type = "button";
    effacer.className = "effacer-fil";
    effacer.setAttribute("aria-label", `Effacer ce changement d'humeur${e.heure ? ` de ${e.heure}` : ""}`);
    effacer.innerHTML =
      '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>';
    effacer.addEventListener("click", () => effacerChangementHumeur(i));
    li.append(effacer);
    filHumeur.append(li);
  }
}

// Effacer le dernier changement revient à l'humeur d'avant ;
// effacer un changement plus ancien le retire simplement du fil.
async function effacerChangementHumeur(i) {
  const fil = meta.humeursJournee;
  if (!Array.isArray(fil) || !fil[i]) return;
  const dernier = i === fil.length - 1;
  const humeurApres = dernier ? (fil[i - 1]?.humeur ?? undefined) : meta.humeur;
  if (humeurApres !== meta.humeur && dateCourante !== aujourdhuiIso() && !humeursAutorisees.has(dateCourante)) {
    const ok = await demander(
      `Tu es sur le point de changer l'humeur du ${versTexte(depuisIso(dateCourante))}. Le faire quand même ?`,
      "Oui, la changer",
      "Annuler",
    );
    if (!ok) return;
    humeursAutorisees.add(dateCourante);
  }
  memoriser("humeur effacée de l'historique");
  fil.splice(i, 1);
  meta.humeur = humeurApres;
  const ouvert = !filHumeur.hidden;
  afficherHumeur();
  if (ouvert && fil.length >= 2) filHumeur.hidden = false;
  enregistrerMeta();
  majJourDansCalendrier();
}

boutonFilHumeur.addEventListener("click", () => {
  const ouvrir = filHumeur.hidden;
  filHumeur.hidden = !ouvrir;
  boutonFilHumeur.setAttribute("aria-expanded", String(ouvrir));
  boutonFilHumeur.classList.toggle("actif", ouvrir);
});

// Le titre de la catégorie est la question ; au survol, il dit l'humeur choisie.
const blocHumeur = document.querySelector("#bloc-humeur");
function texteHumeurParDefaut() {
  const choisie = HUMEURS.find((h) => h.id === meta.humeur);
  // Espace insécable avant « ? » et « : », pour qu'ils ne partent jamais seuls à la ligne.
  changerTexteHumeur(
    choisie && blocHumeur.matches(":hover")
      ? choisie.nom
      : "Comment te sens-tu\u00a0?",
  );
}
blocHumeur.addEventListener("mouseenter", texteHumeurParDefaut);
blocHumeur.addEventListener("mouseleave", texteHumeurParDefaut);

// Le texte s'efface doucement, change, puis réapparaît.
let fonduHumeur = null;
function changerTexteHumeur(texte) {
  if (texteHumeur.textContent === texte && !texteHumeur.classList.contains("fondu")) return;
  clearTimeout(fonduHumeur);
  texteHumeur.classList.add("fondu");
  fonduHumeur = setTimeout(() => {
    texteHumeur.textContent = texte;
    texteHumeur.classList.remove("fondu");
  }, 90);
}

// ---------- Musique du moment ----------
const listeMusiques = document.querySelector("#musiques");
const musiquesVide = document.querySelector("#musiques-vide");

// Les morceaux les plus écoutés pendant l'écriture passent en tête.
function musiquesTriees() {
  return [...meta.musiques].sort(
    (a, b) => (b.fois || 1) - (a.fois || 1) || (b.duree || 0) - (a.duree || 0),
  );
}

function majDebordementMusiques() {
  const deborde = listeMusiques.scrollHeight - listeMusiques.clientHeight > 2;
  const enBas = listeMusiques.scrollTop + listeMusiques.clientHeight >= listeMusiques.scrollHeight - 2;
  listeMusiques.classList.toggle("deborde", deborde && !enBas);
}
listeMusiques.addEventListener("scroll", majDebordementMusiques);

function afficherMusiques() {
  listeMusiques.innerHTML = "";
  for (const m of musiquesTriees()) {
    const li = document.createElement("li");
    // Le titre lui-même s'illumine au survol ; un clic l'ouvre dans Spotify.
    const texte = document.createElement("button");
    texte.type = "button";
    texte.className = "titre-musique";
    texte.title = "";
    texte.setAttribute("aria-label", `Écouter ${m.titre}${m.artiste ? ` de ${m.artiste}` : ""} dans Spotify`);
    texte.append(m.titre);
    if (m.artiste) {
      const a = document.createElement("span");
      a.className = "artiste";
      a.textContent = ` — ${m.artiste}`;
      texte.append(a);
    }
    texte.addEventListener("click", () => {
      invoke("ouvrir_spotify", { recherche: `${m.titre} ${m.artiste || ""}` }).catch(() => {});
    });
    li.append(texte);

    // Une petite croix ronde au survol, pour retirer un morceau de la liste.
    const retirer = document.createElement("button");
    retirer.type = "button";
    retirer.className = "retirer-musique";
    retirer.setAttribute("aria-label", `Retirer ${m.titre} de la liste`);
    retirer.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>';
    retirer.addEventListener("click", () => {
      memoriser("musique retirée");
      meta.musiques = meta.musiques.filter((x) => x !== m);
      // On s'en souvient, pour qu'elle ne revienne pas si elle joue encore.
      if (!Array.isArray(meta.musiquesRetirees)) meta.musiquesRetirees = [];
      meta.musiquesRetirees.push({ titre: m.titre, artiste: m.artiste });
      afficherMusiques();
      enregistrerMeta();
    });
    li.append(retirer);
    listeMusiques.append(li);
  }
  musiquesVide.hidden = meta.musiques.length > 0;
  requestAnimationFrame(majDebordementMusiques);
}

async function noterMusique() {
  // Seulement pour la page du jour.
  if (dateCourante !== versIso(journeeDuMoment())) return;
  if (!Array.isArray(meta.musiques)) return;
  let morceau = null;
  try {
    morceau = await invoke("now_playing");
  } catch {}
  if (!morceau) {
    dernierMorceau = null;
    return;
  }
  const cle = `${morceau.titre}\u0000${morceau.artiste}`;
  // Une nouvelle écoute commence quand le morceau change.
  const nouvelleEcoute = cle !== dernierMorceau;
  dernierMorceau = cle;
  const retiree = (meta.musiquesRetirees || []).some(
    (m) => m.titre === morceau.titre && m.artiste === morceau.artiste,
  );
  if (retiree) return;
  let m = meta.musiques.find((x) => x.titre === morceau.titre && x.artiste === morceau.artiste);
  const avantTri = musiquesTriees().indexOf(m);
  if (!m) {
    m = { titre: morceau.titre, artiste: morceau.artiste, fois: 0, duree: 0 };
    meta.musiques.push(m);
  }
  if (nouvelleEcoute) m.fois = (m.fois || (avantTri >= 0 ? 1 : 0)) + 1;
  else m.fois = m.fois || 1;
  m.duree = (m.duree || 0) + 15;
  // On ne redessine que si la liste change vraiment (nouveau titre ou nouvel ordre).
  if (avantTri < 0 || musiquesTriees().indexOf(m) !== avantTri) afficherMusiques();
  enregistrerMeta();
}
let dernierMorceau = null;

setInterval(noterMusique, 15000);
setTimeout(noterMusique, 2000);

// (L'enregistrement au fil de la frappe est déjà branché plus haut : une seule fois suffit.)

// Ctrl+S : rien à faire, tout est déjà gardé, mais on rassure.
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key.toLowerCase() === "s") {
    e.preventDefault();
    enregistrer();
  }
});

// Si l'app reste ouverte après 4 h du matin, on passe à la nouvelle page
// (seulement si tu étais sur la page du jour, pas si tu relisais un jour passé).
let journeeReelle = versIso(journeeDuMoment());
chaqueMinute(() => {
  const nouvelle = versIso(journeeDuMoment());
  if (nouvelle !== journeeReelle) {
    const etaitSurAujourdhui = dateCourante === journeeReelle;
    journeeReelle = nouvelle;
    if (etaitSurAujourdhui) ouvrirJournee(journeeDuMoment());
    else dessinerCalendrier();
  }
});

// ---------- Le calendrier, dans le panneau de gauche ----------
const panneauGauche = document.querySelector("#panneau-gauche");
const ongletGauche = document.querySelector("#onglet-gauche");
const titreMois = document.querySelector("#titre-mois");
const grilleJours = document.querySelector("#grille-jours");
const lienAujourdhui = document.querySelector("#lien-aujourdhui");
let joursEcrits = new Map(); // "AAAA-MM-JJ" -> humeur (ou null)
let moisAffiche = journeeDuMoment();
moisAffiche.setDate(1);

function basculerPanneauGauche(ouvert) {
  glisserEnDouceur(() => {
    panneauGauche.classList.toggle("ouvert", ouvert);
    document.body.classList.toggle("gauche-ouvert", ouvert);
  });
  ongletGauche.setAttribute("aria-expanded", String(ouvert));
  ongletGauche.setAttribute("aria-label", ouvert ? "Masquer le calendrier" : "Afficher le calendrier");
}

ongletGauche.addEventListener("click", () => {
  const ouvrir = !panneauGauche.classList.contains("ouvert");
  if (ouvrir) {
    moisAffiche = depuisIso(dateCourante);
    moisAffiche.setDate(1);
    chargerJours();
  }
  basculerPanneauGauche(ouvrir);
});

async function chargerJours() {
  try {
    const liste = await invoke("list_days");
    joursEcrits = new Map(liste.map((j) => [j.date, j.humeur ?? null]));
  } catch {}
  dessinerCalendrier();
}

function dessinerCalendrier() {
  if (!grilleJours) return;
  const annee = moisAffiche.getFullYear();
  const mois = moisAffiche.getMonth();
  titreMois.textContent = `${MOIS[mois]} ${annee}`;
  grilleJours.innerHTML = "";
  const aujourdhui = versIso(journeeDuMoment());
  const decalage = (new Date(annee, mois, 1).getDay() + 6) % 7; // la semaine commence lundi
  for (let i = 0; i < decalage; i++) grilleJours.append(document.createElement("span"));
  const nbJours = new Date(annee, mois + 1, 0).getDate();
  for (let j = 1; j <= nbJours; j++) {
    const iso = versIso(new Date(annee, mois, j));
    const b = document.createElement("button");
    b.type = "button";
    b.className = "jour";
    b.textContent = j;
    if (iso === aujourdhui) b.classList.add("aujourdhui");
    if (iso === dateCourante) {
      b.classList.add("selectionne");
      b.setAttribute("aria-current", "date");
    }
    if (joursEcrits.has(iso)) {
      b.classList.add("ecrit");
      const h = HUMEURS.find((x) => x.id === joursEcrits.get(iso));
      b.style.setProperty("--point", h ? h.couleur : "var(--terre-cuite)");
    }
    if (iso > aujourdhui) {
      b.disabled = true;
    } else {
      b.addEventListener("click", () => ouvrirJournee(depuisIso(iso), { accueil: false }));
    }
    b.setAttribute("aria-label", versTexte(new Date(annee, mois, j)));
    grilleJours.append(b);
  }
  // Pas de mois futur.
  const moisActuel = journeeDuMoment();
  document.querySelector("#mois-suivant").disabled =
    annee > moisActuel.getFullYear() ||
    (annee === moisActuel.getFullYear() && mois >= moisActuel.getMonth());
}

document.querySelector("#mois-precedent").addEventListener("click", () => {
  moisAffiche.setMonth(moisAffiche.getMonth() - 1);
  dessinerCalendrier();
});
document.querySelector("#mois-suivant").addEventListener("click", () => {
  moisAffiche.setMonth(moisAffiche.getMonth() + 1);
  dessinerCalendrier();
});

function revenirAujourdhui() {
  moisAffiche = journeeDuMoment();
  moisAffiche.setDate(1);
  ouvrirJournee(journeeDuMoment(), { accueil: false });
}
lienAujourdhui.addEventListener("click", revenirAujourdhui);

chargerJours();

document.querySelector("#ouvrir-dossier").addEventListener("click", () => {
  invoke("open_journal_folder").catch(() => {});
});

// ---------- Le renard et les réglages ----------
const renard = document.querySelector("#renard");
const patte = document.querySelector("#patte");
const fenetreReglages = document.querySelector("#reglages");
const optionRenard = document.querySelector("#option-renard");

try {
  optionRenard.checked = localStorage.getItem("refuge.renard") !== "non";
} catch {}

function majRenard() {
  const h = new Date().getHours();
  const tard = h >= 22 || h < 7;
  const visible = optionRenard.checked;
  renard.classList.toggle("eveille", !tard); // la nuit, il dort
  renard.classList.toggle("cache", !visible);
  renard.inert = !visible;
  patte.hidden = visible;
}

optionRenard.addEventListener("change", () => {
  try {
    localStorage.setItem("refuge.renard", optionRenard.checked ? "oui" : "non");
  } catch {}
  majRenard();
});
chaqueMinute(majRenard);
majRenard();

function ouvrirReglages(ouvrir) {
  fenetreReglages.hidden = !ouvrir;
  renard.setAttribute("aria-expanded", String(ouvrir));
  if (!ouvrir) editeur.focus();
}

function sautille() {
  renard.classList.remove("saute");
  void renard.offsetWidth;
  renard.classList.add("saute");
  setTimeout(() => renard.classList.remove("saute"), 1800);
  for (let i = 0; i < 5; i++) {
    const e = document.createElement("span");
    e.className = "etincelle";
    e.style.left = `${24 + Math.random() * 18}px`;
    e.style.top = `${8 + Math.random() * 10}px`;
    e.style.setProperty("--dx", `${Math.round(Math.random() * 40 - 20)}px`);
    e.style.animationDelay = `${i * 0.08}s`;
    renard.append(e);
    setTimeout(() => e.remove(), 1600);
  }
}

// Un clic sur le renard : il bondit, ses oreilles frétillent, des étoiles s'envolent… et les réglages s'ouvrent.
renard.addEventListener("click", () => {
  const ouvrir = fenetreReglages.hidden;
  sautille();
  setTimeout(() => ouvrirReglages(ouvrir), ouvrir ? 350 : 0);
});
patte.addEventListener("click", () => ouvrirReglages(fenetreReglages.hidden));
document.querySelector("#fermer-reglages").addEventListener("click", () => ouvrirReglages(false));

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !fenetreReglages.hidden) ouvrirReglages(false);
});
document.addEventListener("mousedown", (e) => {
  if (fenetreReglages.hidden) return;
  if (fenetreReglages.contains(e.target) || renard.contains(e.target) || patte.contains(e.target)) return;
  ouvrirReglages(false);
});

// Quand tu reviens après un moment, il lève la tête.
let parti = null;
window.addEventListener("blur", () => (parti = Date.now()));
window.addEventListener("focus", () => {
  if (parti && Date.now() - parti > 60000) {
    renard.classList.remove("coucou");
    void renard.offsetWidth;
    renard.classList.add("coucou");
  }
  parti = null;
});

// =====================================================================
//                    Les pages spéciales et le reste
// =====================================================================

const aujourdhuiIso = () => versIso(journeeDuMoment());

function ouvrirCalque(el) {
  el.hidden = false;
}
// Les calques se referment en fondu, jamais d'un coup.
function fermerCalque(el) {
  if (el.hidden || el.classList.contains("en-fermeture")) return;
  el.classList.add("en-fermeture");
  setTimeout(() => {
    el.hidden = true;
    el.classList.remove("en-fermeture");
  }, 320);
  editeur.focus();
}

// Ajoute un texte à la fin de la page du jour (en ouvrant la page du jour si besoin).
async function ajouterAuJournal(texte) {
  if (dateCourante !== aujourdhuiIso()) await ouvrirJournee(journeeDuMoment(), { accueil: false });
  const vide = editeur.textContent.trim() === "";
  if (vide) editeur.innerHTML = "";
  else editeur.append(paragrapheVide());
  for (const ligne of texte.split("\n")) {
    const p = document.createElement("p");
    p.textContent = ligne;
    if (!ligne) p.innerHTML = "<br>";
    editeur.append(p);
  }
  majVide();
  planifierEnregistrement();
  curseurDans(editeur, false);
}

// ---------- Ctrl + H : la touche pudeur (tout se floute d'un coup) ----------
// Ctrl + H à nouveau, ou un clic n'importe où, et tout redevient net.
const voilePudeur = document.querySelector("#voile-pudeur");
let focusAvantPudeur = null;
function basculerPudeur(floute = !document.body.classList.contains("pudeur")) {
  if (floute) {
    focusAvantPudeur = document.activeElement;
    // Le curseur quitte la page : une touche tapée par mégarde n'écrit rien sous le flou.
    if (focusAvantPudeur && focusAvantPudeur.blur) focusAvantPudeur.blur();
  }
  document.body.classList.toggle("pudeur", floute);
  voilePudeur.hidden = !floute;
  if (!floute) {
    const el = focusAvantPudeur && document.contains(focusAvantPudeur) ? focusAvantPudeur : editeur;
    focusAvantPudeur = null;
    el.focus({ preventScroll: true });
  }
}
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "h") {
    e.preventDefault();
    basculerPudeur();
  }
});
voilePudeur.addEventListener("mousedown", (e) => {
  e.preventDefault();
  basculerPudeur(false);
});

// ---------- Recherche ----------
const calqueRecherche = document.querySelector("#recherche");
const champRecherche = document.querySelector("#champ-recherche");
const zoneResultats = document.querySelector("#resultats");
let toutesLesPages = null;
let minuterieRecherche = null;

function sansAccents(c) {
  return c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Le texte sans la mise en forme (titres, listes, gras, photos).
function texteBrut(md) {
  return md
    .split("\n")
    .filter((l) => !/^!\[/.test(l) && !/^<!-- /.test(l))
    .map((l) => l.replace(/^#{1,2} /, "").replace(/^- /, "").replace(/\*\*?/g, "").replace(/==/g, ""))
    .filter((l) => l.trim())
    .join(" · ");
}

function extraitAutour(texte, requete) {
  // On cherche sans tenir compte des accents ni des majuscules.
  let normal = "";
  const positions = [];
  for (let i = 0; i < texte.length; i++) {
    const n = sansAccents(texte[i]);
    for (const c of n) {
      normal += c;
      positions.push(i);
    }
  }
  const q = [...requete].map(sansAccents).join("");
  const trouve = normal.indexOf(q);
  if (trouve < 0) return null;
  const debut = positions[trouve];
  const fin = positions[Math.min(trouve + q.length - 1, positions.length - 1)] + 1;
  let a = Math.max(0, debut - 70);
  let b = Math.min(texte.length, fin + 90);
  if (a > 0) a = texte.indexOf(" ", a) + 1 || a;
  if (b < texte.length) b = texte.lastIndexOf(" ", b) > fin ? texte.lastIndexOf(" ", b) : b;
  const morceau = (t) => echapper(t);
  return (
    (a > 0 ? "… " : "") +
    morceau(texte.slice(a, debut)) +
    "<mark>" +
    morceau(texte.slice(debut, fin)) +
    "</mark>" +
    morceau(texte.slice(fin, b)) +
    (b < texte.length ? " …" : "")
  );
}

function periodeDe(iso) {
  const jour = depuisIso(iso);
  const auj = journeeDuMoment();
  const ecart = Math.round((auj - jour) / 86400000);
  if (ecart < 7) return "Cette semaine";
  if (jour.getFullYear() === auj.getFullYear() && jour.getMonth() === auj.getMonth()) return "Ce mois-ci";
  if (jour.getFullYear() === auj.getFullYear()) {
    const saison = ["Hiver", "Hiver", "Printemps", "Printemps", "Printemps", "Été", "Été", "Été", "Automne", "Automne", "Automne", "Hiver"];
    return `${saison[jour.getMonth()]} ${jour.getFullYear()}`;
  }
  const ans = auj.getFullYear() - jour.getFullYear();
  return ans === 1 ? `L'an dernier · ${jour.getFullYear()}` : `Il y a ${ans} ans · ${jour.getFullYear()}`;
}

async function ouvrirRecherche() {
  ouvrirCalque(calqueRecherche);
  champRecherche.value = "";
  zoneResultats.innerHTML = "";
  champRecherche.focus();
  try {
    toutesLesPages = (await invoke("all_entries")).map((p) => ({ date: p.date, texte: texteBrut(p.texte) }));
  } catch {
    toutesLesPages = [];
  }
}

function afficherResultats(tout = false) {
  const q = champRecherche.value.trim();
  zoneResultats.innerHTML = "";
  if (q.length < 2 || !toutesLesPages) return;
  const trouves = [];
  for (const p of toutesLesPages) {
    const extrait = extraitAutour(p.texte, q);
    if (extrait) trouves.push({ ...p, extrait });
  }
  if (!trouves.length) {
    const rien = document.createElement("p");
    rien.className = "vide";
    rien.textContent = "Rien trouvé pour l'instant. Essaie un autre mot ?";
    zoneResultats.append(rien);
    return;
  }
  const visibles = tout ? trouves : trouves.slice(0, 6);
  let periodeCourante = null;
  for (const r of visibles) {
    const periode = periodeDe(r.date);
    if (periode !== periodeCourante) {
      periodeCourante = periode;
      const titre = document.createElement("p");
      titre.className = "periode";
      titre.textContent = periode;
      zoneResultats.append(titre);
    }
    const carte = document.createElement("button");
    carte.type = "button";
    carte.className = "carte";
    const bloc = document.createElement("span");
    bloc.className = "carte-texte";
    const d = depuisIso(r.date);
    bloc.innerHTML = `<span class="carte-date">${versTexte(d)} ${d.getFullYear()}</span><span class="carte-extrait">${r.extrait}</span>`;
    carte.append(bloc);
    carte.addEventListener("click", () => {
      fermerCalque(calqueRecherche);
      ouvrirJournee(d, { accueil: false });
    });
    zoneResultats.append(carte);
    // La photo du jour en miniature, s'il y en a une.
    invoke("load_meta", { date: r.date })
      .then((t) => {
        const m = JSON.parse(t);
        if (m.titre) {
          const titreCarte = document.createElement("span");
          titreCarte.className = "carte-titre";
          titreCarte.textContent = m.titre;
          bloc.querySelector(".carte-date").after(titreCarte);
        }
        const chemin = m.photos && m.photos[0];
        if (!chemin) return;
        return invoke("read_photo", { date: r.date, chemin }).then((b64) => {
          const img = document.createElement("img");
          img.alt = "";
          img.src = `data:image/jpeg;base64,${b64}`;
          carte.append(img);
        });
      })
      .catch(() => {});
  }
  if (!tout && trouves.length > visibles.length) {
    const plus = document.createElement("button");
    plus.type = "button";
    plus.className = "lien voir-plus";
    plus.textContent = `Voir les autres (${trouves.length - visibles.length})`;
    plus.addEventListener("click", () => afficherResultats(true));
    zoneResultats.append(plus);
  }
}

champRecherche.addEventListener("input", () => {
  clearTimeout(minuterieRecherche);
  minuterieRecherche = setTimeout(() => afficherResultats(), 150);
});
document.querySelector("#ouvrir-recherche").addEventListener("click", ouvrirRecherche);
document.querySelector("#fermer-recherche").addEventListener("click", () => fermerCalque(calqueRecherche));
calqueRecherche.addEventListener("mousedown", (e) => {
  if (e.target === calqueRecherche) fermerCalque(calqueRecherche);
});
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key.toLowerCase() === "f") {
    e.preventDefault();
    ouvrirRecherche();
  }
  if (e.key === "Escape" && !calqueRecherche.hidden) fermerCalque(calqueRecherche);
});

// ---------- Souvenir : il y a un mois, six mois, un an… ----------
const blocSouvenir = document.querySelector("#bloc-souvenir");

document.querySelector("#fermer-souvenir").addEventListener("click", () => {
  blocSouvenir.classList.add("en-fermeture");
  setTimeout(() => {
    blocSouvenir.hidden = true;
    blocSouvenir.classList.remove("en-fermeture");
  }, 320);
  try {
    localStorage.setItem("refuge.souvenirFerme", dateCourante);
  } catch {}
});

async function chercherSouvenir() {
  blocSouvenir.hidden = true;
  if (dateCourante !== aujourdhuiIso()) return;
  try {
    if (localStorage.getItem("refuge.souvenirFerme") === dateCourante) return;
  } catch {}
  const auj = journeeDuMoment();
  const candidats = [
    [12, "Il y a un an jour pour jour, tu écrivais :"],
    [6, "Il y a six mois, tu écrivais :"],
    [1, "Il y a un mois, tu écrivais :"],
  ];
  for (const [mois, intro] of candidats) {
    const d = new Date(auj);
    d.setMonth(d.getMonth() - mois);
    const iso = versIso(d);
    let texte = "";
    try {
      texte = texteBrut(await invoke("load_entry", { date: iso }));
    } catch {}
    if (!texte.trim()) continue;
    const phrase = (texte.match(/^.{20,}?[.!?…](\s|$)/) || [texte])[0];
    const court = phrase.length > 150 ? phrase.slice(0, phrase.lastIndexOf(" ", 150)) + "…" : phrase;
    document.querySelector("#souvenir-intro").textContent = intro;
    document.querySelector("#souvenir-extrait").textContent = `« ${court.trim()} »`;
    document.querySelector("#souvenir-relire").onclick = () => {
      blocSouvenir.hidden = true;
      ouvrirJournee(d, { accueil: false });
    };
    blocSouvenir.hidden = false;
    return;
  }
}

// ---------- Pages spéciales du jour, dans le panneau de droite ----------
function heureMaintenant() {
  const d = new Date();
  return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`;
}

// Range une page spéciale gardée avec la page du jour (pas dans le texte).
async function garderPageSpeciale(element) {
  const jour = aujourdhuiIso();
  const entree = { ...element, heure: heureMaintenant() };
  if (dateCourante === jour) {
    if (!Array.isArray(meta.speciales)) meta.speciales = [];
    meta.speciales.push(entree);
    await enregistrerMeta();
  } else {
    let m = {};
    try {
      m = JSON.parse(await invoke("load_meta", { date: jour }));
    } catch {}
    if (!Array.isArray(m.speciales)) m.speciales = [];
    m.speciales.push(entree);
    await invoke("save_meta", { date: jour, content: JSON.stringify(m) }).catch(() => {});
  }
  afficherSpeciales();
}

function afficherLecture(entete, texte) {
  document.querySelector("#lecture-entete").textContent = entete;
  document.querySelector("#lecture-texte").textContent = texte;
  ouvrirCalque(document.querySelector("#lecture-lettre"));
}

const ICONE_ENVOL =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 3.5l7 1.6-2.6 11.2-7-1.6z"/><path d="M14.4 4.4l-.6 2.6 2.6.6"/><path d="M3 18.5c2.2-.6 3.8-.6 5.6 0M5 21.5c2.2-.6 4-.6 6 0"/></svg>';
const ICONE_BULLES =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="8" cy="14" r="3.5"/><circle cx="15.5" cy="9" r="4.5"/><circle cx="17" cy="17" r="2"/></svg>';
const ICONE_LETTRE =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M4 7l8 6 8-6"/></svg>';

function afficherSpeciales() {
  const bloc = document.querySelector("#bloc-speciales");
  const liste = document.querySelector("#liste-speciales");
  if (!bloc || !liste) return;
  liste.innerHTML = "";
  const ajouter = (icone, texte, action, heure = null) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "speciale-item";
    b.innerHTML = icone;
    const libelle = document.createElement("span");
    libelle.className = "libelle";
    libelle.textContent = texte;
    b.append(libelle);
    if (heure) {
      const h = document.createElement("span");
      h.className = "heure";
      h.textContent = heure;
      b.append(h);
    }
    if (action) b.addEventListener("click", action);
    else b.disabled = true;
    liste.append(b);
  };
  for (const s of (Array.isArray(meta.speciales) ? meta.speciales : [])) {
    if (s.type === "envol") {
      ajouter(
        ICONE_ENVOL,
        "Page envolée",
        () => afficherLecture(`Page envolée · gardée à ${s.heure}`, s.texte),
        s.heure,
      );
    }
  }
  const soiree = (tete.soirees || []).find((x) => x.date === dateCourante && x.bulles.length);
  if (soiree) {
    const n = soiree.bulles.length;
    const quand = dateCourante === aujourdhuiIso() ? "de ce soir" : "de ce jour-là";
    ajouter(ICONE_BULLES, `Les bulles ${quand}`, () => ouvrirVider({ jour: dateCourante }), String(n));
  }
  for (const l of (lettres.liste || []).filter((x) => x.ecriteLe === dateCourante)) {
    if (l.ouverte) {
      ajouter(ICONE_LETTRE, "La lettre écrite ce jour-là", () => lireLettre(l));
    } else {
      ajouter(ICONE_LETTRE, "Une lettre scellée a été écrite ce jour", null);
    }
  }
  bloc.hidden = liste.children.length === 0;
}

// ---------- La page qui s'envole ----------
const calqueEnvol = document.querySelector("#envol");
const texteEnvol = document.querySelector("#envol-texte");
const zoneEnvol = document.querySelector("#envol-zone");
let lignesEnvolees = [];

function envolerLigne(ligne, delai = 0) {
  if (!ligne.trim()) return;
  const el = document.createElement("div");
  el.className = "ligne-envolee";
  el.textContent = ligne;
  el.style.top = "0px";
  el.style.setProperty("--derive", `${Math.round(Math.random() * 80 - 20)}px`);
  el.style.animationDelay = `${delai}s`;
  zoneEnvol.append(el);
  setTimeout(() => el.remove(), 2800 + delai * 1000);
}

// Un double invisible du champ, pour savoir où tombent les retours à la ligne.
const miroirEnvol = document.createElement("div");
miroirEnvol.className = "envol-miroir";
zoneEnvol.append(miroirEnvol);
const HAUTEUR_LIGNE = 20 * 1.8;

function lignesVisuelles(texte) {
  miroirEnvol.style.width = `${texteEnvol.clientWidth}px`;
  miroirEnvol.textContent = texte + "\u200b";
  return Math.max(1, Math.round(miroirEnvol.offsetHeight / HAUTEUR_LIGNE));
}

// Où se termine la première ligne affichée ?
function finPremiereLigne(texte) {
  const retour = texte.indexOf("\n");
  let derniereCoupure = -1;
  for (let i = 1; i <= texte.length; i++) {
    if (retour >= 0 && i > retour) return retour + 1;
    if (lignesVisuelles(texte.slice(0, i)) > 1) {
      return derniereCoupure > 0 ? derniereCoupure : i - 1;
    }
    if (texte[i - 1] === " ") derniereCoupure = i;
  }
  return texte.length;
}

// Deux lignes au plus : la plus ancienne s'envole, et on écrit toujours sur la dernière.
const LIGNES_ENVOL = 2;
function verifierEnvol() {
  let texte = texteEnvol.value;
  let change = false;
  let parties = 0;
  while (lignesVisuelles(texte) > LIGNES_ENVOL) {
    const fin = finPremiereLigne(texte);
    const morceau = texte.slice(0, fin);
    lignesEnvolees.push(morceau.replace(/\n$/, ""));
    envolerLigne(morceau.replace(/\n$/, ""));
    texte = texte.slice(fin);
    change = true;
    parties++;
  }
  if (change) {
    texteEnvol.value = texte;
    texteEnvol.setSelectionRange(texte.length, texte.length);
    // Les lignes restantes glissent doucement vers le haut au lieu de sauter.
    texteEnvol.classList.remove("glisse");
    texteEnvol.style.transform = `translateY(${parties * HAUTEUR_LIGNE}px)`;
    void texteEnvol.offsetWidth;
    texteEnvol.classList.add("glisse");
    texteEnvol.style.transform = "translateY(0)";
  }
  // Le texte se pose en bas : la ligne en cours reste toujours à la même hauteur.
  texteEnvol.style.paddingTop = `${(LIGNES_ENVOL - lignesVisuelles(texte)) * HAUTEUR_LIGNE}px`;
}

function ouvrirEnvol() {
  lignesEnvolees = [];
  texteEnvol.value = "";
  ouvrirCalque(calqueEnvol);
  verifierEnvol();
  texteEnvol.focus();
}

function fermerEnvol() {
  lignesEnvolees = [];
  texteEnvol.value = "";
  fermerCalque(calqueEnvol);
}

texteEnvol.addEventListener("input", verifierEnvol);
document.querySelector("#ouvrir-envol").addEventListener("click", ouvrirEnvol);
document.querySelector("#envol-garder").addEventListener("click", async () => {
  const tout = [...lignesEnvolees, texteEnvol.value].join("\n").trim();
  fermerEnvol();
  if (tout) await garderPageSpeciale({ type: "envol", texte: tout });
});
document.querySelector("#envol-partir").addEventListener("click", () => {
  texteEnvol.value.split("\n").forEach((l, i) => envolerLigne(l, i * 0.12));
  texteEnvol.value = "";
  setTimeout(fermerEnvol, 1600);
});

// ---------- Lettre à mon futur moi ----------
const calqueLettre = document.querySelector("#lettre");
const texteLettre = document.querySelector("#lettre-texte");
const feuilleLettre = calqueLettre.querySelector(".feuille");
const messageScelle = document.querySelector("#lettre-scellee");
let delaiMois = 12;
let lettres = { liste: [] };

async function chargerLettres() {
  try {
    lettres = JSON.parse(await invoke("load_doc", { nom: "lettres" }));
  } catch {}
  if (!Array.isArray(lettres.liste)) lettres.liste = [];
  verifierLettreArrivee();
  afficherSpeciales();
}

function verifierLettreArrivee() {
  const carte = document.querySelector("#lettre-arrivee");
  const arrivee = lettres.liste.find((l) => !l.ouverte && l.ouvrirLe <= aujourdhuiIso());
  carte.hidden = !arrivee || dateCourante !== aujourdhuiIso();
  if (!arrivee) return;
  const ecrite = depuisIso(arrivee.ecriteLe);
  document.querySelector("#lettre-arrivee-texte").textContent =
    `Une lettre de toi t'attend, écrite le ${versTexte(ecrite)} ${ecrite.getFullYear()}.`;
  document.querySelector("#lettre-arrivee-ouvrir").onclick = () => lireLettre(arrivee);
}

async function lireLettre(lettre) {
  let texte = "";
  try {
    texte = await invoke("read_letter", { id: lettre.id });
  } catch {
    texte = "Cette lettre n'a pas pu être ouverte.";
  }
  const ecrite = depuisIso(lettre.ecriteLe);
  afficherLecture(`Une lettre de toi, écrite le ${versTexte(ecrite)} ${ecrite.getFullYear()}`, texte);
  lettre.ouverte = true;
  invoke("save_doc", { nom: "lettres", contenu: JSON.stringify(lettres) }).catch(() => {});
  verifierLettreArrivee();
}

document.querySelector("#lecture-fermer").addEventListener("click", () =>
  fermerCalque(document.querySelector("#lecture-lettre")),
);

function ouvrirLettre() {
  feuilleLettre.classList.remove("scellee");
  messageScelle.hidden = true;
  try {
    texteLettre.value = localStorage.getItem("refuge.brouillonLettre") || "";
  } catch {}
  ouvrirCalque(calqueLettre);
  texteLettre.focus();
}

texteLettre.addEventListener("input", () => {
  try {
    localStorage.setItem("refuge.brouillonLettre", texteLettre.value);
  } catch {}
});

for (const puce of calqueLettre.querySelectorAll(".puce")) {
  puce.addEventListener("click", () => {
    calqueLettre.querySelectorAll(".puce").forEach((p) => p.classList.remove("choisie"));
    puce.classList.add("choisie");
    delaiMois = puce.dataset.mois === "surprise" ? "surprise" : Number(puce.dataset.mois);
  });
}

document.querySelector("#ouvrir-lettre").addEventListener("click", ouvrirLettre);
document.querySelector("#lettre-annuler").addEventListener("click", () => fermerCalque(calqueLettre));
document.querySelector("#lettre-sceller").addEventListener("click", async () => {
  const texte = texteLettre.value.trim();
  if (!texte) return;
  const ecriteLe = aujourdhuiIso();
  const ouverture = journeeDuMoment();
  const surprise = delaiMois === "surprise";
  if (surprise) {
    // Une date tirée au hasard, entre trois mois et trois ans : tu ne la connaîtras pas.
    ouverture.setDate(ouverture.getDate() + 90 + Math.floor(Math.random() * 1005));
  } else {
    ouverture.setMonth(ouverture.getMonth() + delaiMois);
  }
  const ouvrirLe = versIso(ouverture);
  const id = `${ecriteLe}-${Date.now().toString(36)}`;
  try {
    await invoke("save_letter", { id, contenu: texte });
    lettres.liste.push({ id, ecriteLe, ouvrirLe, ouverte: false, surprise });
    await invoke("save_doc", { nom: "lettres", contenu: JSON.stringify(lettres) });
  } catch {
    messageScelle.textContent = "La lettre n'a pas pu être scellée.";
    messageScelle.hidden = false;
    return;
  }
  try {
    localStorage.removeItem("refuge.brouillonLettre");
  } catch {}
  feuilleLettre.classList.add("scellee");
  setTimeout(() => {
    messageScelle.textContent = surprise
      ? "Ta lettre attend son jour. Elle reviendra quand tu ne l'attendras plus."
      : `Ta lettre attend son jour : le ${versTexte(ouverture)} ${ouverture.getFullYear()}.`;
    messageScelle.hidden = false;
  }, 600);
  setTimeout(() => {
    fermerCalque(calqueLettre);
    chargerLettres();
  }, 3200);
});

// La lettre proposée de temps en temps par la phrase d'accueil.
document.querySelector("#accueil-lettre").addEventListener("click", ouvrirLettre);

// ---------- Vider ma tête ----------
const calqueVider = document.querySelector("#vider");
const champVider = document.querySelector("#vider-texte");
const zoneNuages = document.querySelector("#nuages");
let tete = { soirees: [] };

const NATURES = [
  { id: "a-faire", mots: ["appeler", "acheter", "penser a", "faire", "envoyer", "payer", "reserver", "prendre", "rdv", "rendez-vous", "ranger", "finir", "preparer", "repondre", "recuperer", "il faut", "je dois", "ne pas oublier"] },
  { id: "inquietude", mots: ["peur", "inquiet", "inquiete", "stress", "angoiss", "si jamais", "pourvu", "j'ai peur", "crains", "doute", "triste", "fatigue", "seul"] },
  { id: "idee", mots: ["idee", "et si", "pourquoi pas", "envie", "projet", "imaginer", "creer", "essayer", "un jour"] },
];

function natureDe(texte) {
  const t = sansAccents(texte);
  for (const n of NATURES) if (n.mots.some((m) => t.includes(m))) return n.id;
  return "autre";
}

function motsDe(texte) {
  return new Set(
    sansAccents(texte)
      .split(/[^a-z0-9]+/)
      .filter((m) => m.length > 2),
  );
}

// Deux pensées sont « la même » si elles partagent l'essentiel de leurs mots.
function ressemble(a, b) {
  const A = motsDe(a);
  const B = motsDe(b);
  if (!A.size || !B.size) return sansAccents(a).trim() === sansAccents(b).trim();
  let commun = 0;
  for (const m of A) if (B.has(m)) commun++;
  return commun / Math.min(A.size, B.size) >= 0.6;
}

async function chargerTete() {
  try {
    tete = JSON.parse(await invoke("load_doc", { nom: "vider-ma-tete" }));
  } catch {}
  if (!Array.isArray(tete.soirees)) tete.soirees = [];
}

function enregistrerTete() {
  invoke("save_doc", { nom: "vider-ma-tete", contenu: JSON.stringify(tete) }).catch(() => {});
}

function nomDeSoiree(iso) {
  const auj = aujourdhuiIso();
  if (iso === auj) return "Ce soir";
  const hier = journeeDuMoment();
  hier.setDate(hier.getDate() - 1);
  if (iso === versIso(hier)) return "Hier";
  return versTexte(depuisIso(iso));
}

let jourSeulVider = null;

function dessinerNuages(nouvelleBulle = null) {
  zoneNuages.innerHTML = "";
  const soirees = [...tete.soirees]
    .filter((s) => s.bulles.length && (!jourSeulVider || s.date === jourSeulVider))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7);
  soirees.forEach((s, age) => {
    const nuage = document.createElement("section");
    nuage.className = "nuage";
    // Les nuages des soirs passés s'éloignent doucement.
    nuage.style.transform = `scale(${Math.max(0.65, 1 - age * 0.08)})`;
    nuage.style.opacity = String(Math.max(0.5, 1 - age * 0.1));
    const titre = document.createElement("p");
    titre.className = "nuage-date";
    titre.textContent = nomDeSoiree(s.date);
    nuage.append(titre);
    const zone = document.createElement("div");
    zone.className = "bulles";
    nuage.append(zone);
    zoneNuages.append(nuage);

    const elements = s.bulles.map((b) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `bulle ${b.nature}`;
      const texte = document.createElement("span");
      texte.textContent = b.texte;
      el.append(texte);
      el.style.setProperty("--poids", String(Math.min(b.poids || 1, 5)));
      el.style.visibility = "hidden";
      el.setAttribute("aria-label", `${b.texte}, cliquer pour faire éclater la bulle`);
      if (b !== nouvelleBulle) el.style.animation = "none";
      // Chaque bulle flotte à son propre rythme.
      const alea = hasard(graineDe(b.id || b.texte));
      texte.style.setProperty("--duree", `${5 + alea() * 4}s`);
      texte.style.setProperty("--delai", `${-alea() * 8}s`);
      texte.style.setProperty("--fx", `${Math.round(alea() * 10 - 5)}px`);
      texte.style.setProperty("--fy", `${Math.round(alea() * 10 - 7)}px`);
      el.addEventListener("click", () => {
        if (el.classList.contains("eclate")) return;
        el.classList.add("eclate");
        setTimeout(() => {
          memoriser("bulle éclatée", "tete");
          s.bulles = s.bulles.filter((x) => x !== b);
          montrerRamener();
          enregistrerTete();
          dessinerNuages();
          afficherSpeciales();
        }, 330);
      });
      zone.append(el);
      return { el, b, alea };
    });
    placerBulles(zone, elements);
  });
}



// Une bulle éclatée par erreur peut revenir : le bouton passe par le même Ctrl+Z que le reste.
const boutonRamener = document.querySelector("#ramener-bulle");
let minuteurRamener = null;

function montrerRamener() {
  clearTimeout(minuteurRamener);
  let n = 0;
  for (let k = pileAnnuler.length - 1; k >= 0 && pileAnnuler[k].libelle === "bulle éclatée"; k--) n++;
  if (!n) {
    boutonRamener.classList.remove("visible");
    return;
  }
  boutonRamener.querySelector(".ramener-texte").textContent =
    n > 1 ? `Ramener la dernière bulle (${n} éclatées)` : "Ramener la bulle";
  boutonRamener.classList.add("visible");
  minuteurRamener = setTimeout(() => boutonRamener.classList.remove("visible"), 9000);
}

boutonRamener.addEventListener("click", () => annulerGeste());

// Chaque bulle reçoit une place au hasard (toujours la même), sans chevaucher les autres.
function placerBulles(zone, elements) {
  const largeur = zone.clientWidth || 760;
  const tailles = elements.map(({ el }) => ({ l: el.offsetWidth, h: el.offsetHeight }));
  const aire = tailles.reduce((t, x) => t + (x.l + 16) * (x.h + 16), 0);
  let hauteur = Math.max(140, Math.round((aire * 1.9) / largeur));
  for (let essai = 0; essai < 6; essai++) {
    const places = [];
    let ok = true;
    for (let i = 0; i < elements.length; i++) {
      const { alea } = elements[i];
      const { l, h } = tailles[i];
      let trouve = null;
      for (let t = 0; t < 60 && !trouve; t++) {
        const x = alea() * Math.max(1, largeur - l);
        const y = alea() * Math.max(1, hauteur - h);
        if (places.every((p) => x + l + 10 < p.x || p.x + p.l + 10 < x || y + h + 10 < p.y || p.y + p.h + 10 < y)) {
          trouve = { x, y, l, h };
        }
      }
      if (!trouve) {
        ok = false;
        break;
      }
      places.push(trouve);
    }
    if (ok) {
      places.forEach((p, i) => {
        const { el } = elements[i];
        el.style.left = `${p.x}px`;
        el.style.top = `${p.y}px`;
        el.style.visibility = "";
      });
      zone.style.height = `${hauteur}px`;
      return;
    }
    // Pas assez de place : on agrandit le nuage et on recommence avec les mêmes tirages.
    hauteur += 60;
    elements.forEach((e) => (e.alea = hasard(graineDe(e.b.id || e.b.texte) + essai + 1)));
  }
  // En dernier recours : les unes sous les autres.
  let y = 0;
  elements.forEach(({ el }, i) => {
    el.style.left = "0px";
    el.style.top = `${y}px`;
    el.style.visibility = "";
    y += tailles[i].h + 10;
  });
  zone.style.height = `${y}px`;
}

// Les bulles s'écartent doucement quand la souris passe près d'elles, puis reviennent.
let sourisImage = null;
zoneNuages.addEventListener("mousemove", (e) => {
  if (sourisImage) return;
  sourisImage = requestAnimationFrame(() => {
    sourisImage = null;
    for (const el of zoneNuages.querySelectorAll(".bulle")) {
      const r = el.getBoundingClientRect();
      const dx = r.left + r.width / 2 - e.clientX;
      const dy = r.top + r.height / 2 - e.clientY;
      const d = Math.hypot(dx, dy) || 1;
      const portee = 140;
      if (d < portee) {
        const force = ((portee - d) / portee) * 16;
        el.style.setProperty("--rx", `${((dx / d) * force).toFixed(1)}px`);
        el.style.setProperty("--ry", `${((dy / d) * force).toFixed(1)}px`);
      } else {
        el.style.setProperty("--rx", "0px");
        el.style.setProperty("--ry", "0px");
      }
    }
  });
});
zoneNuages.addEventListener("mouseleave", () => {
  for (const el of zoneNuages.querySelectorAll(".bulle")) {
    el.style.setProperty("--rx", "0px");
    el.style.setProperty("--ry", "0px");
  }
});

// Sans option : l'espace complet. Avec { jour } : seulement les bulles de ce jour-là.
async function ouvrirVider({ jour = null } = {}) {
  await chargerTete();
  jourSeulVider = jour;
  const mention = document.querySelector("#vider-mention");
  const saisie = calqueVider.querySelector(".vider-saisie");
  if (jour && jour !== aujourdhuiIso()) {
    const d = depuisIso(jour);
    mention.textContent = `Les bulles du ${versTexte(d)} · un clic en fait éclater une`;
    champVider.hidden = true;
  } else {
    mention.textContent = "Vider ma tête · une pensée, Entrée, et elle s'envole";
    champVider.hidden = false;
  }
  boutonRamener.classList.remove("visible");
  ouvrirCalque(calqueVider);
  dessinerNuages();
  if (!champVider.hidden) champVider.focus();
}

champVider.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const texte = champVider.value.trim();
  if (!texte) return;
  champVider.value = "";
  memoriser("bulle envoyée", "tete");
  const ce_soir = aujourdhuiIso();
  let soiree = tete.soirees.find((s) => s.date === ce_soir);
  if (!soiree) {
    soiree = { date: ce_soir, bulles: [] };
    tete.soirees.push(soiree);
  }
  // Une pensée qui revient grossit l'ancienne bulle et la ramène à ce soir.
  let bulle = null;
  for (const s of tete.soirees) {
    const deja = s.bulles.find((b) => ressemble(b.texte, texte));
    if (deja) {
      s.bulles = s.bulles.filter((b) => b !== deja);
      bulle = { ...deja, texte, poids: (deja.poids || 1) + 1 };
      break;
    }
  }
  if (!bulle) {
    bulle = {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      texte,
      nature: natureDe(texte),
      poids: 1,
    };
  }
  soiree.bulles.push(bulle);
  enregistrerTete();
  dessinerNuages(bulle);
  afficherSpeciales();
});

document.querySelector("#ouvrir-vider").addEventListener("click", () => ouvrirVider());
document.querySelector("#vider-fermer").addEventListener("click", () => fermerCalque(calqueVider));

// ---------- Nuit OLED ----------
const optionOled = document.querySelector("#option-oled");

try {
  optionOled.checked = localStorage.getItem("refuge.oled") === "oui";
} catch {}
function appliquerOled() {
  // Sur <html> aussi : sinon le fond clair dépasse quand on fait défiler la page.
  document.documentElement.classList.toggle("oled", optionOled.checked);
  document.body.classList.toggle("oled", optionOled.checked);
  // Le fond de la fenêtre elle-même suit, pour qu'aucun liseré clair n'apparaisse à l'ouverture ou en redimensionnant.
  try {
    getCurrentWindow().setBackgroundColor(optionOled.checked ? "#000000" : "#F6EFE4").catch(() => {});
  } catch {}
}
appliquerOled();

// Basculer d'un coup (sans que chaque élément fonde à son rythme),
// derrière un voile uni qui apparaît puis s'efface.
async function basculerOledEnDouceur() {
  const voile = document.createElement("div");
  voile.className = "voile-oled";
  voile.style.background = optionOled.checked ? "#000" : getComputedStyle(document.documentElement).getPropertyValue("--papier") || "#f6efe4";
  document.body.append(voile);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  voile.classList.add("visible");
  await pause(200);
  document.documentElement.classList.add("sans-transition");
  appliquerOled();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  document.documentElement.classList.remove("sans-transition");
  voile.classList.remove("visible");
  setTimeout(() => voile.remove(), 300);
}

optionOled.addEventListener("change", () => {
  basculerOledEnDouceur();
  try {
    localStorage.setItem("refuge.oled", optionOled.checked ? "oui" : "non");
  } catch {}
});
// Échap, ou un clic en dehors de la zone d'écriture, fait sortir des pages spéciales.
// La page qui s'envole n'oublie rien en partant ainsi : si tu y as écrit, elle est gardée.
async function sortirPageSpeciale(calque) {
  if (calque === calqueEnvol) {
    const tout = [...lignesEnvolees, texteEnvol.value].join("\n").trim();
    fermerEnvol();
    if (tout) await garderPageSpeciale({ type: "envol", texte: tout });
    return;
  }
  if (calque === calqueLettre && feuilleLettre.classList.contains("scellee")) return;
  fermerCalque(calque);
}

const PAGES_SPECIALES = [calqueEnvol, calqueLettre, document.querySelector("#lecture-lettre"), calqueVider];

window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const ouverte = PAGES_SPECIALES.find((c) => !c.hidden);
  if (ouverte) sortirPageSpeciale(ouverte);
});

for (const calque of PAGES_SPECIALES) {
  calque.addEventListener("mousedown", (e) => {
    // Seulement sur le fond, pas sur la feuille, le texte ou les bulles.
    if (e.target === calque || e.target === zoneNuages) sortirPageSpeciale(calque);
  });
}

chargerLettres();
chargerTete().then(afficherSpeciales);

// ---------- Disposition des panneaux (réglages) ----------
const NOMS_BLOCS = {
  "bloc-calendrier": "Calendrier",
  "bloc-pages-speciales": "Pages spéciales",
  "bloc-meteo": "Météo et ciel",
  "bloc-musiques": "Musiques",
  "bloc-speciales": "Pages du jour",
  "bloc-trois": "Trois petites choses",
  "bloc-humeur": "Humeur",
  "bloc-reve": "Rêve de la nuit",
};
// Les catégories « en plus » existent dès le départ, mais rangées (cachées).
const BLOCS_EN_PLUS = ["bloc-reve"];
// La version petite n'existe que là où elle a du sens (le calendrier, lui, est toujours petit).
const PETIT_POSSIBLE = new Set(["bloc-pages-speciales", "bloc-meteo", "bloc-musiques"]);
// Dans chaque colonne, ce qui suit BAS est fixé en bas du panneau.
const BAS = "|bas|";
// La disposition par défaut : celle choisie par Bryan le 29 novembre au soir.
const DISPOSITION_DE_BASE = {
  gauche: ["bloc-calendrier", "bloc-pages-speciales", "bloc-speciales", BAS],
  droite: [
    "bloc-meteo",
    "bloc-musiques",
    BAS,
    { pile: ["bloc-trois", "bloc-reve"], auto: false },
    "bloc-humeur",
  ],
  caches: [],
  tailles: { "bloc-pages-speciales": "petit" },
};
const conteneurs = {
  gauche: document.querySelector("#panneau-gauche .panneau-contenu"),
  droite: document.querySelector("#panneau .panneau-contenu"),
};
let disposition = structuredClone(DISPOSITION_DE_BASE);

// Dans une colonne : l'identifiant d'une catégorie, ou une pile { pile: [ids], auto }.
const estPile = (x) => !!x && typeof x === "object" && Array.isArray(x.pile);
const idsDe = (liste) => liste.flatMap((x) => (estPile(x) ? x.pile : [x]));
const contient = (x, id) => x === id || (estPile(x) && x.pile.includes(id));

function lireDisposition() {
  try {
    const d = JSON.parse(localStorage.getItem("refuge.disposition"));
    if (d && Array.isArray(d.gauche) && Array.isArray(d.droite)) {
      const vus = new Set();
      const bon = (id) => typeof id === "string" && NOMS_BLOCS[id] && !vus.has(id) && vus.add(id);
      const propre = (liste) =>
        liste
          .map((x) => {
            if (x === BAS) return x;
            if (estPile(x)) {
              const p = x.pile.filter(bon);
              return p.length > 1 ? { pile: p, auto: !!x.auto } : p[0] || null;
            }
            return bon(x) ? x : null;
          })
          .filter(Boolean);
      disposition = {
        gauche: propre(d.gauche),
        droite: propre(d.droite),
        caches: Array.isArray(d.caches) ? d.caches.filter((id) => NOMS_BLOCS[id]) : [],
        tailles:
          d.tailles && typeof d.tailles === "object"
            ? Object.fromEntries(
                Object.entries(d.tailles)
                  .filter(([id, t]) => PETIT_POSSIBLE.has(id) && (t === "petit" || t === "demi"))
                  .map(([id]) => [id, "petit"]),
              )
            : {},
      };
      // Une seule limite « fixé en bas » par colonne. Sans limite (ancienne disposition),
      // on garde le comportement d'avant : l'humeur, et les trois petites choses juste avant, en bas.
      for (const cote of ["gauche", "droite"]) {
        const l = disposition[cote];
        const premiere = l.indexOf(BAS);
        disposition[cote] = l.filter((x, i) => x !== BAS || i === premiere);
        if (premiere >= 0) continue;
        let pos = l.length;
        if (l[l.length - 1] === "bloc-humeur") {
          pos = l.length - 1;
          if (l[pos - 1] === "bloc-trois") pos--;
        }
        disposition[cote].splice(pos, 0, BAS);
      }
      // Une catégorie nouvelle (ajoutée depuis) se range à sa place de base,
      // juste avant la catégorie qui la suit normalement.
      for (const cote of ["gauche", "droite"]) {
        const base = idsDe(DISPOSITION_DE_BASE[cote]);
        base.forEach((id, i) => {
          if (id === BAS || vus.has(id)) return;
          vus.add(id);
          if (DISPOSITION_DE_BASE.caches.includes(id) && !disposition.caches.includes(id)) disposition.caches.push(id);
          const suivante = base.slice(i + 1).find((x) => x !== BAS && idsDe(disposition[cote]).includes(x));
          const pos = suivante ? disposition[cote].findIndex((x) => contient(x, suivante)) : disposition[cote].length;
          disposition[cote].splice(pos, 0, id);
        });
      }
    }
  } catch {}
}

function enregistrerDisposition() {
  try {
    localStorage.setItem("refuge.disposition", JSON.stringify(disposition));
  } catch {}
}

function ouEst(id) {
  for (const cote of ["gauche", "droite"]) {
    const i = disposition[cote].findIndex((x) => contient(x, id));
    if (i >= 0) return { cote, i };
  }
  return null;
}

// Retire une catégorie de partout ; une pile d'une seule catégorie redevient simple.
function retirerDePartout(id) {
  for (const cote of ["gauche", "droite"]) {
    disposition[cote] = disposition[cote]
      .map((x) => (estPile(x) ? { ...x, pile: x.pile.filter((y) => y !== id) } : x))
      .filter((x) => x !== id && !(estPile(x) && !x.pile.length))
      .map((x) => (estPile(x) && x.pile.length === 1 ? x.pile[0] : x));
  }
}

function inserer(cote, avant, element) {
  const pos = avant ? disposition[cote].findIndex((x) => contient(x, avant)) : -1;
  disposition[cote].splice(pos < 0 ? disposition[cote].length : pos, 0, element);
}

// Ranger une catégorie dans la réserve (si elle était dans une pile, elle en sort).
function ranger(id) {
  const o = ouEst(id);
  if (o && estPile(disposition[o.cote][o.i])) {
    const voisin = disposition[o.cote][o.i].pile.find((y) => y !== id);
    retirerDePartout(id);
    const o2 = ouEst(voisin);
    if (o2) disposition[o2.cote].splice(o2.i + 1, 0, id);
  }
  if (!disposition.caches.includes(id)) disposition.caches.push(id);
}

// ---------- Les piles : plusieurs catégories au même endroit, qui défilent ----------
function creerPile(cle, ids) {
  const pile = document.createElement("div");
  pile.className = "pile";
  pile.dataset.cle = cle;
  pile.indexCourant = 0;
  const piste = document.createElement("div");
  piste.className = "pile-piste";
  for (const id of ids) {
    const bloc = document.getElementById(id);
    if (!bloc) continue;
    bloc.classList.remove("masque-reglage");
    piste.append(bloc);
  }
  const fleche = (sens) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `pile-fleche ${sens}`;
    b.setAttribute("aria-label", sens === "gauche" ? "Catégorie précédente" : "Catégorie suivante");
    b.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="${sens === "gauche" ? "M14.5 6l-6 6 6 6" : "M9.5 6l6 6-6 6"}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    b.addEventListener("click", () => montrerDansPile(pile, pile.indexCourant + (sens === "gauche" ? -1 : 1)));
    return b;
  };
  const pied = document.createElement("div");
  pied.className = "pile-pied";
  const points = document.createElement("div");
  points.className = "pile-points";
  const auto = document.createElement("button");
  auto.type = "button";
  auto.className = "pile-auto";
  auto.addEventListener("click", () => {
    const o = ouEst(cle);
    const item = o && disposition[o.cote][o.i];
    if (!estPile(item)) return;
    item.auto = !item.auto;
    enregistrerDisposition();
    majPied(pile);
  });
  pied.append(points, auto);
  pile.append(piste, fleche("gauche"), fleche("droite"), pied);
  return pile;
}

function blocsVisiblesDe(pile) {
  return [...pile.querySelectorAll(".pile-piste > .bloc")].filter((b) => !b.classList.contains("hors-moment"));
}

function pileAuto(pile) {
  const o = ouEst(pile.dataset.cle);
  const item = o && disposition[o.cote][o.i];
  return estPile(item) && item.auto;
}

function majPied(pile) {
  const v = blocsVisiblesDe(pile);
  pile.classList.toggle("seule", v.length < 2);
  const points = pile.querySelector(".pile-points");
  points.innerHTML = "";
  v.forEach((b, i) => {
    const p = document.createElement("button");
    p.type = "button";
    p.className = "pile-point" + (i === pile.indexCourant ? " actif" : "");
    p.setAttribute("aria-label", NOMS_BLOCS[b.id] || "Catégorie");
    p.addEventListener("click", () => montrerDansPile(pile, i));
    points.append(p);
  });
  const auto = pile.querySelector(".pile-auto");
  const actif = pileAuto(pile);
  auto.classList.toggle("actif", actif);
  auto.setAttribute("aria-pressed", String(actif));
  auto.setAttribute("aria-label", actif ? "Arrêter le défilement automatique" : "Faire défiler tout seul");
  auto.innerHTML = actif
    ? '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M8 6v12M16 6v12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
    : '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M8 5.5v13l10-6.5z" fill="currentColor"/></svg>';
}

function montrerDansPile(pile, i) {
  const v = blocsVisiblesDe(pile);
  if (!v.length) return;
  pile.indexCourant = ((i % v.length) + v.length) % v.length;
  pile.querySelector(".pile-piste").style.transform = `translateX(-${pile.indexCourant * 100}%)`;
  majPied(pile);
}

function majPiles() {
  document.querySelectorAll(".pile").forEach((p) => montrerDansPile(p, p.indexCourant || 0));
}

// Le défilement automatique : assez court, et en pause quand la souris est dessus.
setInterval(() => {
  if (!document.hasFocus()) return;
  for (const p of document.querySelectorAll(".pile")) {
    if (!pileAuto(p) || p.matches(":hover") || p.contains(document.activeElement)) continue;
    montrerDansPile(p, p.indexCourant + 1);
  }
}, 7000);

function appliquerDisposition() {
  // On défait les piles d'avant, puis on range tout dans l'ordre.
  document.querySelectorAll(".pile").forEach((p) => {
    p.querySelectorAll(".bloc").forEach((b) => p.parentNode.insertBefore(b, p));
    p.remove();
  });
  document.querySelectorAll(".pousse-bas").forEach((x) => x.remove());
  document.querySelectorAll(".panneau-contenu > .rangee").forEach((r) => {
    r.querySelectorAll(":scope > .bloc").forEach((b) => r.parentNode.insertBefore(b, r));
    r.remove();
  });
  for (const cote of ["gauche", "droite"]) {
    const conteneur = conteneurs[cote];
    const fin = conteneur.querySelector("#choix-photo");
    const placer = (el) => conteneur.insertBefore(el, fin && fin.parentNode === conteneur ? fin : null);
    for (const item of disposition[cote]) {
      if (item === BAS) {
        const pousse = document.createElement("div");
        pousse.className = "pousse-bas";
        placer(pousse);
        continue;
      }
      const ids = estPile(item) ? item.pile : [item];
      const visibles = ids.filter((id) => !disposition.caches.includes(id));
      for (const id of ids.filter((x) => disposition.caches.includes(x))) {
        const b = document.getElementById(id);
        if (!b) continue;
        placer(b);
        b.classList.add("masque-reglage");
      }
      if (visibles.length > 1) {
        placer(creerPile(item.pile[0], visibles));
      } else if (visibles.length === 1) {
        const b = document.getElementById(visibles[0]);
        if (!b) continue;
        placer(b);
        b.classList.remove("masque-reglage");
      }
    }
  }
  for (const id of Object.keys(NOMS_BLOCS)) {
    // Le calendrier n'existe qu'en version petite.
    const petit = id === "bloc-calendrier" || (PETIT_POSSIBLE.has(id) && disposition.tailles?.[id] === "petit");
    document.getElementById(id)?.classList.toggle("petit", petit);
    document.getElementById(id)?.classList.remove("demi");
  }
  document.querySelector("#ligne-option-reve").hidden = disposition.caches.includes("bloc-reve");
  majPiles();
  dessinerMaquette();
  if (window.editionPrete) decorerEdition();
  // Une catégorie qu'on vient d'ajouter se remplit tout de suite.
  if (window.blocsEnPlusPrets) afficherBlocsEnPlus();
}

let deplacement = null;

const ICONE_MINI = (chemin) =>
  `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${chemin}</svg>`;

// Une petite illustration de chaque catégorie, pour la reconnaître d'un coup d'œil.
function apercuDe(id) {
  const trait = (c = "") => `<span class="trait ${c}"></span>`;
  switch (id) {
    case "bloc-calendrier": {
      const cases = Array.from({ length: 28 }, (_, i) =>
        `<i class="${[3, 8, 9, 15, 20, 24].includes(i) ? "point" : ""}"></i>`,
      ).join("");
      return `<div class="apercu"><div class="apercu-grille">${cases}</div></div>`;
    }
    case "bloc-pages-speciales":
      return `<div class="apercu">
        <div class="apercu-ligne">${ICONE_MINI('<path d="M10.5 3.5l7 1.6-2.6 11.2-7-1.6z"/><path d="M14.4 4.4l-.6 2.6 2.6.6"/><path d="M3 18.5c2.2-.6 3.8-.6 5.6 0M5 21.5c2.2-.6 4-.6 6 0"/>')}${trait()}</div>
        <div class="apercu-ligne">${ICONE_MINI('<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M4 7l8 6 8-6"/>')}${trait()}</div>
        <div class="apercu-ligne">${ICONE_MINI('<circle cx="8" cy="14" r="3.5"/><circle cx="15.5" cy="9" r="4.5"/>')}${trait()}</div>
      </div>`;
    case "bloc-meteo":
      return `<div class="apercu"><div class="apercu-ligne">${ICONE_MINI('<path d="M7.5 17h8.5a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.5 1.6A2.8 2.8 0 0 0 7.5 17z"/>')}${trait("moyen")}</div>${trait("court")}</div>`;
    case "bloc-musiques":
      return `<div class="apercu"><div class="apercu-ligne">${ICONE_MINI('<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>')}${trait()}</div>${trait("moyen")}${trait("court")}</div>`;
    case "bloc-speciales":
      return `<div class="apercu">
        <div class="apercu-ligne">${ICONE_MINI('<path d="M10.5 3.5l7 1.6-2.6 11.2-7-1.6z"/><path d="M14.4 4.4l-.6 2.6 2.6.6"/><path d="M3 18.5c2.2-.6 3.8-.6 5.6 0M5 21.5c2.2-.6 4-.6 6 0"/>')}${trait("moyen")}</div>
        <div class="apercu-ligne">${ICONE_MINI('<circle cx="8" cy="14" r="3.5"/><circle cx="15.5" cy="9" r="4.5"/>')}${trait("court")}</div>
      </div>`;
    case "bloc-trois":
      return `<div class="apercu"><div class="apercu-ligne">${ICONE_MINI('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>')}${trait()}</div>${trait("moyen")}${trait("court")}</div>`;
    case "bloc-reve":
      return `<div class="apercu"><div class="apercu-ligne">${ICONE_MINI('<path d="M18.5 14.5A7 7 0 1 1 9.5 5.5a5.5 5.5 0 0 0 9 9z"/>')}${trait()}</div>${trait("moyen")}</div>`;
    case "bloc-humeur":
      return `<div class="apercu"><div class="apercu-pastilles">${HUMEURS.map((h) => `<i style="background:${h.couleur}"></i>`).join("")}</div></div>`;
    default:
      return "";
  }
}

function carteMaquette(id) {
  const cache = disposition.caches.includes(id);
  const el = document.createElement("div");
  el.className = `maquette-bloc${cache ? " cache" : ""}`;
  el.draggable = true;
  el.dataset.id = id;
  const titre = document.createElement("div");
  titre.className = "maquette-bloc-titre";
  const nom = document.createElement("span");
  nom.textContent = NOMS_BLOCS[id];
  titre.append(nom);
  el.append(titre);
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.setAttribute("aria-label", cache ? `Afficher ${NOMS_BLOCS[id]}` : `Ranger ${NOMS_BLOCS[id]}`);
  bouton.innerHTML = cache
    ? '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M12 6v12M6 12h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
    : '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  bouton.addEventListener("click", () => {
    if (cache) disposition.caches = disposition.caches.filter((x) => x !== id);
    else ranger(id);
    enregistrerDisposition();
    appliquerDisposition();
  });
  titre.append(bouton);
  el.insertAdjacentHTML("beforeend", apercuDe(id));
  el.addEventListener("dragstart", (e) => {
    e.stopPropagation();
    deplacement = { type: "bloc", id };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
    requestAnimationFrame(() => el.classList.add("glisse"));
  });
  el.addEventListener("dragend", finDeplacement);
  return el;
}

function finDeplacement() {
  deplacement = null;
  document.querySelectorAll(".glisse").forEach((x) => x.classList.remove("glisse"));
  document.querySelectorAll(".maquette-repere").forEach((r) => r.remove());
  document.querySelectorAll(".cible-superposer").forEach((x) => x.classList.remove("cible-superposer"));
  document.querySelectorAll(".maquette-colonne, .maquette-reserve").forEach((c) => c.classList.remove("survol"));
}

function dessinerMaquette() {
  const reserve = document.querySelector("#maquette-reserve");
  reserve.innerHTML = "";
  for (const colonne of document.querySelectorAll(".maquette-colonne")) {
    const cote = colonne.dataset.cote;
    colonne.innerHTML = "";
    for (const item of disposition[cote]) {
      if (item === BAS) {
        const limite = document.createElement("div");
        limite.className = "maquette-bas";
        limite.draggable = true;
        limite.dataset.cle = BAS;
        limite.textContent = "Fixé en bas";
        limite.setAttribute("aria-label", "Limite : les catégories en dessous sont fixées en bas du panneau");
        limite.addEventListener("dragstart", (e) => {
          deplacement = { type: "bas", cote };
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", BAS);
          requestAnimationFrame(() => limite.classList.add("glisse"));
        });
        limite.addEventListener("dragend", finDeplacement);
        colonne.append(limite);
        continue;
      }
      if (!estPile(item)) {
        (disposition.caches.includes(item) ? reserve : colonne).append(carteMaquette(item));
        continue;
      }
      const boite = document.createElement("div");
      boite.className = "maquette-pile";
      boite.dataset.cle = item.pile[0];
      const tete = document.createElement("div");
      tete.className = "maquette-pile-tete";
      tete.draggable = true;
      tete.innerHTML = `${ICONE_MINI('<rect x="4" y="7" width="13" height="12" rx="2"/><path d="M8 4h11a1.5 1.5 0 0 1 1.5 1.5V15"/>')}<span>Superposées</span>`;
      const auto = document.createElement("button");
      auto.type = "button";
      auto.className = "maquette-pile-auto" + (item.auto ? " actif" : "");
      auto.textContent = item.auto ? "défilent seules" : "à la main";
      auto.setAttribute("aria-label", item.auto ? "Arrêter le défilement automatique" : "Faire défiler tout seul");
      auto.addEventListener("click", () => {
        item.auto = !item.auto;
        enregistrerDisposition();
        appliquerDisposition();
      });
      tete.append(auto);
      tete.addEventListener("dragstart", (e) => {
        deplacement = { type: "pile", cle: item.pile[0] };
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", item.pile[0]);
        requestAnimationFrame(() => boite.classList.add("glisse"));
      });
      tete.addEventListener("dragend", finDeplacement);
      boite.append(tete);
      for (const id of item.pile) (disposition.caches.includes(id) ? reserve : boite).append(carteMaquette(id));
      colonne.append(boite);
    }
  }
  if (!reserve.children.length) {
    const vide = document.createElement("p");
    vide.className = "vide";
    vide.textContent = "Tout est déjà dans tes panneaux.";
    reserve.append(vide);
  }
}

// Où va la catégorie : superposée à une autre (au milieu d'une carte), ou rangée entre deux.
function cibleDeDepot(colonne, e) {
  if (deplacement && deplacement.type === "bloc") {
    const carte = e.target.closest && e.target.closest(".maquette-bloc");
    if (carte && colonne.contains(carte) && carte.dataset.id !== deplacement.id) {
      const r = carte.getBoundingClientRect();
      if (e.clientY > r.top + r.height * 0.25 && e.clientY < r.bottom - r.height * 0.25) {
        return { superposer: carte.dataset.id, el: carte.closest(".maquette-pile") || carte };
      }
    }
    const pile = e.target.closest && e.target.closest(".maquette-pile");
    if (pile && colonne.contains(pile) && !pile.querySelector(`[data-id="${deplacement.id}"]`) && !carte) {
      return { superposer: pile.dataset.cle, el: pile };
    }
  }
  const enfants = [...colonne.children].filter(
    (c) => c.matches(".maquette-bloc, .maquette-pile, .maquette-bas") && !c.classList.contains("glisse"),
  );
  let i = 0;
  for (const c of enfants) {
    const r = c.getBoundingClientRect();
    if (e.clientY > r.top + r.height / 2) i++;
  }
  return { avant: enfants[i] ? enfants[i].dataset.id || enfants[i].dataset.cle : null, enfants, i };
}

for (const colonne of document.querySelectorAll(".maquette-colonne")) {
  colonne.addEventListener("dragover", (e) => {
    if (!deplacement) return;
    e.preventDefault();
    colonne.classList.add("survol");
    document.querySelectorAll(".maquette-repere").forEach((r) => r.remove());
    document.querySelectorAll(".cible-superposer").forEach((x) => x.classList.remove("cible-superposer"));
    const c = cibleDeDepot(colonne, e);
    if (c.superposer) {
      c.el.classList.add("cible-superposer");
      return;
    }
    const repere = document.createElement("div");
    repere.className = "maquette-repere";
    if (c.i < c.enfants.length) colonne.insertBefore(repere, c.enfants[c.i]);
    else colonne.append(repere);
  });
  colonne.addEventListener("dragleave", (e) => {
    if (!colonne.contains(e.relatedTarget)) {
      colonne.classList.remove("survol");
      colonne.querySelectorAll(".maquette-repere").forEach((r) => r.remove());
      colonne.querySelectorAll(".cible-superposer").forEach((x) => x.classList.remove("cible-superposer"));
    }
  });
  colonne.addEventListener("drop", (e) => {
    if (!deplacement) return;
    e.preventDefault();
    const cote = colonne.dataset.cote;
    const c = cibleDeDepot(colonne, e);
    if (deplacement.type === "bloc") {
      const id = deplacement.id;
      retirerDePartout(id);
      if (c.superposer) {
        const o = ouEst(c.superposer);
        if (o) {
          const item = disposition[o.cote][o.i];
          if (estPile(item)) item.pile.push(id);
          else disposition[o.cote][o.i] = { pile: [item, id], auto: false };
        } else inserer(cote, null, id);
      } else {
        inserer(cote, c.avant, id);
      }
      // Sortie de la réserve : elle s'affiche.
      disposition.caches = disposition.caches.filter((x) => x !== id);
    } else if (deplacement.type === "bas") {
      // La limite reste dans sa colonne.
      if (deplacement.cote === cote) {
        disposition[cote] = disposition[cote].filter((x) => x !== BAS);
        inserer(cote, c.avant !== BAS ? c.avant : null, BAS);
      }
    } else {
      const o = ouEst(deplacement.cle);
      if (o) {
        const item = disposition[o.cote].splice(o.i, 1)[0];
        inserer(cote, c.avant && !contient(item, c.avant) ? c.avant : null, item);
      }
    }
    finDeplacement();
    enregistrerDisposition();
    appliquerDisposition();
  });
}

// Déposer une catégorie dans la réserve la range (elle disparaît des panneaux).
{
  const reserve = document.querySelector("#maquette-reserve");
  reserve.addEventListener("dragover", (e) => {
    if (!deplacement || deplacement.type !== "bloc") return;
    e.preventDefault();
    reserve.classList.add("survol");
  });
  reserve.addEventListener("dragleave", (e) => {
    if (!reserve.contains(e.relatedTarget)) reserve.classList.remove("survol");
  });
  reserve.addEventListener("drop", (e) => {
    if (!deplacement || deplacement.type !== "bloc") return;
    e.preventDefault();
    ranger(deplacement.id);
    finDeplacement();
    enregistrerDisposition();
    appliquerDisposition();
  });
}

document.querySelector("#reset-disposition").addEventListener("click", () => {
  disposition = structuredClone(DISPOSITION_DE_BASE);
  enregistrerDisposition();
  appliquerDisposition();
});

const calqueDisposition = document.querySelector("#disposition");
document.querySelector("#ouvrir-disposition").addEventListener("click", () => {
  ouvrirReglages(false);
  entrerEdition();
});
document.querySelector("#fermer-disposition").addEventListener("click", () => fermerCalque(calqueDisposition));
calqueDisposition.addEventListener("mousedown", (e) => {
  if (e.target === calqueDisposition) fermerCalque(calqueDisposition);
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !calqueDisposition.hidden) fermerCalque(calqueDisposition);
});

lireDisposition();
appliquerDisposition();

// ---------- Un petit avertissement, doux mais clair ----------
let reponseAvertissement = null;

function demander(texte, oui, non) {
  const boite = document.querySelector("#avertissement");
  return new Promise((resolve) => {
    if (reponseAvertissement) reponseAvertissement(false);
    reponseAvertissement = resolve;
    document.querySelector("#avertissement-texte").textContent = texte;
    document.querySelector("#avertissement-oui").textContent = oui;
    document.querySelector("#avertissement-non").textContent = non;
    boite.hidden = false;
    document.querySelector("#avertissement-oui").focus();
  });
}

function repondre(valeur) {
  document.querySelector("#avertissement").hidden = true;
  const r = reponseAvertissement;
  reponseAvertissement = null;
  if (r) r(valeur);
}

document.querySelector("#avertissement-oui").addEventListener("click", () => repondre(true));
document.querySelector("#avertissement-non").addEventListener("click", () => repondre(false));
window.addEventListener("keydown", (e) => {
  // Échap referme simplement l'avertissement, sans rien décider.
  if (e.key === "Escape" && reponseAvertissement) {
    e.stopImmediatePropagation();
    repondre(null);
  }
});

// ---------- Les jours passés ne se modifient pas par mégarde ----------
const joursAutorises = new Set();
const humeursAutorisees = new Set();
let demandeEnCours = false;

async function autoriserModification() {
  if (dateCourante === aujourdhuiIso() || joursAutorises.has(dateCourante)) return true;
  if (demandeEnCours) return false;
  demandeEnCours = true;
  const jour = dateCourante;
  const ok = await demander(
    `Tu es sur la page du ${versTexte(depuisIso(jour))}, pas sur celle d'aujourd'hui. Tu veux vraiment la modifier ?`,
    "Oui, modifier ce jour",
    "Revenir à aujourd'hui",
  );
  demandeEnCours = false;
  if (ok) {
    joursAutorises.add(jour);
    editeur.focus();
    return true;
  }
  if (ok === false) ouvrirJournee(journeeDuMoment(), { accueil: false });
  return false;
}

// Avant toute frappe, collage ou mise en forme sur un jour passé : on demande d'abord.
function gardien(e) {
  if (dateCourante === aujourdhuiIso() || joursAutorises.has(dateCourante)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  autoriserModification();
}
editeur.addEventListener("beforeinput", gardien, true);
editeur.addEventListener("paste", gardien, true);

// ---------- Ajouter une musique à la main ----------
const formMusique = document.querySelector("#form-musique");
const champMusique = document.querySelector("#champ-musique");

document.querySelector("#ajouter-musique").addEventListener("click", () => {
  formMusique.hidden = !formMusique.hidden;
  if (!formMusique.hidden) champMusique.focus();
});

formMusique.addEventListener("submit", (e) => {
  e.preventDefault();
  const saisie = champMusique.value.trim();
  if (!saisie) return;
  const morceaux = saisie.split(/\s+[—–-]\s+/);
  const titre = morceaux[0].trim();
  const artiste = morceaux.slice(1).join(" - ").trim();
  memoriser("musique ajoutée");
  if (!Array.isArray(meta.musiques)) meta.musiques = [];
  meta.musiques.push({ titre, artiste });
  champMusique.value = "";
  formMusique.hidden = true;
  afficherMusiques();
  enregistrerMeta();
});

champMusique.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    e.stopPropagation();
    champMusique.value = "";
    formMusique.hidden = true;
  }
});

// ---------- Mes lettres (sans leur contenu tant qu'elles sont scellées) ----------
const calqueListeLettres = document.querySelector("#liste-lettres");

function ouvrirListeLettres() {
  const zone = document.querySelector("#lettres-contenu");
  zone.innerHTML = "";
  const liste = [...(lettres.liste || [])].sort((a, b) => a.ouvrirLe.localeCompare(b.ouvrirLe));
  if (!liste.length) {
    const vide = document.createElement("p");
    vide.className = "vide";
    vide.textContent = "Aucune lettre pour l'instant.";
    zone.append(vide);
  }
  const auj = aujourdhuiIso();
  for (const l of liste) {
    const ligne = document.createElement("div");
    ligne.className = "lettre-ligne";
    ligne.innerHTML = ICONE_LETTRE;
    const infos = document.createElement("div");
    infos.className = "lettre-infos";
    const quand = document.createElement("span");
    quand.className = "lettre-quand";
    const ouverture = depuisIso(l.ouvrirLe);
    if (l.ouverte) quand.textContent = "Ouverte";
    else if (l.ouvrirLe <= auj) quand.textContent = "Elle t'attend";
    else if (l.surprise) quand.textContent = "S'ouvrira un jour, peut-être…";
    else quand.textContent = `S'ouvrira le ${versTexte(ouverture)} ${ouverture.getFullYear()}`;
    const ecrite = document.createElement("span");
    ecrite.className = "lettre-ecrite";
    const e = depuisIso(l.ecriteLe);
    ecrite.textContent = `Écrite le ${versTexte(e)} ${e.getFullYear()}`;
    infos.append(quand, ecrite);
    ligne.append(infos);
    if (l.ouverte || l.ouvrirLe <= auj) {
      const lire = document.createElement("button");
      lire.type = "button";
      lire.className = "lien petit";
      lire.textContent = l.ouverte ? "La relire" : "L'ouvrir";
      lire.addEventListener("click", () => {
        fermerCalque(calqueListeLettres);
        lireLettre(l);
      });
      ligne.append(lire);
    }
    zone.append(ligne);
  }
  ouvrirCalque(calqueListeLettres);
}

document.querySelector("#ouvrir-liste-lettres").addEventListener("click", ouvrirListeLettres);
document.querySelector("#fermer-liste-lettres").addEventListener("click", () => fermerCalque(calqueListeLettres));
calqueListeLettres.addEventListener("mousedown", (e) => {
  if (e.target === calqueListeLettres) fermerCalque(calqueListeLettres);
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !calqueListeLettres.hidden && !reponseAvertissement) fermerCalque(calqueListeLettres);
});

// =====================================================================
//     Trois petites choses, l'année, le bilan, les sons, l'ambiance, le livre
// =====================================================================

// ---------- Trois petites choses ----------
const champsTrois = [...document.querySelectorAll(".petite-chose")];
let minuterieTrois = null;
let troisMemorisees = false;

function afficherTroisChoses() {
  const valeurs = Array.isArray(meta.troisChoses) ? meta.troisChoses : [];
  champsTrois.forEach((c, i) => (c.value = valeurs[i] || ""));
}

for (const champ of champsTrois) {
  // Sur un jour passé, on demande d'abord (comme pour la page).
  champ.addEventListener(
    "beforeinput",
    (e) => {
      if (dateCourante === aujourdhuiIso() || joursAutorises.has(dateCourante)) return;
      e.preventDefault();
      autoriserModification();
    },
    true,
  );
  champ.addEventListener("focus", () => (troisMemorisees = false));
  champ.addEventListener("input", () => {
    if (!troisMemorisees) {
      memoriser("trois petites choses");
      troisMemorisees = true;
    }
    meta.troisChoses = champsTrois.map((c) => c.value);
    clearTimeout(minuterieTrois);
    minuterieTrois = setTimeout(() => {
      enregistrerMeta();
      majJourDansCalendrier();
    }, 400);
  });
  champ.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const i = champsTrois.indexOf(champ);
      if (champsTrois[i + 1]) champsTrois[i + 1].focus();
      else editeur.focus();
    }
  });
}

// ---------- Petits calculs sur les textes ----------
function compterMots(texte) {
  return (texte.match(/[\p{L}\p{N}'’-]+/gu) || []).length;
}

// Le mot qui suit le plus souvent « je » (ou « j' »).
function motPrefereApresJe(textes) {
  const compte = new Map();
  const vides = new Set(["suis", "ai", "me", "ne", "n", "m", "t", "te", "le", "la", "les", "lui", "y", "en", "vais", "crois", "pense", "sais"]);
  for (const t of textes) {
    const re = /\bj(?:e\s+|['’])([\p{L}-]+)/giu;
    let m;
    while ((m = re.exec(t))) {
      const mot = m[1].toLowerCase();
      if (vides.has(mot)) continue;
      compte.set(mot, (compte.get(mot) || 0) + 1);
    }
  }
  let meilleur = null;
  for (const [mot, n] of compte) if (!meilleur || n > meilleur[1]) meilleur = [mot, n];
  return meilleur;
}

function formaterNombre(n, decimales = 0) {
  return n.toLocaleString("fr-FR", { maximumFractionDigits: decimales, minimumFractionDigits: 0 });
}

// Les statistiques un peu absurdes, à partir d'un ensemble de textes.
function statsAbsurdes(textes, pourLeMois = true) {
  const tout = textes.join("\n");
  const caracteres = tout.replace(/\s/g, "").length;
  const mots = compterMots(tout);
  if (!mots) return [];
  const sujet = pourLeMois === "annee" ? "Cette année, tu as" : pourLeMois ? "Ce mois-ci, tu as" : "Depuis le début, tu as";
  const lignes = [];
  const bible = (caracteres / 3500000) * 100;
  lignes.push(
    bible >= 0.01
      ? `${sujet} écrit l'équivalent de ${formaterNombre(bible, bible < 1 ? 2 : 1)} % de la Bible.`
      : `${sujet} écrit un tout petit morceau de Bible… à ta façon.`,
  );
  const cartes = Math.max(1, Math.round(mots / 60));
  lignes.push(cartes > 1 ? `De quoi remplir ${formaterNombre(cartes)} cartes postales.` : "De quoi remplir une carte postale.");
  const minutes = Math.max(1, Math.round(mots / 150));
  lignes.push(
    minutes >= 60
      ? `Lu à voix haute, ça durerait ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}.`
      : `Lu à voix haute, ça durerait ${minutes} minute${minutes > 1 ? "s" : ""}.`,
  );
  const metres = (caracteres * 2.5) / 1000;
  lignes.push(
    metres >= 1000
      ? `Écrit à la main, ton stylo aurait parcouru ${formaterNombre(metres / 1000, 1)} km.`
      : `Écrit à la main, ton stylo aurait parcouru ${formaterNombre(Math.max(1, Math.round(metres)))} mètre${Math.round(metres) > 1 ? "s" : ""}.`,
  );
  const prefere = motPrefereApresJe(textes);
  if (prefere && prefere[1] > 1) lignes.push(`Après « je », ton mot préféré est… « ${prefere[0]} ».`);
  return lignes;
}

// Toutes les pages, gardées en mémoire le temps d'une ouverture.
async function chargerToutesLesPages() {
  try {
    return await invoke("all_entries");
  } catch {
    return [];
  }
}

// Une stat absurde de temps en temps dans le mot doux de fermeture.
let statsGlobales = [];
setTimeout(async () => {
  const pages = await chargerToutesLesPages();
  statsGlobales = statsAbsurdes(pages.map((p) => texteBrut(p.texte)), false);
}, 4000);

// ---------- Mon année en un regard ----------
const calqueAnnee = document.querySelector("#annee");
const grilleAnnee = document.querySelector("#annee-grille");
const bulleAnnee = document.querySelector("#annee-bulle");
let anneeAffichee = journeeDuMoment().getFullYear();
let textesParDate = new Map();
const titresParDate = new Map();
let humeursParDate = new Map();
const premieresPhotos = new Map();

async function ouvrirAnnee() {
  anneeAffichee = depuisIso(dateCourante).getFullYear();
  const [pages, jours] = await Promise.all([
    chargerToutesLesPages(),
    invoke("list_days").catch(() => []),
  ]);
  textesParDate = new Map(pages.map((p) => [p.date, texteBrut(p.texte)]));
  humeursParDate = new Map(jours.map((j) => [j.date, j.humeur ?? null]));
  dessinerAnnee();
  ouvrirCalque(calqueAnnee);
}

function dessinerAnnee() {
  document.querySelector("#titre-annee").textContent = String(anneeAffichee);
  document.querySelector("#annee-suivante").disabled = anneeAffichee >= journeeDuMoment().getFullYear();
  grilleAnnee.innerHTML = "";
  bulleAnnee.hidden = true;
  const auj = aujourdhuiIso();
  for (let m = 0; m < 12; m++) {
    const ligne = document.createElement("div");
    ligne.className = "annee-mois";
    const prefixeMois = `${anneeAffichee}-${String(m + 1).padStart(2, "0")}-`;
    const aDesPages = [...humeursParDate.keys()].some((d) => d.startsWith(prefixeMois));
    const nom = document.createElement(aDesPages ? "button" : "span");
    nom.className = "annee-mois-nom" + (aDesPages ? " feuilletable" : "");
    nom.textContent = MOIS[m];
    if (aDesPages) {
      nom.type = "button";
      nom.setAttribute("aria-label", `Feuilleter ${MOIS[m]} ${anneeAffichee}`);
      nom.addEventListener("click", () => ouvrirRetro(anneeAffichee, m));
    }
    ligne.append(nom);
    const nbJours = new Date(anneeAffichee, m + 1, 0).getDate();
    for (let j = 1; j <= 31; j++) {
      if (j > nbJours) {
        ligne.append(document.createElement("span"));
        continue;
      }
      const iso = versIso(new Date(anneeAffichee, m, j));
      const point = document.createElement("button");
      point.type = "button";
      point.className = "annee-jour";
      if (iso === auj) point.classList.add("aujourdhui");
      if (iso > auj) point.classList.add("futur");
      if (humeursParDate.has(iso)) {
        point.classList.add("ecrit");
        const h = HUMEURS.find((x) => x.id === humeursParDate.get(iso));
        if (h) point.style.setProperty("--point", h.couleur);
        point.setAttribute("aria-label", versTexte(depuisIso(iso)));
        point.addEventListener("mouseenter", () => montrerBulleAnnee(point, iso));
        point.addEventListener("focus", () => montrerBulleAnnee(point, iso));
        point.addEventListener("mouseleave", () => (bulleAnnee.hidden = true));
        point.addEventListener("blur", () => (bulleAnnee.hidden = true));
        point.addEventListener("click", () => {
          fermerCalque(calqueAnnee);
          ouvrirJournee(depuisIso(iso), { accueil: false });
        });
      } else {
        point.tabIndex = -1;
        point.setAttribute("aria-hidden", "true");
      }
      ligne.append(point);
    }
    grilleAnnee.append(ligne);
  }
}

async function montrerBulleAnnee(point, iso) {
  const d = depuisIso(iso);
  const date = versTexte(d);
  document.querySelector("#annee-bulle-date").textContent = date.charAt(0).toUpperCase() + date.slice(1);
  const texte = textesParDate.get(iso) || "";
  const zoneTitre = document.querySelector("#annee-bulle-titre");
  zoneTitre.textContent = titresParDate.get(iso) || premiersMots(texte);
  zoneTitre.hidden = !zoneTitre.textContent;
  document.querySelector("#annee-bulle-texte").textContent =
    texte.length > 120 ? `${texte.slice(0, texte.lastIndexOf(" ", 120))}…` : texte || "Une humeur, une photo…";
  const img = document.querySelector("#annee-bulle-photo");
  img.hidden = true;
  // Placement : au-dessus du point, sans sortir de la fenêtre.
  const boite = calqueAnnee.querySelector(".annee-boite").getBoundingClientRect();
  const r = point.getBoundingClientRect();
  bulleAnnee.hidden = false;
  const largeur = bulleAnnee.offsetWidth;
  let gauche = r.left - boite.left - largeur / 2 + r.width / 2;
  gauche = Math.max(8, Math.min(gauche, boite.width - largeur - 8));
  bulleAnnee.style.left = `${gauche}px`;
  bulleAnnee.style.top = `${r.top - boite.top - bulleAnnee.offsetHeight - 10}px`;
  // La photo du jour, si elle existe.
  let src = premieresPhotos.get(iso);
  if (src === undefined) {
    src = null;
    try {
      const m = JSON.parse(await invoke("load_meta", { date: iso }));
      if (m.titre) titresParDate.set(iso, m.titre);
      const chemin = m.photos && m.photos[0];
      if (chemin) src = `data:image/jpeg;base64,${await invoke("read_photo", { date: iso, chemin })}`;
    } catch {}
    premieresPhotos.set(iso, src);
    if (titresParDate.has(iso) && !bulleAnnee.hidden && document.querySelector("#annee-bulle-date").textContent.toLowerCase() === date.toLowerCase()) {
      zoneTitre.textContent = titresParDate.get(iso);
      zoneTitre.hidden = false;
    }
  }
  if (src && !bulleAnnee.hidden && document.querySelector("#annee-bulle-date").textContent.toLowerCase() === date.toLowerCase()) {
    img.src = src;
    img.hidden = false;
    bulleAnnee.style.top = `${r.top - boite.top - bulleAnnee.offsetHeight - 10}px`;
  }
}

document.querySelector("#ouvrir-annee").addEventListener("click", ouvrirAnnee);
document.querySelector("#bilan-de-l-annee").addEventListener("click", () => {
  fermerCalque(calqueAnnee);
  ouvrirBilanAnnee(anneeAffichee);
});
document.querySelector("#annee-precedente").addEventListener("click", () => {
  anneeAffichee--;
  dessinerAnnee();
});
document.querySelector("#annee-suivante").addEventListener("click", () => {
  anneeAffichee++;
  dessinerAnnee();
});
document.querySelector("#fermer-annee").addEventListener("click", () => fermerCalque(calqueAnnee));
calqueAnnee.addEventListener("mousedown", (e) => {
  if (e.target === calqueAnnee) fermerCalque(calqueAnnee);
});

// ---------- Le bilan du mois ----------
const calqueBilan = document.querySelector("#bilan");
const contenuBilan = document.querySelector("#bilan-contenu");
let moisBilan = journeeDuMoment();
moisBilan.setDate(1);

let bilanAnnuel = false;
let anneeBilan = journeeDuMoment().getFullYear();

async function ouvrirBilan() {
  bilanAnnuel = false;
  moisBilan = depuisIso(dateCourante);
  moisBilan.setDate(1);
  ouvrirCalque(calqueBilan);
  await dessinerBilan();
}

async function ouvrirBilanAnnee(annee) {
  bilanAnnuel = true;
  anneeBilan = annee;
  ouvrirCalque(calqueBilan);
  await dessinerBilan();
}

async function dessinerBilan() {
  if (bilanAnnuel) return dessinerBilanAnnee();
  const annee = moisBilan.getFullYear();
  const mois = moisBilan.getMonth();
  document.querySelector("#titre-bilan").textContent = `Ton mois ${/^[aeiouyéè]/i.test(MOIS[mois]) ? "d'" : "de "}${MOIS[mois]}`;
  const auj = journeeDuMoment();
  document.querySelector("#bilan-suivant").disabled =
    annee > auj.getFullYear() || (annee === auj.getFullYear() && mois >= auj.getMonth());
  contenuBilan.innerHTML = '<p class="vide">Un instant…</p>';

  const prefixe = `${annee}-${String(mois + 1).padStart(2, "0")}-`;
  const pages = (await chargerToutesLesPages()).filter((p) => p.date.startsWith(prefixe));
  const jours = (await invoke("list_days").catch(() => [])).filter((j) => j.date.startsWith(prefixe));
  const metas = await Promise.all(
    jours.map((j) =>
      invoke("load_meta", { date: j.date })
        .then((t) => JSON.parse(t))
        .catch(() => ({})),
    ),
  );
  const textes = pages.map((p) => texteBrut(p.texte));
  contenuBilan.innerHTML = "";

  if (!jours.length) {
    contenuBilan.innerHTML = '<p class="vide">Rien d\'écrit ce mois-là. Le refuge t\'attendait.</p>';
    return;
  }

  // Les chiffres
  const nbPhotos = metas.reduce((t, m) => t + ((m.photos || []).length ? 1 : 0), 0);
  const chiffres = document.createElement("div");
  chiffres.className = "bilan-chiffres";
  for (const [valeur, libelle] of [
    [jours.length, jours.length > 1 ? "jours écrits" : "jour écrit"],
    [formaterNombre(compterMots(textes.join(" "))), "mots"],
    [nbPhotos, nbPhotos > 1 ? "photos" : "photo"],
  ]) {
    const c = document.createElement("div");
    c.className = "bilan-chiffre";
    c.innerHTML = `<strong>${valeur}</strong><span>${libelle}</span>`;
    chiffres.append(c);
  }
  contenuBilan.append(chiffres);

  // Les humeurs du mois
  const comptes = HUMEURS.map((h) => ({ h, n: metas.filter((m) => m.humeur === h.id).length })).filter((x) => x.n);
  if (comptes.length) {
    const total = comptes.reduce((t, x) => t + x.n, 0);
    const bloc = document.createElement("section");
    bloc.innerHTML = '<p class="bilan-titre">Tes humeurs</p>';
    const barre = document.createElement("div");
    barre.className = "bilan-humeurs";
    const legende = document.createElement("div");
    legende.className = "bilan-legende";
    for (const { h, n } of comptes) {
      const part = document.createElement("i");
      part.style.width = `${(n / total) * 100}%`;
      part.style.background = h.couleur;
      barre.append(part);
      const l = document.createElement("span");
      l.style.setProperty("--c", h.couleur);
      l.textContent = `${h.nom} · ${n}`;
      legende.append(l);
    }
    bloc.append(barre, legende);
    contenuBilan.append(bloc);
  }

  // Un souvenir marquant : un passage de la page la plus longue du mois
  if (pages.length) {
    const plusLongue = pages.reduce((a, b) => (texteBrut(b.texte).length > texteBrut(a.texte).length ? b : a));
    const texte = texteBrut(plusLongue.texte);
    const phrase = (texte.match(/^.{20,}?[.!?…](\s|$)/) || [texte])[0];
    const court = phrase.length > 200 ? `${phrase.slice(0, phrase.lastIndexOf(" ", 200))}…` : phrase;
    const bloc = document.createElement("section");
    bloc.innerHTML = `<p class="bilan-titre">Un souvenir du mois · ${versTexte(depuisIso(plusLongue.date))}</p>`;
    const p = document.createElement("p");
    p.className = "bilan-souvenir";
    p.textContent = `« ${court.trim()} »`;
    bloc.append(p);
    contenuBilan.append(bloc);
  }

  // Les passages surlignés du mois
  const surlignes = [];
  for (const pg of [...pages].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const m of pg.texte.matchAll(/==(.+?)==/g)) {
      const t = m[1].replace(/\*\*?/g, "").trim();
      if (t) surlignes.push({ date: pg.date, texte: t });
    }
  }
  if (surlignes.length) {
    const bloc = document.createElement("section");
    bloc.innerHTML = `<p class="bilan-titre">Ce que tu as surligné</p>`;
    const liste = document.createElement("div");
    liste.className = "bilan-surlignes";
    for (const x of surlignes.slice(-12)) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bilan-surligne";
      const t = document.createElement("mark");
      t.textContent = x.texte.length > 220 ? `${x.texte.slice(0, x.texte.lastIndexOf(" ", 220))}…` : x.texte;
      const d = document.createElement("span");
      d.className = "bilan-surligne-date";
      d.textContent = versTexte(depuisIso(x.date));
      b.append(t, d);
      b.addEventListener("click", () => {
        fermerCalque(calqueBilan);
        ouvrirJournee(depuisIso(x.date), { accueil: false });
      });
      liste.append(b);
    }
    bloc.append(liste);
    contenuBilan.append(bloc);
  }

  // Les petites choses et la bande-son
  const petites = metas.flatMap((m) => (m.troisChoses || []).filter((x) => x && x.trim()));
  const artistes = new Map();
  metas.forEach((m) => (m.musiques || []).forEach((x) => x.artiste && artistes.set(x.artiste, (artistes.get(x.artiste) || 0) + 1)));
  const lignes = statsAbsurdes(textes, true);
  if (petites.length) lignes.push(`Tu as noté ${petites.length} petite${petites.length > 1 ? "s" : ""} chose${petites.length > 1 ? "s" : ""} qui font du bien.`);
  if (artistes.size) {
    const [artiste] = [...artistes].sort((a, b) => b[1] - a[1])[0];
    lignes.push(`Ta bande-son du mois : ${artiste}.`);
  }
  if (lignes.length) {
    const bloc = document.createElement("section");
    bloc.innerHTML = '<p class="bilan-titre">En chiffres un peu absurdes</p>';
    const ul = document.createElement("ul");
    ul.className = "bilan-absurdes";
    for (const l of lignes) {
      const li = document.createElement("li");
      li.textContent = l;
      ul.append(li);
    }
    bloc.append(ul);
    contenuBilan.append(bloc);
  }
  const liens = document.createElement("div");
  liens.className = "bilan-liens";
  const feuilleter = document.createElement("button");
  feuilleter.type = "button";
  feuilleter.className = "lien petit";
  feuilleter.textContent = "Feuilleter ce mois";
  feuilleter.addEventListener("click", () => ouvrirRetro(annee, mois));
  const versAnnee = document.createElement("button");
  versAnnee.type = "button";
  versAnnee.className = "lien petit";
  versAnnee.textContent = `Le bilan de l'année ${annee}`;
  versAnnee.addEventListener("click", () => ouvrirBilanAnnee(annee));
  liens.append(feuilleter, versAnnee);
  contenuBilan.append(liens);
}

document.querySelector("#ouvrir-bilan").addEventListener("click", ouvrirBilan);
document.querySelector("#bilan-precedent").addEventListener("click", () => {
  if (bilanAnnuel) anneeBilan--;
  else moisBilan.setMonth(moisBilan.getMonth() - 1);
  dessinerBilan();
});
document.querySelector("#bilan-suivant").addEventListener("click", () => {
  if (bilanAnnuel) anneeBilan++;
  else moisBilan.setMonth(moisBilan.getMonth() + 1);
  dessinerBilan();
});
document.querySelector("#fermer-bilan").addEventListener("click", () => fermerCalque(calqueBilan));
calqueBilan.addEventListener("mousedown", (e) => {
  if (e.target === calqueBilan) fermerCalque(calqueBilan);
});

window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || reponseAvertissement) return;
  if (!calqueAnnee.hidden) fermerCalque(calqueAnnee);
  if (!calqueBilan.hidden) fermerCalque(calqueBilan);
});

// ---------- Sons doux (fabriqués à la volée, sans fichier : l'app reste légère) ----------
let contexteAudio = null;
let volumeGeneral = null;
const ambiances = {};

function audio() {
  if (!contexteAudio) {
    contexteAudio = new AudioContext();
    volumeGeneral = contexteAudio.createGain();
    volumeGeneral.gain.value = Number(document.querySelector("#son-volume").value) / 100;
    volumeGeneral.connect(contexteAudio.destination);
  }
  if (contexteAudio.state === "suspended") contexteAudio.resume();
  return contexteAudio;
}

// Un bruit de fond de quelques secondes, bouclé : blanc (vif) ou brun (sourd).
function tamponBruit(ctx, brun) {
  const duree = 4;
  const tampon = ctx.createBuffer(1, ctx.sampleRate * duree, ctx.sampleRate);
  const d = tampon.getChannelData(0);
  let dernier = 0;
  for (let i = 0; i < d.length; i++) {
    const blanc = Math.random() * 2 - 1;
    if (brun) {
      dernier = (dernier + 0.02 * blanc) / 1.02;
      d[i] = dernier * 3.5;
    } else {
      d[i] = blanc;
    }
  }
  return tampon;
}

function petitBruit(ctx, sortie, { duree, frequence, q = 1, force, delai = 0 }) {
  const t = ctx.currentTime + delai;
  const source = ctx.createBufferSource();
  source.buffer = tamponBruit(ctx, false);
  const filtre = ctx.createBiquadFilter();
  filtre.type = "bandpass";
  filtre.frequency.value = frequence;
  filtre.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(force, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  source.connect(filtre).connect(g).connect(sortie);
  source.start(t, Math.random() * 3);
  source.stop(t + duree + 0.05);
}

function demarrerAmbiance(nom) {
  if (ambiances[nom]) return;
  const ctx = audio();
  const sortie = ctx.createGain();
  sortie.gain.setValueAtTime(0.0001, ctx.currentTime);
  sortie.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.5);
  sortie.connect(volumeGeneral);
  const fond = ctx.createBufferSource();
  fond.loop = true;
  const filtre = ctx.createBiquadFilter();
  const niveau = ctx.createGain();
  let minuterie = null;
  if (nom === "pluie") {
    fond.buffer = tamponBruit(ctx, false);
    filtre.type = "lowpass";
    filtre.frequency.value = 2600;
    niveau.gain.value = 0.09;
    // Quelques gouttes qui tombent çà et là
    const goutte = () => {
      petitBruit(ctx, sortie, { duree: 0.05, frequence: 2500 + Math.random() * 3500, q: 4, force: 0.05 + Math.random() * 0.06 });
      minuterie = setTimeout(goutte, 40 + Math.random() * 160);
    };
    goutte();
  } else {
    fond.buffer = tamponBruit(ctx, true);
    filtre.type = "lowpass";
    filtre.frequency.value = 420;
    niveau.gain.value = 0.55;
    // Le bois qui crépite
    const crepite = () => {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        petitBruit(ctx, sortie, { duree: 0.02 + Math.random() * 0.03, frequence: 1800 + Math.random() * 2500, q: 2, force: 0.08 + Math.random() * 0.18, delai: i * 0.03 });
      }
      minuterie = setTimeout(crepite, 120 + Math.random() * 700);
    };
    crepite();
  }
  fond.connect(filtre).connect(niveau).connect(sortie);
  fond.start();
  ambiances[nom] = { fond, sortie, arreter: () => clearTimeout(minuterie) };
}

function arreterAmbiance(nom) {
  const a = ambiances[nom];
  if (!a) return;
  delete ambiances[nom];
  a.arreter();
  const t = contexteAudio.currentTime;
  a.sortie.gain.setValueAtTime(a.sortie.gain.value, t);
  a.sortie.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
  a.fond.stop(t + 1.3);
}

// Le clavier feutré : un petit « toc » doux à chaque touche.
editeur.addEventListener("keydown", (e) => {
  if (!document.querySelector("#son-clavier").checked || e.ctrlKey || e.altKey) return;
  if (e.key.length !== 1 && !["Enter", "Backspace"].includes(e.key)) return;
  const ctx = audio();
  const grave = e.key === " " || e.key === "Enter";
  petitBruit(ctx, volumeGeneral, {
    duree: grave ? 0.05 : 0.035,
    frequence: (grave ? 900 : 1900) + Math.random() * 500,
    q: 1.5,
    force: grave ? 0.22 : 0.15,
  });
});

const OPTIONS_SONS = { "son-clavier": null, "son-pluie": "pluie", "son-feu": "feu" };
for (const [id, ambiance] of Object.entries(OPTIONS_SONS)) {
  const caseSon = document.querySelector(`#${id}`);
  try {
    caseSon.checked = localStorage.getItem(`refuge.${id}`) === "oui";
  } catch {}
  caseSon.addEventListener("change", () => {
    try {
      localStorage.setItem(`refuge.${id}`, caseSon.checked ? "oui" : "non");
    } catch {}
    if (!ambiance) return;
    if (caseSon.checked) demarrerAmbiance(ambiance);
    else arreterAmbiance(ambiance);
  });
}

const curseurVolume = document.querySelector("#son-volume");
try {
  curseurVolume.value = localStorage.getItem("refuge.volume") ?? "45";
} catch {}
curseurVolume.addEventListener("input", () => {
  if (volumeGeneral) volumeGeneral.gain.value = Number(curseurVolume.value) / 100;
  try {
    localStorage.setItem("refuge.volume", curseurVolume.value);
  } catch {}
});

// Les ambiances gardées en mémoire reprennent dès le premier geste (Windows l'exige).
function reprendreSons() {
  for (const [id, ambiance] of Object.entries(OPTIONS_SONS)) {
    if (ambiance && document.querySelector(`#${id}`).checked) demarrerAmbiance(ambiance);
  }
  window.removeEventListener("keydown", reprendreSons);
  window.removeEventListener("mousedown", reprendreSons);
}
window.addEventListener("keydown", reprendreSons);
window.addEventListener("mousedown", reprendreSons);

// ---------- L'ambiance qui suit la journée ----------
const optionJournee = document.querySelector("#option-journee");
try {
  optionJournee.checked = localStorage.getItem("refuge.journee") === "oui";
} catch {}

function majMoment() {
  const racine = document.documentElement;
  racine.classList.remove("moment-matin", "moment-soir", "moment-nuit");
  racine.classList.toggle("suit-journee", optionJournee.checked);
  if (!optionJournee.checked) return;
  const h = new Date().getHours();
  if (h >= 6 && h < 12) racine.classList.add("moment-matin");
  else if (h >= 17 && h < 21) racine.classList.add("moment-soir");
  else if (h >= 21 || h < 6) racine.classList.add("moment-nuit");
}

optionJournee.addEventListener("change", () => {
  try {
    localStorage.setItem("refuge.journee", optionJournee.checked ? "oui" : "non");
  } catch {}
  majMoment();
});
majMoment();
chaqueMinute(majMoment, 5);

// ---------- Le livre de l'année ----------
const livre = document.querySelector("#livre");

function paragraphesDuLivre(md) {
  const fragment = document.createDocumentFragment();
  for (const ligne of md.split("\n")) {
    if (!ligne.trim() || /^!\[/.test(ligne)) continue;
    const p = document.createElement("p");
    const sep = ligne.match(RE_SEPARATEUR);
    const ong = ligne.match(RE_ONGLET);
    const qst = ligne.match(RE_QUESTION);
    if (qst) {
      p.className = "livre-question";
      p.textContent = qst[1].trim();
      fragment.append(p);
      continue;
    }
    if (sep || ong) {
      p.className = "livre-separateur";
      p.textContent = sep ? sep[1].trim() : ong[1].trim() || "· · ·";
      fragment.append(p);
      continue;
    }
    const propre = ligne.replace(/\*\*?/g, "");
    if (/^#{1,2} /.test(propre)) {
      const b = document.createElement("strong");
      b.textContent = propre.replace(/^#{1,2} /, "").replace(/==/g, "");
      p.append(b);
    } else {
      p.innerHTML = echapper(propre.replace(/^- /, "• ")).replace(/==(.+?)==/g, "<mark>$1</mark>");
    }
    fragment.append(p);
  }
  return fragment;
}

async function creerLivre() {
  const annee = journeeDuMoment().getFullYear();
  ouvrirReglages(false);
  zoneEtat.classList.remove("erreur");
  zoneEtat.textContent = "Je prépare ton livre…";
  const pages = (await chargerToutesLesPages())
    .filter((p) => p.date.startsWith(`${annee}-`))
    .sort((a, b) => a.date.localeCompare(b.date));
  livre.innerHTML = "";
  const couverture = document.createElement("section");
  couverture.className = "livre-couverture";
  couverture.innerHTML = `<h1>Refuge</h1><p>${annee}</p><p>${pages.length} jours écrits</p>`;
  livre.append(couverture);
  let moisCourant = -1;
  for (const page of pages) {
    const d = depuisIso(page.date);
    if (d.getMonth() !== moisCourant) {
      moisCourant = d.getMonth();
      const titre = document.createElement("h2");
      titre.className = "livre-mois";
      titre.textContent = MOIS[moisCourant];
      livre.append(titre);
    }
    const jour = document.createElement("article");
    jour.className = "livre-jour";
    const h = document.createElement("h3");
    h.textContent = versTexte(d);
    jour.append(h);
    let m = {};
    try {
      m = JSON.parse(await invoke("load_meta", { date: page.date }));
    } catch {}
    if (m.titre) {
      const t = document.createElement("p");
      t.className = "livre-titre";
      t.textContent = m.titre;
      jour.append(t);
    }
    const chemin = m.photos && m.photos[0];
    if (chemin) {
      try {
        const img = document.createElement("img");
        img.src = `data:image/jpeg;base64,${await invoke("read_photo", { date: page.date, chemin })}`;
        img.alt = "";
        jour.append(img);
      } catch {}
    }
    jour.append(paragraphesDuLivre(page.texte));
    if ((m.musiques || []).length) {
      const p = document.createElement("p");
      p.className = "livre-musiques";
      p.textContent = `♪ ${m.musiques.map((x) => x.titre).join(" · ")}`;
      jour.append(p);
    }
    livre.append(jour);
  }
  zoneEtat.textContent = "";
  // Dans la fenêtre d'impression, choisis « Enregistrer au format PDF ».
  setTimeout(() => window.print(), 300);
}

window.addEventListener("afterprint", () => (livre.innerHTML = ""));
document.querySelector("#creer-livre").addEventListener("click", creerLivre);

// ---------- Fermeture avec un mot doux ----------
const fenetre = getCurrentWindow();

// Les boutons de notre barre de titre.
document.querySelector("#btn-reduire").addEventListener("click", () => fenetre.minimize());
document.querySelector("#btn-agrandir").addEventListener("click", () => fenetre.toggleMaximize());
document.querySelector("#btn-fermer").addEventListener("click", () => fenetre.close());

// Plein écran : par-dessus la barre des tâches (bouton ou F11).
// Plein écran « sans bord » : la fenêtre couvre tout l'écran, barre des tâches comprise.
// En plein écran, les panneaux ouverts se replient doucement après quelques secondes :
// un petit mode concentration. En sortant, ils reviennent comme avant.
let minuteurFocus = null;
let fermesParFocus = null;

async function basculerPleinEcran() {
  try {
    const plein = await invoke("basculer_plein_ecran");
    document.body.classList.toggle("plein-ecran", plein);
    clearTimeout(minuteurFocus);
    if (plein) {
      minuteurFocus = setTimeout(() => {
        if (!document.body.classList.contains("plein-ecran")) return;
        const droite = panneau.classList.contains("ouvert");
        const gauche = panneauGauche.classList.contains("ouvert");
        if (!droite && !gauche) return;
        fermesParFocus = { droite, gauche };
        document.body.classList.add("repli-doux");
        if (droite) basculerPanneau(false);
        if (gauche) basculerPanneauGauche(false);
        setTimeout(() => document.body.classList.remove("repli-doux"), 1800);
      }, 2500);
    } else if (fermesParFocus) {
      if (fermesParFocus.droite) basculerPanneau(true);
      if (fermesParFocus.gauche) basculerPanneauGauche(true);
      fermesParFocus = null;
    }
  } catch (e) {
    zoneEtat.textContent = `Plein écran impossible : ${e}`;
    zoneEtat.classList.add("erreur");
    setTimeout(() => (zoneEtat.textContent = ""), 6000);
  }
}
document.querySelector("#btn-plein-ecran").addEventListener("click", basculerPleinEcran);
window.addEventListener("keydown", (e) => {
  if (e.key === "F11") {
    e.preventDefault();
    basculerPleinEcran();
  }
  // Échap quitte aussi le plein écran, quand aucune autre fenêtre n'est ouverte.
  if (e.key === "Escape" && document.body.classList.contains("plein-ecran")) {
    const autreOuverte = [...document.querySelectorAll(".speciale, .voile, .reglages, .avertissement")].some(
      (c) => !c.hidden,
    );
    if (!autreOuverte) basculerPleinEcran();
  }
});
let fermetureAutorisee = false;
let enFermeture = false;

fenetre.onCloseRequested(async (event) => {
  if (fermetureAutorisee) return;
  event.preventDefault();
  if (enFermeture) return;
  enFermeture = true;

  try {
    await enregistrer();
  } catch {}

  document.querySelector("#mot-doux").textContent = choisirMotDoux();
  document.querySelector("#au-revoir").classList.add("visible");

  setTimeout(() => {
    fenetre.destroy().catch(() => {
      fermetureAutorisee = true;
      fenetre.close();
    });
  }, 1400);
});

// =====================================================================
//     Le lot « écriture » : surligner, titre, deuxième copie
// =====================================================================

// Sans titre, l'app reprend les premiers mots de la page.
function premiersMots(texte, n = 7) {
  const mots = (texte || "").replace(/ · /g, " ").split(/\s+/).filter(Boolean);
  if (!mots.length) return "";
  return mots.slice(0, n).join(" ") + (mots.length > n ? "…" : "");
}

// ---------- Le titre de la page (facultatif) ----------
const titrePage = document.querySelector("#titre-page");
let minuterieTitre = null;
let titreMemorise = false;

function afficherTitre() {
  titrePage.value = meta.titre || "";
  afficherBlocsEnPlus();
}

titrePage.addEventListener(
  "beforeinput",
  (e) => {
    if (dateCourante === aujourdhuiIso() || joursAutorises.has(dateCourante)) return;
    e.preventDefault();
    autoriserModification();
  },
  true,
);
titrePage.addEventListener("focus", () => (titreMemorise = false));
titrePage.addEventListener("input", () => {
  if (!titreMemorise) {
    memoriser("titre");
    titreMemorise = true;
  }
  const t = titrePage.value.replace(/\s+/g, " ").trim();
  if (t) meta.titre = t;
  else delete meta.titre;
  clearTimeout(minuterieTitre);
  minuterieTitre = setTimeout(enregistrerMeta, 400);
});
titrePage.addEventListener("keydown", (e) => {
  // Entrée ou flèche du bas : on descend écrire dans la page.
  if (e.key === "Enter" || e.key === "ArrowDown") {
    e.preventDefault();
    editeur.focus();
    curseurDans(editeur.firstChild || editeur, true);
  }
});
titrePage.addEventListener("blur", () => {
  clearTimeout(minuterieTitre);
  enregistrerMeta();
});

// ---------- Surligner (Ctrl+M, ou le petit bouton sur la sélection) ----------
// Les passages surlignés se retrouvent tout seuls dans le bilan du mois.
const outilSurligner = document.querySelector("#outil-surligner");

function marqueAutour(n) {
  const el = n && (n.nodeType === Node.ELEMENT_NODE ? n : n.parentElement);
  const m = el && el.closest("mark");
  return m && editeur.contains(m) ? m : null;
}

function selectionDansEditeur() {
  const sel = getSelection();
  if (!sel.rangeCount || sel.isCollapsed) return null;
  const r = sel.getRangeAt(0);
  if (!editeur.contains(r.commonAncestorContainer)) return null;
  if (!r.toString().trim()) return null;
  return r;
}

function deballer(el) {
  const parent = el.parentNode;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  el.remove();
}

async function surligner() {
  const r = selectionDansEditeur();
  if (!r) return;
  if (!(await autoriserModification())) return;
  memoriser("surlignage", "texte");
  dernierGeste = Date.now();
  const dejaSurligne = marqueAutour(r.startContainer) || marqueAutour(r.endContainer);
  if (dejaSurligne) {
    // Déjà surligné : on retire le trait de tout ce qui est sélectionné.
    for (const m of [...editeur.querySelectorAll("mark")]) if (r.intersectsNode(m)) deballer(m);
    editeur.normalize();
  } else {
    const blocs = [...editeur.querySelectorAll("p, h2, h3, li, div")].filter(
      (b) => r.intersectsNode(b) && !b.querySelector("p, h2, h3, li, div"),
    );
    const nouvelles = [];
    for (const b of blocs) {
      const sous = document.createRange();
      sous.selectNodeContents(b);
      if (b.contains(r.startContainer)) sous.setStart(r.startContainer, r.startOffset);
      if (b.contains(r.endContainer)) sous.setEnd(r.endContainer, r.endOffset);
      if (!sous.toString().trim()) continue;
      const morceau = sous.extractContents();
      morceau.querySelectorAll("mark").forEach(deballer);
      const m = document.createElement("mark");
      m.append(morceau);
      sous.insertNode(m);
      nouvelles.push(m);
    }
    editeur.querySelectorAll("mark").forEach((m) => {
      if (!m.textContent) m.remove();
    });
    if (nouvelles.length) {
      const sel = getSelection();
      const apres = document.createRange();
      apres.setStartAfter(nouvelles[nouvelles.length - 1]);
      apres.collapse(true);
      sel.removeAllRanges();
      sel.addRange(apres);
    }
  }
  outilSurligner.classList.remove("visible");
  planifierEnregistrement();
}

document.addEventListener("selectionchange", () => {
  const r = selectionDansEditeur();
  if (!r) {
    outilSurligner.classList.remove("visible");
    return;
  }
  const rect = r.getBoundingClientRect();
  const deja = marqueAutour(r.startContainer) || marqueAutour(r.endContainer);
  outilSurligner.querySelector(".outil-texte").textContent = deja ? "Retirer le trait" : "Surligner";
  outilSurligner.classList.add("visible");
  const l = outilSurligner.offsetWidth;
  outilSurligner.style.left = `${Math.max(8, Math.min(rect.left + rect.width / 2 - l / 2, innerWidth - l - 8))}px`;
  outilSurligner.style.top = `${Math.max(40, rect.top - 40)}px`;
});
// Le bouton ne vole pas la sélection.
outilSurligner.addEventListener("mousedown", (e) => e.preventDefault());
outilSurligner.addEventListener("click", surligner);
editeur.addEventListener("keydown", (e) => {
  if (e.ctrlKey && !e.altKey && e.key.toLowerCase() === "m") {
    e.preventDefault();
    surligner();
  }
});

// ---------- Une deuxième copie, ailleurs ----------
const etatSecondeCopie = document.querySelector("#seconde-copie-etat");
const boutonSecondeCopie = document.querySelector("#choisir-seconde-copie");
const retirerSecondeCopie = document.querySelector("#retirer-seconde-copie");

async function majSecondeCopie() {
  let etat = null;
  try {
    etat = await invoke("etat_second_emplacement");
  } catch {}
  if (!etat || !etat.chemin) {
    etatSecondeCopie.textContent = "Une deuxième copie de ton journal chaque jour, sur un disque externe par exemple.";
    boutonSecondeCopie.textContent = "Choisir un dossier…";
    retirerSecondeCopie.hidden = true;
    return;
  }
  boutonSecondeCopie.textContent = "Changer de dossier…";
  retirerSecondeCopie.hidden = false;
  if (!etat.present) {
    etatSecondeCopie.textContent = `${etat.chemin} · introuvable pour l'instant (disque débranché ?). La copie se fera dès qu'il sera là.`;
  } else if (etat.derniere) {
    etatSecondeCopie.textContent = `${etat.chemin} · dernière copie le ${versTexte(depuisIso(etat.derniere))}.`;
  } else {
    etatSecondeCopie.textContent = `${etat.chemin} · la première copie arrive.`;
  }
}

boutonSecondeCopie.addEventListener("click", async () => {
  let chemin = null;
  try {
    chemin = await invoke("plugin:dialog|open", {
      options: { directory: true, title: "Où ranger la deuxième copie de ton journal ?" },
    });
  } catch {}
  if (!chemin || typeof chemin !== "string") return;
  try {
    await invoke("definir_second_emplacement", { chemin });
    await invoke("daily_backup", { today: aujourdhuiIso() });
  } catch {
    zoneEtat.textContent = "La deuxième copie n'a pas pu se faire dans ce dossier.";
    zoneEtat.classList.add("erreur");
  }
  majSecondeCopie();
});

retirerSecondeCopie.addEventListener("click", async () => {
  const ok = await demander(
    "Ne plus faire de deuxième copie ? Les copies déjà faites restent là où elles sont.",
    "Oui, arrêter",
    "Annuler",
  );
  if (!ok) return;
  await invoke("definir_second_emplacement", { chemin: null }).catch(() => {});
  majSecondeCopie();
});

majSecondeCopie();
// Si le disque est branché plus tard dans la journée, la copie se fait quand même.
chaqueMinute(() => {
  invoke("daily_backup", { today: aujourdhuiIso() })
    .catch(() => {})
    .finally(majSecondeCopie);
}, 20);

// =====================================================================
//     Plusieurs onglets par jour, et « plus tard dans la journée »
// =====================================================================

// ---------- Les onglets ----------
const zoneOnglets = document.querySelector("#onglets-jour");
const pagePrincipale = document.querySelector(".page");
// Les bords des panneaux sont mesurés une fois, puis seulement quand ils bougent (et non à chaque mouvement de souris).
const bordsPanneaux = { gauche: 0, droite: innerWidth, frais: false };
function mesurerBords() {
  bordsPanneaux.gauche = panneauGauche.getBoundingClientRect().right;
  bordsPanneaux.droite = panneau.getBoundingClientRect().left;
  bordsPanneaux.frais = true;
}
const perimer = () => { bordsPanneaux.frais = false; };
window.addEventListener("resize", perimer);
// (Les panneaux ne s'animent plus en largeur : la classe « ouvert » suffit, le MutationObserver ci-dessous la voit.)
new MutationObserver(perimer).observe(document.body, { attributes: true, attributeFilter: ["class"] });
document.addEventListener("mousemove", (e) => {
  // Seulement quand la souris est au-dessus de la page elle-même (pas des panneaux, même tout en haut).
  if (!bordsPanneaux.frais) mesurerBords();
  const { gauche, droite } = bordsPanneaux;
  const surPage = e.clientX > gauche && e.clientX < droite;
  const surPanneau = e.target.closest && e.target.closest(".panneau, .panneau-gauche, .photos");
  document.body.classList.toggle("souris-en-haut", e.clientY < 190 && surPage && !surPanneau);
});
document.addEventListener("mouseleave", () => document.body.classList.remove("souris-en-haut"));

function nomOnglet(i) {
  return onglets[i].nom || `Page ${i + 1}`;
}

function dessinerOnglets() {
  zoneOnglets.innerHTML = "";
  zoneOnglets.classList.toggle("plusieurs", onglets.length > 1);
  if (onglets.length > 1) {
    onglets.forEach((o, i) => {
      const onglet = document.createElement("div");
      onglet.className = "onglet-jour" + (i === ongletActif ? " actif" : "");
      const nom = document.createElement("button");
      nom.type = "button";
      nom.className = "onglet-nom";
      nom.textContent = nomOnglet(i);
      nom.setAttribute("aria-label", `${nomOnglet(i)} (double-clic pour renommer)`);
      nom.addEventListener("click", () => changerOnglet(i));
      nom.addEventListener("dblclick", () => renommerOnglet(i, nom));
      const fermer = document.createElement("button");
      fermer.type = "button";
      fermer.className = "fermer-onglet";
      fermer.setAttribute("aria-label", `Supprimer l'onglet ${nomOnglet(i)}`);
      fermer.innerHTML =
        '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      fermer.addEventListener("click", () => supprimerOnglet(i));
      onglet.append(nom, fermer);
      zoneOnglets.append(onglet);
    });
  }
  const ajouter = document.createElement("button");
  ajouter.type = "button";
  ajouter.className = "ajouter-onglet";
  ajouter.innerHTML =
    '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 6v12M6 12h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span class="ajouter-onglet-texte">Nouvel onglet</span>';
  ajouter.setAttribute("aria-label", "Ouvrir un nouvel onglet pour ce jour");
  ajouter.addEventListener("click", nouvelOnglet);
  zoneOnglets.append(ajouter);
}

async function changerOnglet(i, { focus = true } = {}) {
  if (i === ongletActif) return;
  onglets[ongletActif].md = editeurVersMarkdown();
  document.body.classList.add("changement-onglet");
  await pause(130);
  ongletActif = i;
  construireEditeur(onglets[i].md);
  dessinerOnglets();
  requestAnimationFrame(() => document.body.classList.remove("changement-onglet"));
  if (focus) {
    editeur.focus();
    curseurDans(editeur, false);
  }
}

async function nouvelOnglet() {
  if (!(await autoriserModification())) return;
  memoriser("nouvel onglet", "texte");
  onglets[ongletActif].md = editeurVersMarkdown();
  onglets.push({ nom: "", md: "" });
  await changerOnglet(onglets.length - 1);
  planifierEnregistrement();
}

async function supprimerOnglet(i) {
  if (onglets.length < 2) return;
  if (!(await autoriserModification())) return;
  onglets[ongletActif].md = editeurVersMarkdown();
  if (texteBrut(onglets[i].md).trim()) {
    const ok = await demander(
      `Supprimer « ${nomOnglet(i)} » et ce qu'il contient ? (Ctrl+Z pour le faire revenir)`,
      "Oui, supprimer",
      "Annuler",
    );
    if (!ok) return;
  }
  memoriser("onglet supprimé", "texte");
  onglets.splice(i, 1);
  if (i < ongletActif) ongletActif--;
  ongletActif = Math.min(ongletActif, onglets.length - 1);
  construireEditeur(onglets[ongletActif].md);
  dessinerOnglets();
  await enregistrer();
}

function renommerOnglet(i, el) {
  el.contentEditable = "true";
  el.classList.add("renomme");
  el.focus();
  const r = document.createRange();
  r.selectNodeContents(el);
  getSelection().removeAllRanges();
  getSelection().addRange(r);
  const finir = async (garder) => {
    el.removeEventListener("blur", surBlur);
    const nom = el.textContent.replace(/\s+/g, " ").replace(/-->/g, "").trim().slice(0, 40);
    if (garder && nom !== onglets[i].nom && nom !== `Page ${i + 1}`) {
      if (!(await autoriserModification())) return dessinerOnglets();
      memoriser("nom de l'onglet", "texte");
      onglets[i].nom = nom;
      planifierEnregistrement();
    }
    dessinerOnglets();
  };
  const surBlur = () => finir(true);
  el.addEventListener("blur", surBlur);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      el.blur();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      el.removeEventListener("blur", surBlur);
      dessinerOnglets();
    }
  });
}

// ---------- « Plus tard dans la journée » ----------
const optionPlusTard = document.querySelector("#option-plus-tard");
const SEUIL_PLUS_TARD = 90 * 60 * 1000; // 1 h 30 sans écrire
try {
  optionPlusTard.checked = localStorage.getItem("refuge.plustard") !== "non";
} catch {}
optionPlusTard.addEventListener("change", () => {
  try {
    localStorage.setItem("refuge.plustard", optionPlusTard.checked ? "oui" : "non");
  } catch {}
  if (!optionPlusTard.checked) reprendreAvant({ focus: false });
});

const PHRASES_PLUS_TARD = {
  jour: ["Plus tard dans la journée", "Un peu plus tard…", "Quelques heures ont passé", "En revenant", "Plus tard, au fil de la journée"],
  soir: ["Le soir venu", "Plus tard, ce soir", "En fin de journée", "Quand la journée s'achève"],
  nuit: ["Plus tard dans la nuit", "Tard, ce soir", "Quand tout s'est calmé"],
};

function phrasePlusTard() {
  const h = new Date().getHours();
  const liste = h >= 22 || h < 4 ? PHRASES_PLUS_TARD.nuit : h >= 18 ? PHRASES_PLUS_TARD.soir : PHRASES_PLUS_TARD.jour;
  return liste[Math.floor(Math.random() * liste.length)];
}

function creerSeparateur(texte, provisoire) {
  const p = document.createElement("p");
  p.className = "separateur" + (provisoire ? " provisoire" : "");
  p.contentEditable = "false";
  p.dataset.texte = texte;
  const t = document.createElement("span");
  t.className = "separateur-texte";
  t.textContent = texte;
  p.append(t);
  if (provisoire) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "reprendre";
    b.textContent = "ou reprendre là où j'en étais";
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", () => reprendreAvant());
    p.append(b);
  }
  return p;
}

let derniereNoteSaisie = 0;
function noterSaisie() {
  const t = Date.now();
  if (t - derniereNoteSaisie < 10000) return;
  derniereNoteSaisie = t;
  try {
    localStorage.setItem("refuge.derniereSaisie", JSON.stringify({ date: dateCourante, t }));
  } catch {}
}

function estVide(n) {
  return n.nodeType === Node.TEXT_NODE ? !n.textContent.trim() : !n.classList.contains("separateur") && !n.textContent.trim() && !n.querySelector("img");
}

function proposerSeparateur() {
  if (!optionPlusTard.checked || dateCourante !== aujourdhuiIso()) return;
  if (editeur.querySelector(".separateur.provisoire")) return;
  let derniere = null;
  try {
    const d = JSON.parse(localStorage.getItem("refuge.derniereSaisie") || "null");
    if (d && d.date === dateCourante) derniere = d.t;
  } catch {}
  if (!derniere || Date.now() - derniere < SEUIL_PLUS_TARD) return;
  if (!editeur.textContent.trim()) return;
  // On range les lignes vides du bas, puis on pose la séparation et une ligne neuve.
  while (editeur.lastChild && estVide(editeur.lastChild)) editeur.lastChild.remove();
  if (editeur.lastChild && editeur.lastChild.classList && editeur.lastChild.classList.contains("separateur")) return;
  const ligne = paragrapheVide();
  editeur.append(creerSeparateur(phrasePlusTard(), true), ligne);
  editeur.focus();
  curseurDans(ligne, true);
  montrerFinDuTexte();
  // Pour ne pas la reproposer à chaque retour sur la fenêtre.
  derniereNoteSaisie = 0;
  noterSaisie();
}

// Revenir au paragraphe d'avant : la séparation (pas encore utilisée) s'efface.
function reprendreAvant({ focus = true } = {}) {
  const sep = editeur.querySelector(".separateur.provisoire");
  if (!sep) return;
  while (sep.nextSibling) sep.nextSibling.remove();
  sep.remove();
  while (editeur.lastChild && estVide(editeur.lastChild) && editeur.childNodes.length > 1) editeur.lastChild.remove();
  if (!editeur.firstChild) editeur.append(paragrapheVide());
  if (focus) {
    editeur.focus();
    curseurDans(editeur.lastChild, false);
  }
}

// Écrire après la séparation la rend définitive ; écrire au-dessus la fait disparaître.
function nettoyerSeparateur() {
  const sep = editeur.querySelector(".separateur.provisoire");
  if (!sep) return;
  let apres = "";
  for (let n = sep.nextSibling; n; n = n.nextSibling) apres += n.textContent;
  if (apres.trim()) {
    sep.classList.remove("provisoire");
    sep.querySelector(".reprendre")?.remove();
    return;
  }
  const bloc = blocCourant();
  if (bloc && bloc !== sep && bloc.compareDocumentPosition(sep) & Node.DOCUMENT_POSITION_FOLLOWING) {
    while (sep.nextSibling) sep.nextSibling.remove();
    sep.remove();
  }
}

// Quand on revient sur la fenêtre restée ouverte, bien plus tard.
window.addEventListener("focus", () => setTimeout(proposerSeparateur, 300));

// =====================================================================
//     Les catégories en plus (à ajouter dans « Organiser mes panneaux »)
// =====================================================================
const estRange = (id) => disposition.caches.includes(id);
let minuterieMetaEnPlus = null;
function planifierMetaEnPlus() {
  clearTimeout(minuterieMetaEnPlus);
  minuterieMetaEnPlus = setTimeout(enregistrerMeta, 400);
}

// Un champ relié à la page du jour : protégé sur les jours passés, et Ctrl+Z possible.
function relierChamp(el, lire, ecrire, libelle) {
  let memorise = false;
  el.addEventListener(
    "beforeinput",
    (e) => {
      if (dateCourante === aujourdhuiIso() || joursAutorises.has(dateCourante)) return;
      e.preventDefault();
      autoriserModification();
    },
    true,
  );
  el.addEventListener("focus", () => (memorise = false));
  el.addEventListener("input", () => {
    if (!memorise) {
      memoriser(libelle);
      memorise = true;
    }
    ecrire(el.value);
    planifierMetaEnPlus();
  });
  return () => (el.value = lire() || "");
}

function valeurOuRien(cle, v) {
  if (v.trim()) meta[cle] = v;
  else delete meta[cle];
}

// ---------- Mon rêve de la nuit (le matin seulement, ou s'il y a déjà un rêve) ----------
const champReve = document.querySelector("#champ-reve");
const afficherReve = relierChamp(champReve, () => meta.reve, (v) => valeurOuRien("reve", v), "rêve de la nuit");

const optionReve = document.querySelector("#option-reve");
try {
  optionReve.checked = localStorage.getItem("refuge.reveJournee") === "oui";
} catch {}
optionReve.addEventListener("change", () => {
  try {
    localStorage.setItem("refuge.reveJournee", optionReve.checked ? "oui" : "non");
  } catch {}
  majMomentReve();
});

function majMomentReve() {
  const h = new Date().getHours();
  const matin = optionReve.checked || (h >= 4 && h < 12);
  const auj = dateCourante === aujourdhuiIso();
  document.querySelector("#bloc-reve").classList.toggle("hors-moment", !(meta.reve || (auj && matin)));
  majPiles();
}
chaqueMinute(majMomentReve, 10);

// ---------- Mots du jour ----------
const zoneMots = document.querySelector("#compteur-mots");
let minuterieMots = null;
const optionMots = document.querySelector("#option-mots");
const compteurMots = document.querySelector("#compteur-mots");
try {
  optionMots.checked = localStorage.getItem("refuge.mots") === "oui";
} catch {}
optionMots.addEventListener("change", () => {
  try {
    localStorage.setItem("refuge.mots", optionMots.checked ? "oui" : "non");
  } catch {}
  majMots();
});

function majMots() {
  compteurMots.hidden = !optionMots.checked;
  if (!optionMots.checked) return;
  const texte = texteBrut(markdownDuJour()).replace(/ · /g, " ");
  const n = texte.split(/\s+/).filter((m) => /[\p{L}\p{N}]/u.test(m)).length;
  const quand = dateCourante === aujourdhuiIso() ? "aujourd'hui" : "ce jour-là";
  zoneMots.textContent = n ? `${n.toLocaleString("fr-FR")} mot${n > 1 ? "s" : ""} ${quand}` : `Pas encore de mots ${quand}`;
}
editeur.addEventListener("input", () => {
  clearTimeout(minuterieMots);
  minuterieMots = setTimeout(majMots, 600);
});

// ---------- Le ciel du jour : la lune, et le soleil ----------
function ageDeLune(date) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const a = ((jd - 2451550.1) / 29.530588853) % 1;
  return a < 0 ? a + 1 : a;
}

function nomDeLune(a) {
  if (a < 0.03 || a > 0.97) return "Nouvelle lune";
  if (a < 0.22) return "Premier croissant";
  if (a < 0.28) return "Premier quartier";
  if (a < 0.47) return "Lune gibbeuse croissante";
  if (a < 0.53) return "Pleine lune";
  if (a < 0.72) return "Lune gibbeuse décroissante";
  if (a < 0.78) return "Dernier quartier";
  return "Dernier croissant";
}

function dessinLune(a, r = 15) {
  const c = r + 1;
  const cosv = Math.cos(2 * Math.PI * a);
  const rx = (Math.abs(cosv) * r).toFixed(2);
  const croissante = a < 0.5;
  const s1 = croissante ? 1 : 0;
  const s2 = croissante ? (cosv > 0 ? 0 : 1) : cosv > 0 ? 1 : 0;
  return `<svg viewBox="0 0 ${2 * c} ${2 * c}" width="${2 * c}" height="${2 * c}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" class="lune-ombre"/><path d="M${c} ${c - r}A${r} ${r} 0 0 ${s1} ${c} ${c + r}A${rx} ${r} 0 0 ${s2} ${c} ${c - r}z" class="lune-claire"/></svg>`;
}

function heureCourte(iso) {
  const d = new Date(iso);
  return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`;
}

function afficherSoleil(c) {
  const zone = document.querySelector("#ciel-soleil");
  if (!c || !c.lever || !c.coucher) {
    zone.textContent = "";
    return;
  }
  const duree = (new Date(c.coucher) - new Date(c.lever)) / 60000;
  zone.innerHTML = `<span class="soleil-ligne"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 18h16M7.5 18a4.5 4.5 0 0 1 9 0M12 7v3M5.6 10.6l1.6 1.2M18.4 10.6l-1.6 1.2"/></svg>${heureCourte(c.lever)}</span><span class="soleil-ligne"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 18h16M7.5 18a4.5 4.5 0 0 1 9 0M12 10V7M10.5 8.5L12 10l1.5-1.5"/></svg>${heureCourte(c.coucher)}</span><span class="soleil-duree">${Math.floor(duree / 60)} h ${String(Math.round(duree % 60)).padStart(2, "0")} de jour</span>`;
}

async function afficherCiel() {
  if (estRange("bloc-meteo") || document.querySelector("#bloc-meteo").classList.contains("petit")) return;
  const d = depuisIso(dateCourante);
  d.setHours(21, 0, 0, 0);
  const a = ageDeLune(d);
  document.querySelector("#ciel-lune").innerHTML = dessinLune(a);
  document.querySelector("#ciel-phase").textContent = nomDeLune(a);
  afficherSoleil(meta.ciel);
  if (meta.ciel || dateCourante !== aujourdhuiIso()) return;
  const lieu = lireLieu();
  if (!lieu) return;
  const pour = dateCourante;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lieu.lat}&longitude=${lieu.lon}&daily=sunrise,sunset&timezone=auto&start_date=${pour}&end_date=${pour}`;
    const donnees = await (await fetch(url)).json();
    if (pour !== dateCourante) return;
    const c = { lever: donnees.daily.sunrise[0], coucher: donnees.daily.sunset[0] };
    if (!c.lever || !c.coucher) return;
    meta.ciel = c;
    afficherSoleil(c);
    planifierMetaEnPlus();
  } catch {}
}


// ---------- Tout remettre à jour quand on change de jour ----------
function afficherBlocsEnPlus() {
  afficherReve();
  majMomentReve();
  majMots();
  afficherCiel();
  majPiles();
}
window.blocsEnPlusPrets = true;

// =====================================================================
//     Organiser les panneaux, directement sur la vraie page
// =====================================================================
let enEdition = false;
const barreEdition = document.querySelector("#barre-edition");
const tiroir = document.querySelector("#tiroir-categories");
const listeTiroir = document.querySelector("#tiroir-liste");
const repereEdition = document.querySelector("#repere-edition");

function entrerEdition() {
  if (enEdition) return;
  enEdition = true;
  basculerPanneau(true);
  basculerPanneauGauche(true);
  document.body.classList.add("edition");
  barreEdition.hidden = false;
  tiroir.hidden = false;
  appliquerDisposition();
}

function sortirEdition() {
  if (!enEdition) return;
  enEdition = false;
  document.body.classList.remove("edition");
  barreEdition.hidden = true;
  tiroir.hidden = true;
  finDeplacementEdition();
  appliquerDisposition();
  editeur.focus();
}

document.querySelector("#terminer-edition").addEventListener("click", sortirEdition);
// Copier la disposition (pour la partager, ou en faire celle par défaut de l'app).
document.querySelector("#copier-disposition").addEventListener("click", async () => {
  const texte = JSON.stringify(disposition);
  let ok = false;
  try {
    await navigator.clipboard.writeText(texte);
    ok = true;
  } catch {
    const zone = document.createElement("textarea");
    zone.value = texte;
    document.body.append(zone);
    zone.select();
    try {
      ok = document.execCommand("copy");
    } catch {}
    zone.remove();
  }
  petitRetour(ok ? "Disposition copiée · tu peux la coller où tu veux" : "La copie n'a pas marché", "refaire");
});
document.querySelector("#base-edition").addEventListener("click", async () => {
  const ok = await demander("Revenir à la disposition de base ? Tes catégories reprendront leur place d'origine.", "Oui, revenir", "Annuler");
  if (!ok) return;
  disposition = structuredClone(DISPOSITION_DE_BASE);
  enregistrerDisposition();
  appliquerDisposition();
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && enEdition && !reponseAvertissement) {
    e.stopImmediatePropagation();
    sortirEdition();
  }
});

// Sur chaque catégorie : une poignée, le choix large / petite, et la croix pour la ranger.
function decorerEdition() {
  document.querySelectorAll(".edition-outils").forEach((x) => x.remove());
  document.querySelectorAll(".pousse-bas .edition-bas").forEach((x) => x.remove());
  if (enEdition) {
    for (const id of Object.keys(NOMS_BLOCS)) {
      const bloc = document.getElementById(id);
      if (!bloc || bloc.classList.contains("masque-reglage")) continue;
      bloc.append(outilsEdition(id));
    }
    for (const cote of ["gauche", "droite"]) {
      const pousse = conteneurs[cote].querySelector(".pousse-bas");
      if (!pousse) continue;
      const ligne = document.createElement("div");
      ligne.className = "edition-bas";
      ligne.draggable = true;
      ligne.textContent = "Fixé en bas";
      ligne.title = "";
      ligne.addEventListener("dragstart", (e) => {
        deplacement = { type: "bas", cote };
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", BAS);
      });
      ligne.addEventListener("dragend", finDeplacementEdition);
      pousse.append(ligne);
    }
  }
  dessinerTiroir();
}

function outilsEdition(id) {
  const outils = document.createElement("div");
  outils.className = "edition-outils";
  outils.draggable = true;
  const commandes = document.createElement("div");
  commandes.className = "edition-commandes";
  const taille = document.createElement("div");
  taille.className = "edition-taille";
  for (const [valeur, nom, aide] of [
    ["large", "Large", "Taille large"],
    ["petit", "Petite", "Version petite, minimaliste"],
  ]) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = nom;
    b.setAttribute("aria-label", aide);
    const actif = (disposition.tailles?.[id] || "large") === valeur;
    b.classList.toggle("actif", actif);
    b.setAttribute("aria-pressed", String(actif));
    b.addEventListener("click", () => {
      if (!disposition.tailles) disposition.tailles = {};
      if (valeur === "large") delete disposition.tailles[id];
      else disposition.tailles[id] = valeur;
      enregistrerDisposition();
      appliquerDisposition();
    });
    taille.append(b);
  }
  const ranger_ = document.createElement("button");
  ranger_.type = "button";
  ranger_.className = "edition-ranger";
  ranger_.setAttribute("aria-label", `Ranger ${NOMS_BLOCS[id]} dans les catégories en plus`);
  ranger_.innerHTML =
    '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  ranger_.addEventListener("click", () => {
    ranger(id);
    enregistrerDisposition();
    appliquerDisposition();
  });
  if (PETIT_POSSIBLE.has(id)) commandes.append(taille, ranger_);
  else commandes.append(ranger_);
  outils.append(commandes);
  // Les boutons ne lancent pas de glisser.
  commandes.addEventListener("mousedown", (e) => e.stopPropagation());
  outils.addEventListener("dragstart", (e) => {
    if (e.target !== outils) return;
    deplacement = { type: "bloc", id };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
    const bloc = document.getElementById(id);
    const r = bloc.getBoundingClientRect();
    e.dataTransfer.setDragImage(bloc, e.clientX - r.left, e.clientY - r.top);
    requestAnimationFrame(() => bloc.classList.add("glisse-edition"));
  });
  outils.addEventListener("dragend", finDeplacementEdition);
  return outils;
}

function dessinerTiroir() {
  listeTiroir.innerHTML = "";
  const ranges = Object.keys(NOMS_BLOCS).filter((id) => disposition.caches.includes(id));
  for (const id of ranges) {
    const puce = document.createElement("div");
    puce.className = "puce-tiroir";
    puce.draggable = true;
    const nom = document.createElement("span");
    nom.textContent = NOMS_BLOCS[id];
    const plus = document.createElement("button");
    plus.type = "button";
    plus.setAttribute("aria-label", `Ajouter ${NOMS_BLOCS[id]}`);
    plus.innerHTML =
      '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M12 6v12M6 12h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
    plus.addEventListener("click", () => {
      disposition.caches = disposition.caches.filter((x) => x !== id);
      enregistrerDisposition();
      appliquerDisposition();
    });
    puce.append(nom, plus);
    puce.addEventListener("dragstart", (e) => {
      deplacement = { type: "bloc", id };
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", id);
    });
    puce.addEventListener("dragend", finDeplacementEdition);
    listeTiroir.append(puce);
  }
  document.querySelector("#tiroir-vide").hidden = ranges.length > 0;
}

function finDeplacementEdition() {
  deplacement = null;
  repereEdition.hidden = true;
  document.querySelectorAll(".glisse-edition").forEach((x) => x.classList.remove("glisse-edition"));
  document.querySelectorAll(".cible-superposer").forEach((x) => x.classList.remove("cible-superposer"));
  tiroir.classList.remove("survol");
}

// Où lâcher : au milieu d'une catégorie pour superposer, sinon entre deux.
function cibleEdition(conteneur, e) {
  const dragueId = deplacement && deplacement.type === "bloc" ? deplacement.id : null;
  if (dragueId) {
    const cible = e.target.closest && e.target.closest(".pile, .bloc");
    const el = cible && (cible.closest(".pile") || cible);
    if (el && conteneur.contains(el) && el.id !== dragueId && !el.querySelector(`#${dragueId}`)) {
      const r = el.getBoundingClientRect();
      if (e.clientY > r.top + r.height * 0.25 && e.clientY < r.bottom - r.height * 0.25) {
        return { superposer: el.dataset.cle || el.id, el };
      }
    }
  }
  const enfants = [...conteneur.children]
    .flatMap((c) => (c.matches(".rangee") ? [...c.children] : [c]))
    .filter(
      (c) =>
        (c.matches(".pile, .pousse-bas") || (c.matches(".bloc") && !c.classList.contains("masque-reglage"))) &&
        c.id !== dragueId,
    );
  let i = 0;
  for (const c of enfants) {
    const r = c.getBoundingClientRect();
    if (e.clientY > r.top + r.height / 2) i++;
  }
  const avantEl = enfants[i];
  const apresEl = enfants[i - 1];
  const cr = conteneur.getBoundingClientRect();
  let y;
  if (avantEl) y = avantEl.getBoundingClientRect().top - 11;
  else if (apresEl) y = apresEl.getBoundingClientRect().bottom + 11;
  else y = cr.top + 30;
  return { avant: avantEl ? avantEl.dataset.cle || avantEl.id : null, y, cr };
}

for (const cote of ["gauche", "droite"]) {
  const conteneur = conteneurs[cote];
  conteneur.addEventListener("dragover", (e) => {
    if (!enEdition || !deplacement) return;
    e.preventDefault();
    document.querySelectorAll(".cible-superposer").forEach((x) => x.classList.remove("cible-superposer"));
    const c = cibleEdition(conteneur, e);
    if (c.superposer) {
      c.el.classList.add("cible-superposer");
      repereEdition.hidden = true;
      return;
    }
    repereEdition.hidden = false;
    repereEdition.style.left = `${c.cr.left + 14}px`;
    repereEdition.style.width = `${c.cr.width - 28}px`;
    repereEdition.style.top = `${c.y}px`;
  });
  conteneur.addEventListener("dragleave", (e) => {
    if (!conteneur.contains(e.relatedTarget)) {
      repereEdition.hidden = true;
      conteneur.querySelectorAll(".cible-superposer").forEach((x) => x.classList.remove("cible-superposer"));
    }
  });
  conteneur.addEventListener("drop", (e) => {
    if (!enEdition || !deplacement) return;
    e.preventDefault();
    const c = cibleEdition(conteneur, e);
    if (deplacement.type === "bloc") {
      const id = deplacement.id;
      retirerDePartout(id);
      if (c.superposer) {
        const o = ouEst(c.superposer);
        if (o) {
          const item = disposition[o.cote][o.i];
          if (estPile(item)) item.pile.push(id);
          else disposition[o.cote][o.i] = { pile: [item, id], auto: false };
        } else inserer(cote, null, id);
      } else {
        inserer(cote, c.avant, id);
      }
      disposition.caches = disposition.caches.filter((x) => x !== id);
    } else if (deplacement.type === "bas" && deplacement.cote === cote) {
      disposition[cote] = disposition[cote].filter((x) => x !== BAS);
      inserer(cote, c.avant !== BAS ? c.avant : null, BAS);
    }
    finDeplacementEdition();
    enregistrerDisposition();
    appliquerDisposition();
  });
}

// Lâcher une catégorie sur le tiroir la range.
tiroir.addEventListener("dragover", (e) => {
  if (!deplacement || deplacement.type !== "bloc") return;
  e.preventDefault();
  tiroir.classList.add("survol");
  repereEdition.hidden = true;
});
tiroir.addEventListener("dragleave", (e) => {
  if (!tiroir.contains(e.relatedTarget)) tiroir.classList.remove("survol");
});
tiroir.addEventListener("drop", (e) => {
  if (!deplacement || deplacement.type !== "bloc") return;
  e.preventDefault();
  ranger(deplacement.id);
  finDeplacementEdition();
  enregistrerDisposition();
  appliquerDisposition();
});

window.editionPrete = true;

// ---------- Pages spéciales en petit : le nom de l'icône au survol ----------
{
  const nomIcone = document.querySelector("#nom-icone");
  for (const b of document.querySelectorAll("#bloc-pages-speciales [data-nom]")) {
    b.addEventListener("mouseenter", () => {
      nomIcone.textContent = b.dataset.nom;
      nomIcone.classList.add("visible");
    });
    b.addEventListener("mouseleave", () => nomIcone.classList.remove("visible"));
  }
}

// ---------- Clic droit sur une catégorie : version petite ou grande ----------
for (const cote of ["gauche", "droite"]) {
  conteneurs[cote].addEventListener("contextmenu", (e) => {
    if (e.target.closest("input, textarea, [contenteditable='true']")) return;
    const bloc = e.target.closest(".bloc");
    if (!bloc || !PETIT_POSSIBLE.has(bloc.id)) return;
    e.preventDefault();
    if (!disposition.tailles) disposition.tailles = {};
    const petit = disposition.tailles[bloc.id] === "petit";
    if (petit) delete disposition.tailles[bloc.id];
    else disposition.tailles[bloc.id] = "petit";
    enregistrerDisposition();
    appliquerDisposition();
    petitRetour(`${NOMS_BLOCS[bloc.id]} · version ${petit ? "grande" : "petite"}`, "refaire");
  });
}

// =====================================================================
//     Le bilan de l'année, la rétrospective, et une page en image
// =====================================================================

// Les mots trop courants pour dire quelque chose d'une année.
const MOTS_VIDES = new Set(
  "alors aussi autre avant avec avoir bien car cela celle celui cette comme dans depuis donc elle elles encore entre était étais être fait faire faut juste leur leurs mais même mieux moins notre nous parce pendant peut plus pour pourquoi quand quelque quoi sans sera serait seulement sont suis sous tout toute toutes tous très trop vers voilà votre vraiment ça aujourd'hui aujourd’hui avais avait chose choses fois peu beaucoup après rien jamais toujours ainsi déjà parfois souvent quelques autres dont cest c'est j'ai j’ai qu'il qu’il n'est n’est d'un d’un d'une d’une".split(
    " ",
  ),
);

async function dessinerBilanAnnee() {
  const annee = anneeBilan;
  document.querySelector("#titre-bilan").textContent = `Ton année ${annee}`;
  document.querySelector("#bilan-suivant").disabled = annee >= journeeDuMoment().getFullYear();
  contenuBilan.innerHTML = '<p class="vide">Un instant…</p>';
  const prefixe = `${annee}-`;
  const pages = (await chargerToutesLesPages()).filter((p) => p.date.startsWith(prefixe));
  const jours = (await invoke("list_days").catch(() => [])).filter((j) => j.date.startsWith(prefixe));
  const metas = await Promise.all(
    jours.map((j) =>
      invoke("load_meta", { date: j.date })
        .then((t) => ({ date: j.date, ...JSON.parse(t) }))
        .catch(() => ({ date: j.date })),
    ),
  );
  if (!bilanAnnuel || anneeBilan !== annee) return;
  const textes = pages.map((p) => texteBrut(p.texte));
  contenuBilan.innerHTML = "";
  if (!jours.length) {
    contenuBilan.innerHTML = '<p class="vide">Rien d\'écrit cette année-là. Le refuge t\'attendait.</p>';
    return;
  }

  // La plus longue série de jours écrits d'affilée
  const dates = jours.map((j) => j.date).sort();
  let serie = 1;
  let meilleure = 1;
  for (let i = 1; i < dates.length; i++) {
    const ecart = (depuisIso(dates[i]) - depuisIso(dates[i - 1])) / 86400000;
    serie = Math.round(ecart) === 1 ? serie + 1 : 1;
    meilleure = Math.max(meilleure, serie);
  }
  const nbPhotos = metas.filter((m) => (m.photos || []).length).length;
  const chiffres = document.createElement("div");
  chiffres.className = "bilan-chiffres";
  for (const [valeur, libelle] of [
    [jours.length, jours.length > 1 ? "jours écrits" : "jour écrit"],
    [formaterNombre(compterMots(textes.join(" "))), "mots"],
    [nbPhotos, nbPhotos > 1 ? "photos" : "photo"],
    [meilleure, meilleure > 1 ? "jours d'affilée" : "jour d'affilée"],
  ]) {
    const c = document.createElement("div");
    c.className = "bilan-chiffre";
    c.innerHTML = `<strong>${valeur}</strong><span>${libelle}</span>`;
    chiffres.append(c);
  }
  contenuBilan.append(chiffres);

  // Mois par mois : une petite barre par mois
  const parMois = Array.from({ length: 12 }, (_, m) => dates.filter((d) => Number(d.slice(5, 7)) === m + 1).length);
  const max = Math.max(...parMois, 1);
  const blocMois = document.createElement("section");
  blocMois.innerHTML = '<p class="bilan-titre">Mois par mois · un clic pour feuilleter</p>';
  const barres = document.createElement("div");
  barres.className = "bilan-mois";
  parMois.forEach((n, m) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "bilan-mois-barre";
    b.disabled = !n;
    b.setAttribute("aria-label", `${MOIS[m]} : ${n} jour${n > 1 ? "s" : ""} écrit${n > 1 ? "s" : ""}`);
    b.innerHTML = `<i style="height:${Math.max(4, (n / max) * 100)}%"></i><span>${MOIS[m].slice(0, 3)}</span>`;
    if (n) b.addEventListener("click", () => ouvrirRetro(annee, m));
    barres.append(b);
  });
  blocMois.append(barres);
  const moisFort = parMois.indexOf(Math.max(...parMois));
  const phraseMois = document.createElement("p");
  phraseMois.className = "bilan-phrase";
  phraseMois.textContent = `C'est en ${MOIS[moisFort]} que tu es venu le plus souvent.`;
  blocMois.append(phraseMois);
  contenuBilan.append(blocMois);

  // Les humeurs de l'année
  const comptes = HUMEURS.map((h) => ({ h, n: metas.filter((m) => m.humeur === h.id).length })).filter((x) => x.n);
  if (comptes.length) {
    const total = comptes.reduce((t, x) => t + x.n, 0);
    const bloc = document.createElement("section");
    bloc.innerHTML = '<p class="bilan-titre">Tes humeurs</p>';
    const barre = document.createElement("div");
    barre.className = "bilan-humeurs";
    const legende = document.createElement("div");
    legende.className = "bilan-legende";
    for (const { h, n } of comptes) {
      const part = document.createElement("i");
      part.style.width = `${(n / total) * 100}%`;
      part.style.background = h.couleur;
      barre.append(part);
      const l = document.createElement("span");
      l.style.setProperty("--c", h.couleur);
      l.textContent = `${h.nom} · ${n}`;
      legende.append(l);
    }
    const plus = [...comptes].sort((a, b) => b.n - a.n)[0];
    const phrase = document.createElement("p");
    phrase.className = "bilan-phrase";
    phrase.textContent = `Le plus souvent, tu t'es senti ${plus.h.nom.toLowerCase()}.`;
    bloc.append(barre, legende, phrase);
    contenuBilan.append(bloc);
  }

  // Le mot et la musique de l'année
  const mots = new Map();
  for (const t of textes) {
    for (const m of t.toLowerCase().match(/[\p{L}'’-]{5,}/gu) || []) {
      if (MOTS_VIDES.has(m)) continue;
      mots.set(m, (mots.get(m) || 0) + 1);
    }
  }
  const motAnnee = [...mots].sort((a, b) => b[1] - a[1])[0];
  const morceaux = new Map();
  for (const m of metas) {
    for (const x of m.musiques || []) {
      const cle = `${x.titre}\u0000${x.artiste || ""}`;
      morceaux.set(cle, (morceaux.get(cle) || 0) + 1);
    }
  }
  const morceauAnnee = [...morceaux].sort((a, b) => b[1] - a[1])[0];
  if (motAnnee || morceauAnnee) {
    const bloc = document.createElement("section");
    bloc.innerHTML = '<p class="bilan-titre">Ce qui revient</p>';
    if (motAnnee && motAnnee[1] > 2) {
      const p = document.createElement("p");
      p.className = "bilan-phrase";
      p.textContent = `Le mot qui revient le plus sous ta plume : « ${motAnnee[0]} ».`;
      bloc.append(p);
    }
    if (morceauAnnee) {
      const [titre, artiste] = morceauAnnee[0].split("\u0000");
      const p = document.createElement("p");
      p.className = "bilan-phrase";
      p.textContent = `La musique de ton année : ${titre}${artiste ? ` (${artiste})` : ""}.`;
      bloc.append(p);
    }
    if (bloc.children.length > 1) contenuBilan.append(bloc);
  }

  // Un souvenir de l'année : la page la plus longue
  if (pages.length) {
    const plusLongue = pages.reduce((a, b) => (texteBrut(b.texte).length > texteBrut(a.texte).length ? b : a));
    const texte = texteBrut(plusLongue.texte);
    const phrase = (texte.match(/^.{20,}?[.!?…](\s|$)/) || [texte])[0];
    const court = phrase.length > 220 ? `${phrase.slice(0, phrase.lastIndexOf(" ", 220))}…` : phrase;
    const bloc = document.createElement("section");
    bloc.innerHTML = `<p class="bilan-titre">Ta page la plus longue · ${versTexte(depuisIso(plusLongue.date))}</p>`;
    const p = document.createElement("p");
    p.className = "bilan-souvenir";
    p.textContent = `« ${court.trim()} »`;
    bloc.append(p);
    contenuBilan.append(bloc);
  }

  // Ce que tu as surligné cette année
  const surlignes = [];
  for (const pg of [...pages].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const m of pg.texte.matchAll(/==(.+?)==/g)) {
      const t = m[1].replace(/\*\*?/g, "").trim();
      if (t) surlignes.push({ date: pg.date, texte: t });
    }
  }
  if (surlignes.length) {
    const bloc = document.createElement("section");
    bloc.innerHTML = `<p class="bilan-titre">Ce que tu as surligné · ${surlignes.length} passage${surlignes.length > 1 ? "s" : ""}</p>`;
    const liste = document.createElement("div");
    liste.className = "bilan-surlignes";
    for (const x of surlignes.slice(-6)) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bilan-surligne";
      const t = document.createElement("mark");
      t.textContent = x.texte.length > 200 ? `${x.texte.slice(0, x.texte.lastIndexOf(" ", 200))}…` : x.texte;
      const d = document.createElement("span");
      d.className = "bilan-surligne-date";
      d.textContent = versTexte(depuisIso(x.date));
      b.append(t, d);
      b.addEventListener("click", () => {
        fermerCalque(calqueBilan);
        ouvrirJournee(depuisIso(x.date), { accueil: false });
      });
      liste.append(b);
    }
    bloc.append(liste);
    contenuBilan.append(bloc);
  }

  // En chiffres un peu absurdes
  const petites = metas.flatMap((m) => (m.troisChoses || []).filter((x) => x && x.trim()));
  const lignes = statsAbsurdes(textes, "annee");
  if (petites.length) lignes.push(`Tu as noté ${petites.length} petite${petites.length > 1 ? "s" : ""} chose${petites.length > 1 ? "s" : ""} qui font du bien.`);
  if (lignes.length) {
    const bloc = document.createElement("section");
    bloc.innerHTML = '<p class="bilan-titre">En chiffres un peu absurdes</p>';
    const ul = document.createElement("ul");
    ul.className = "bilan-absurdes";
    for (const l of lignes) {
      const li = document.createElement("li");
      li.textContent = l;
      ul.append(li);
    }
    bloc.append(ul);
    contenuBilan.append(bloc);
  }
  const liens = document.createElement("div");
  liens.className = "bilan-liens";
  const feuilleter = document.createElement("button");
  feuilleter.type = "button";
  feuilleter.className = "lien petit";
  feuilleter.textContent = "Feuilleter toute l'année";
  feuilleter.addEventListener("click", () => ouvrirRetro(annee, null));
  liens.append(feuilleter);
  contenuBilan.append(liens);
}

// ---------- Une page lue comme dans un carnet ----------
function mdVersHtmlLecture(md) {
  const sortie = [];
  let liste = false;
  const fermerListe = () => {
    if (liste) sortie.push("</ul>");
    liste = false;
  };
  for (const ligne of (md || "").replace(/\r\n/g, "\n").split("\n")) {
    if (/^!\[/.test(ligne)) continue;
    const ong = ligne.match(RE_ONGLET);
    const sep = ligne.match(RE_SEPARATEUR);
    const qst = ligne.match(RE_QUESTION);
    if (ong || sep) {
      fermerListe();
      const t = (ong ? ong[1] : sep[1]).trim();
      sortie.push(`<p class="retro-separation">${t ? echapper(t) : "· · ·"}</p>`);
      continue;
    }
    if (qst) {
      fermerListe();
      sortie.push(`<p class="retro-question">${echapper(qst[1].trim())}</p>`);
      continue;
    }
    if (/^- /.test(ligne)) {
      if (!liste) sortie.push("<ul>");
      liste = true;
      sortie.push(`<li>${inlineVersHtml(ligne.slice(2))}</li>`);
      continue;
    }
    fermerListe();
    if (/^## /.test(ligne)) sortie.push(`<h4>${inlineVersHtml(ligne.slice(3))}</h4>`);
    else if (/^# /.test(ligne)) sortie.push(`<h3>${inlineVersHtml(ligne.slice(2))}</h3>`);
    else if (ligne.trim()) sortie.push(`<p>${inlineVersHtml(ligne)}</p>`);
  }
  fermerListe();
  return sortie.join("");
}

async function lirePage(date) {
  let md = "";
  let m = {};
  try {
    md = await invoke("load_entry", { date });
  } catch {}
  try {
    m = JSON.parse(await invoke("load_meta", { date }));
  } catch {}
  return { md, meta: m || {} };
}

async function sourcePhoto(date, chemin) {
  if (date === dateCourante && imagesEnMemoire.has(chemin)) return imagesEnMemoire.get(chemin);
  try {
    return `data:image/jpeg;base64,${await invoke("read_photo", { date, chemin })}`;
  } catch {
    return null;
  }
}

function dateLongue(d) {
  const t = `${versTexte(d)} ${d.getFullYear()}`;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// ---------- La rétrospective : feuilleter un mois (ou une année) ----------
const calqueRetro = document.querySelector("#retro");
const pageRetro = document.querySelector("#retro-page");
const retro = { dates: [], i: 0, page: null };

async function ouvrirRetro(annee, mois) {
  const prefixe = mois == null ? `${annee}-` : `${annee}-${String(mois + 1).padStart(2, "0")}-`;
  const jours = (await invoke("list_days").catch(() => [])).map((j) => j.date);
  const pages = (await chargerToutesLesPages()).map((p) => p.date);
  retro.dates = [...new Set([...jours, ...pages])].filter((d) => d.startsWith(prefixe)).sort();
  if (!retro.dates.length) return;
  retro.i = 0;
  document.querySelector("#titre-retro").textContent =
    mois == null ? `${annee}` : `${MOIS[mois].charAt(0).toUpperCase()}${MOIS[mois].slice(1)} ${annee}`;
  [calqueAnnee, calqueBilan].forEach((c) => !c.hidden && fermerCalque(c));
  ouvrirCalque(calqueRetro);
  await dessinerPageRetro(null);
}

async function dessinerPageRetro(sens) {
  const date = retro.dates[retro.i];
  document.querySelector("#retro-compteur").textContent = `${retro.i + 1} / ${retro.dates.length}`;
  document.querySelector("#retro-precedente").disabled = retro.i === 0;
  document.querySelector("#retro-suivante").disabled = retro.i === retro.dates.length - 1;
  const page = await lirePage(date);
  if (retro.dates[retro.i] !== date) return;
  retro.page = { date, ...page };
  const m = page.meta;
  const h = HUMEURS.find((x) => x.id === m.humeur);
  const morceaux = (m.musiques || []).slice(0, 3).map((x) => `${x.titre}${x.artiste ? ` — ${x.artiste}` : ""}`);
  const html = `
    <p class="retro-date">${echapper(dateLongue(depuisIso(date)))}</p>
    ${m.titre ? `<p class="retro-titre">${echapper(m.titre)}</p>` : ""}
    ${h || m.meteo ? `<p class="retro-infos">${h ? `<span class="retro-humeur" style="--c:${h.couleur}">${echapper(h.nom)}</span>` : ""}${m.meteo ? `<span>${echapper(`${m.meteo.temperature}°C${m.meteo.ville ? `, ${m.meteo.ville}` : ""}`)}</span>` : ""}</p>` : ""}
    <figure class="retro-photo" hidden><img alt="" /></figure>
    <div class="retro-texte">${mdVersHtmlLecture(page.md) || '<p class="vide">Pas de mots ce jour-là, juste un petit signe.</p>'}</div>
    ${morceaux.length ? `<p class="retro-musiques">♪ ${echapper(morceaux.join(" · "))}</p>` : ""}`;
  pageRetro.classList.remove("entre-gauche", "entre-droite");
  void pageRetro.offsetWidth;
  pageRetro.innerHTML = html;
  pageRetro.scrollTop = 0;
  if (sens) pageRetro.classList.add(sens === "suivante" ? "entre-droite" : "entre-gauche");
  const chemin = (m.photos || [])[0];
  if (chemin) {
    const src = await sourcePhoto(date, chemin);
    if (src && retro.dates[retro.i] === date) {
      const fig = pageRetro.querySelector(".retro-photo");
      fig.querySelector("img").src = src;
      fig.hidden = false;
    }
  }
}

function tournerRetro(pas) {
  const i = retro.i + pas;
  if (i < 0 || i >= retro.dates.length) return;
  retro.i = i;
  dessinerPageRetro(pas > 0 ? "suivante" : "precedente");
}

document.querySelector("#retro-precedente").addEventListener("click", () => tournerRetro(-1));
document.querySelector("#retro-suivante").addEventListener("click", () => tournerRetro(1));
document.querySelector("#fermer-retro").addEventListener("click", () => fermerCalque(calqueRetro));
document.querySelector("#retro-ouvrir").addEventListener("click", () => {
  const date = retro.dates[retro.i];
  fermerCalque(calqueRetro);
  ouvrirJournee(depuisIso(date), { accueil: false });
});
document.querySelector("#retro-image").addEventListener("click", () => {
  if (retro.page) exporterEnImage(retro.page);
});
calqueRetro.addEventListener("mousedown", (e) => {
  if (e.target === calqueRetro) fermerCalque(calqueRetro);
});
window.addEventListener("keydown", (e) => {
  if (calqueRetro.hidden || reponseAvertissement) return;
  if (e.key === "ArrowRight") tournerRetro(1);
  else if (e.key === "ArrowLeft") tournerRetro(-1);
  else if (e.key === "Escape") fermerCalque(calqueRetro);
});

// ---------- Une page (ou un passage) en image ----------
// Découpe une ligne en morceaux de style : ==surligné==, **gras**, *italique*.
function morceauxDeStyle(texte) {
  const res = [];
  let mark = false;
  let gras = false;
  let ital = false;
  for (const bout of texte.split(/(==|\*\*|\*)/)) {
    if (bout === "==") mark = !mark;
    else if (bout === "**") gras = !gras;
    else if (bout === "*") ital = !ital;
    else if (bout) res.push({ t: bout, mark, gras, ital });
  }
  return res;
}

function chargerImage(src) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

async function exporterEnImage({ date, md = "", meta: m = {}, citation = null }) {
  const PAPIER = "#f6efe4";
  const ENCRE = "#3a2f28";
  const DOUCE = "#8a7768";
  const TERRE = "#d9774a";
  const SURLIGNE = "rgba(240, 160, 105, 0.42)";
  const W = 1080;
  const P = 96;
  const largeurTexte = W - 2 * P;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const d = depuisIso(date);
  const police = (taille, { gras = false, ital = false } = {}) => `${ital ? "italic " : ""}${gras ? "bold " : ""}${taille}px Georgia, Constantia, serif`;

  // Mise en page des lignes (mot par mot, pour garder le surlignage)
  function composer(morceaux, taille, largeur, base = {}) {
    const lignes = [[]];
    let x = 0;
    for (const mc of morceaux) {
      const style = { gras: mc.gras || base.gras, ital: mc.ital || base.ital };
      for (const mot of mc.t.split(/(\s+)/)) {
        if (!mot) continue;
        ctx.font = police(taille, style);
        const l = ctx.measureText(mot).width;
        if (/^\s+$/.test(mot)) {
          if (x === 0) continue;
          lignes[lignes.length - 1].push({ t: " ", x, l: ctx.measureText(" ").width, style, mark: mc.mark });
          x += ctx.measureText(" ").width;
          continue;
        }
        if (x + l > largeur && x > 0) {
          lignes.push([]);
          x = 0;
        }
        lignes[lignes.length - 1].push({ t: mot, x, l, style, mark: mc.mark });
        x += l;
      }
    }
    return lignes.filter((l) => l.length);
  }

  // Les blocs à dessiner
  const blocs = [];
  if (citation) {
    blocs.push({ type: "citation", lignes: composer([{ t: citation.replace(/\s+/g, " ").trim() }], 46, W - 240, { ital: true }), taille: 46, hauteurLigne: 70 });
  } else {
    for (const ligne of (md || "").replace(/\r\n/g, "\n").split("\n")) {
      if (!ligne.trim() || /^!\[/.test(ligne)) continue;
      const ong = ligne.match(RE_ONGLET);
      const sep = ligne.match(RE_SEPARATEUR);
      const qst = ligne.match(RE_QUESTION);
      if (ong || sep) {
        const t = (ong ? ong[1] : sep[1]).trim() || "· · ·";
        blocs.push({ type: "separation", texte: t, taille: 24, hauteurLigne: 40, avant: 26, apres: 26 });
      } else if (qst) {
        blocs.push({ type: "texte", lignes: composer([{ t: qst[1].trim() }], 26, largeurTexte, { ital: true }), taille: 26, hauteurLigne: 40, couleur: DOUCE, avant: 18 });
      } else if (/^# /.test(ligne)) {
        blocs.push({ type: "texte", lignes: composer(morceauxDeStyle(ligne.slice(2)), 36, largeurTexte, { gras: true }), taille: 36, hauteurLigne: 52, avant: 24 });
      } else if (/^## /.test(ligne)) {
        blocs.push({ type: "texte", lignes: composer(morceauxDeStyle(ligne.slice(3)), 32, largeurTexte, { gras: true }), taille: 32, hauteurLigne: 48, avant: 18 });
      } else if (/^- /.test(ligne)) {
        blocs.push({ type: "texte", puce: true, lignes: composer(morceauxDeStyle(ligne.slice(2)), 30, largeurTexte - 40), taille: 30, hauteurLigne: 48 });
      } else {
        blocs.push({ type: "texte", lignes: composer(morceauxDeStyle(ligne), 30, largeurTexte), taille: 30, hauteurLigne: 48, apres: 14 });
      }
    }
  }

  // La photo du jour (pour une page entière)
  let photo = null;
  const chemin = !citation && (m.photos || [])[0];
  if (chemin) {
    const src = await sourcePhoto(date, chemin);
    if (src) photo = await chargerImage(src);
  }

  // Les hauteurs
  const h = HUMEURS.find((x) => x.id === m.humeur);
  let hauteur;
  let yTexte;
  const tailleTitre = 44;
  const lignesTitre = !citation && m.titre ? composer([{ t: m.titre }], tailleTitre, photo ? largeurTexte - 340 : largeurTexte, { ital: true }) : [];
  if (citation) {
    const b = blocs[0];
    const hTexte = b.lignes.length * b.hauteurLigne;
    hauteur = Math.max(W, hTexte + 420);
    yTexte = (hauteur - hTexte) / 2 + 20;
  } else {
    let yEntete = P + 40 + lignesTitre.length * 58 + (h ? 50 : 0);
    const basPhoto = photo ? P + 20 + 300 * (photo.height / photo.width) + 70 : 0;
    yTexte = Math.max(yEntete, basPhoto) + 40;
    let y = yTexte;
    for (const b of blocs) {
      y += b.avant || 0;
      y += b.type === "separation" ? b.hauteurLigne : b.lignes.length * b.hauteurLigne;
      y += b.apres || 0;
    }
    hauteur = Math.min(30000, y + 150);
  }
  canvas.width = W;
  canvas.height = Math.round(hauteur);

  // Le papier
  ctx.fillStyle = PAPIER;
  ctx.fillRect(0, 0, W, canvas.height);
  const halo = ctx.createRadialGradient(W / 2, canvas.height / 2, W * 0.2, W / 2, canvas.height / 2, Math.max(W, canvas.height) * 0.8);
  halo.addColorStop(0, "rgba(255,255,255,0.25)");
  halo.addColorStop(1, "rgba(180,140,100,0.12)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, canvas.height);
  ctx.textBaseline = "alphabetic";

  function dessinerLignes(b, x0, y0, centrer = false, largeur = largeurTexte) {
    let y = y0;
    for (const ligne of b.lignes) {
      const fin = ligne[ligne.length - 1];
      const decal = centrer ? (largeur - (fin.x + fin.l)) / 2 : 0;
      // Le trait de surligneur d'abord, sous les mots
      for (const mot of ligne) {
        if (!mot.mark) continue;
        ctx.fillStyle = SURLIGNE;
        ctx.fillRect(x0 + decal + mot.x - 2, y - b.taille * 0.72, mot.l + 4, b.taille * 0.9);
      }
      for (const mot of ligne) {
        ctx.font = police(b.taille, mot.style);
        ctx.fillStyle = b.couleur || ENCRE;
        ctx.fillText(mot.t, x0 + decal + mot.x, y);
      }
      y += b.hauteurLigne;
    }
    return y;
  }

  if (citation) {
    ctx.fillStyle = TERRE;
    ctx.font = police(140, { gras: true });
    ctx.globalAlpha = 0.35;
    ctx.fillText("«", W / 2 - 40, yTexte - 60);
    ctx.globalAlpha = 1;
    dessinerLignes(blocs[0], 120, yTexte + 46, true, W - 240);
    ctx.textAlign = "center";
    ctx.font = police(26, { ital: true });
    ctx.fillStyle = DOUCE;
    ctx.fillText(dateLongue(d), W / 2, canvas.height - 150);
    ctx.textAlign = "left";
  } else {
    // L'en-tête : la date, le titre, l'humeur
    ctx.font = police(28);
    ctx.fillStyle = DOUCE;
    ctx.fillText(dateLongue(d), P, P + 20);
    let y = P + 20 + 58;
    for (const l of lignesTitre) {
      dessinerLignes({ lignes: [l], taille: tailleTitre, hauteurLigne: 58, couleur: TERRE }, P, y);
      y += 58;
    }
    if (h) {
      ctx.fillStyle = h.couleur;
      ctx.beginPath();
      ctx.arc(P + 11, y - 10, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = police(26, { ital: true });
      ctx.fillStyle = DOUCE;
      ctx.fillText(h.nom, P + 32, y);
    }
    // La photo, en polaroïd penché
    if (photo) {
      const lp = 300;
      const hp = lp * (photo.height / photo.width);
      ctx.save();
      ctx.translate(W - P - lp / 2 - 10, P + 20 + hp / 2 + 20);
      ctx.rotate((-3 * Math.PI) / 180);
      ctx.shadowColor = "rgba(80,50,30,0.22)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = "#fbf6ee";
      ctx.fillRect(-lp / 2 - 16, -hp / 2 - 16, lp + 32, hp + 70);
      ctx.shadowColor = "transparent";
      ctx.drawImage(photo, -lp / 2, -hp / 2, lp, hp);
      ctx.restore();
    }
    // Le texte
    y = yTexte;
    for (const b of blocs) {
      y += b.avant || 0;
      if (b.type === "separation") {
        ctx.font = police(b.taille, { ital: true });
        ctx.fillStyle = DOUCE;
        ctx.textAlign = "center";
        ctx.fillText(b.texte, W / 2, y + 26);
        ctx.textAlign = "left";
        y += b.hauteurLigne;
      } else {
        if (b.puce) {
          ctx.fillStyle = TERRE;
          ctx.beginPath();
          ctx.arc(P + 10, y - 10, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        y = dessinerLignes(b, b.puce ? P + 40 : P, y + b.taille);
        y -= b.taille;
      }
      y += b.apres || 0;
    }
  }
  // La signature
  ctx.strokeStyle = "rgba(138,119,104,0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W - P - 120, canvas.height - 86);
  ctx.lineTo(W - P, canvas.height - 86);
  ctx.stroke();
  ctx.font = police(24, { ital: true });
  ctx.fillStyle = TERRE;
  ctx.textAlign = "right";
  ctx.fillText("Refuge", W - P, canvas.height - 52);
  ctx.textAlign = "left";

  // Enregistrer
  const nom = `Refuge - ${dateLongue(d)}${citation ? " - passage" : ""}.png`.replace(/[\\/:*?"<>|]/g, "");
  let cheminImage = null;
  try {
    cheminImage = await invoke("plugin:dialog|save", {
      options: { defaultPath: nom, title: "Où enregistrer l'image ?", filters: [{ name: "Image", extensions: ["png"] }] },
    });
  } catch {}
  if (!cheminImage) return;
  if (!/\.png$/i.test(cheminImage)) cheminImage += ".png";
  try {
    await invoke("enregistrer_image", { chemin: cheminImage, donnees: canvas.toDataURL("image/png").split(",")[1] });
    petitRetour("Image enregistrée", "refaire");
  } catch {
    petitRetour("L'image n'a pas pu être enregistrée", "annuler");
  }
}

// Depuis les réglages : la page du jour en image
document.querySelector("#page-en-image").addEventListener("click", () => {
  ouvrirReglages(false);
  exporterEnImage({ date: dateCourante, md: markdownDuJour(), meta });
});

// Depuis une sélection : ce passage en image
const outilImage = document.querySelector("#outil-image");
outilImage.addEventListener("mousedown", (e) => e.preventDefault());
outilImage.addEventListener("click", () => {
  const r = selectionDansEditeur();
  if (!r) return;
  outilSurligner.classList.remove("visible");
  outilImage.classList.remove("visible");
  exporterEnImage({ date: dateCourante, citation: r.toString() });
});
document.addEventListener("selectionchange", () => {
  const visible = outilSurligner.classList.contains("visible");
  outilImage.classList.toggle("visible", visible);
  if (!visible) return;
  outilImage.style.left = `${parseFloat(outilSurligner.style.left) + outilSurligner.offsetWidth + 6}px`;
  outilImage.style.top = outilSurligner.style.top;
});

// ---------- Refuge en arrière-plan ----------
// Quand la fenêtre n'est pas au premier plan, les petites animations en boucle (renard, bulles) se mettent en pause.
function majRepos() {
  document.body.classList.toggle("au-repos", document.visibilityState !== "visible" || !document.hasFocus());
}
window.addEventListener("blur", majRepos);
window.addEventListener("focus", majRepos);
document.addEventListener("visibilitychange", majRepos);

// ---------- Les musiques prennent la place libre ----------
// Trois lignes au minimum ; s'il y a plus de titres et de la place libre dans le panneau,
// la liste s'agrandit jusqu'à la remplir (puis défile, comme avant).
function placeLibre(conteneur) {
  const pousse = [...conteneur.children].find((e) => e.classList.contains("pousse-bas") && e.offsetHeight);
  if (pousse) return pousse.getBoundingClientRect().height;
  const dernier = conteneur.lastElementChild;
  if (!dernier) return 0;
  const bas = conteneur.getBoundingClientRect().bottom - parseFloat(getComputedStyle(conteneur).paddingBottom || 0);
  return Math.max(0, bas - dernier.getBoundingClientRect().bottom);
}
function ajusterMusiques() {
  const bloc = document.querySelector("#bloc-musiques");
  listeMusiques.style.maxHeight = "";
  if (!bloc || bloc.classList.contains("petit") || bloc.classList.contains("masque-reglage") || bloc.closest(".pile")) return;
  const conteneur = bloc.closest(".panneau-contenu");
  if (!conteneur || !conteneur.clientHeight) return;
  const base = listeMusiques.clientHeight;
  const besoin = listeMusiques.scrollHeight - base;
  if (besoin > 0) {
    const libre = placeLibre(conteneur);
    if (libre > 0) listeMusiques.style.maxHeight = `${Math.floor(base + Math.min(libre, besoin))}px`;
  }
  majDebordementMusiques();
}
let ajustementMusiques = 0;
function planifierAjustementMusiques() {
  if (ajustementMusiques) return;
  ajustementMusiques = requestAnimationFrame(() => { ajustementMusiques = 0; ajusterMusiques(); });
}
new MutationObserver(planifierAjustementMusiques).observe(listeMusiques, { childList: true, subtree: true });
const surveillanceMusiques = new ResizeObserver(planifierAjustementMusiques);
for (const c of Object.values(conteneurs)) {
  const suivre = () => { for (const e of c.children) if (e.id !== "bloc-musiques") surveillanceMusiques.observe(e); planifierAjustementMusiques(); };
  surveillanceMusiques.observe(c);
  new MutationObserver(suivre).observe(c, { childList: true });
  suivre();
}

// ---------- La ligne qu'on écrit reste à hauteur des yeux ----------
// Quand le texte arrive en bas, la page remonte pour que la ligne en cours ne descende jamais
// sous les deux tiers de la zone d'écriture (ni derrière le renard). Immédiat, sans animation : on tape.
function garderLigneHaute(hauteur = 0.62) {
  const sel = getSelection();
  if (!sel.rangeCount || !editeur.contains(sel.anchorNode)) return;
  const r = sel.getRangeAt(0).cloneRange();
  r.collapse(false);
  let rect = r.getClientRects()[0];
  if (!rect) {
    let n = sel.focusNode;
    // Curseur posé « entre » deux blocs de l'éditeur : on regarde le bloc juste avant lui.
    if (n === editeur) n = editeur.childNodes[Math.max(0, sel.focusOffset - 1)] || editeur.lastChild;
    const el = n && (n.nodeType === Node.ELEMENT_NODE ? n : n.parentElement);
    if (!el || el === editeur) return;
    rect = el.getBoundingClientRect();
  }
  if (!rect) return;
  const boite = editeur.getBoundingClientRect();
  const limite = boite.top + boite.height * (typeof hauteur === "number" ? hauteur : 0.62);
  if (rect.bottom > limite) editeur.scrollTop += rect.bottom - limite;
}
// À l'ouverture d'un jour : on part du haut, et on ne descend que ce qu'il faut pour voir la fin du texte
// à hauteur des yeux (sans glisser dans l'espace vide laissé sous la dernière ligne).
function montrerFinDuTexte() {
  editeur.scrollTop = 0;
  garderLigneHaute(0.88);
}
editeur.addEventListener("input", garderLigneHaute);
editeur.addEventListener("keyup", (e) => {
  if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "End" || (e.ctrlKey && e.key === "End")) garderLigneHaute();
});

// =====================================================================
//     Taille du texte, liens d'aide, et la visite guidée
// =====================================================================

// ---------- Taille du texte ----------
const boutonsTaille = document.querySelectorAll(".choix-taille button");
function appliquerTaille(t) {
  document.documentElement.style.setProperty("--echelle-texte", t);
  boutonsTaille.forEach((b) => b.setAttribute("aria-checked", String(parseFloat(b.dataset.taille) === t)));
}
try { appliquerTaille(parseFloat(localStorage.getItem("refuge.taille")) || 1); } catch { appliquerTaille(1); }
boutonsTaille.forEach((b) =>
  b.addEventListener("click", () => {
    const t = parseFloat(b.dataset.taille);
    appliquerTaille(t);
    try { localStorage.setItem("refuge.taille", String(t)); } catch {}
  }),
);

// ---------- Confidentialité et contact ----------
const ADRESSE_AUTEUR = "bryanmarechal.lyon@gmail.com";
const PAGE_CONFIDENTIALITE = "https://heka-refuge.github.io/confidentialite/";
async function ouvrirLien(url) {
  try {
    await window.__TAURI__.opener.openUrl(url);
    return true;
  } catch {
    return false;
  }
}
document.querySelector("#lien-confidentialite").addEventListener("click", () => ouvrirLien(PAGE_CONFIDENTIALITE));
document.querySelector("#lien-auteur").addEventListener("click", async () => {
  if (await ouvrirLien(`mailto:${ADRESSE_AUTEUR}`)) return;
  try {
    await navigator.clipboard.writeText(ADRESSE_AUTEUR);
    petitRetour(`Adresse copiée : ${ADRESSE_AUTEUR}`);
  } catch {
    petitRetour(ADRESSE_AUTEUR);
  }
});

// ---------- La visite guidée ----------
// Proposée une seule fois, au premier lancement ; on peut la refuser, la passer à tout moment (Échap),
// et la revoir depuis les réglages.
const visite = document.querySelector("#visite");
const visiteTrou = document.querySelector("#visite-trou");
const visiteCarte = document.querySelector("#visite-carte");
const visiteEtape = document.querySelector("#visite-etape");
const visiteTitre = document.querySelector("#visite-titre");
const visiteTexte = document.querySelector("#visite-texte");
const visiteSuivant = document.querySelector("#visite-suivant");
const visitePasser = document.querySelector("#visite-passer");

const ETAPES_VISITE = [
  { cible: "#texte", titre: "Ta page du jour", texte: "Écris ici, simplement. Chaque mot est gardé au fil de la frappe : il n'y a jamais besoin d'enregistrer." },
  { cible: "#bloc-calendrier", titre: "Tes jours passés", texte: "Le calendrier te ramène à n'importe quel jour. Les petites icônes juste au-dessus ouvrent la vue de l'année, le bilan et la recherche." },
  { cible: "#bloc-pages-speciales", titre: "Les pages spéciales", texte: "La page qui s'envole, pour lâcher prise. « Vider ma tête », où chaque pensée devient une bulle. Et des lettres à ton futur moi, scellées jusqu'au jour choisi." },
  { cible: "#bloc-meteo", titre: "Le temps qu'il fait", texte: "La météo et le ciel du jour se notent tout seuls dans ta page. La petite icône à côté permet de changer de ville." },
  { cible: "#bloc-musiques", titre: "Ce que tu écoutes", texte: "Lance une musique pendant que tu écris : son titre vient se noter ici, tout seul." },
  { cible: "#bloc-trois", titre: "Trois petites choses", texte: "Trois bons moments de la journée, même minuscules. On finit toujours par en trouver." },
  { cible: "#bloc-humeur", titre: "Comment te sens-tu ?", texte: "Une couleur pour ta journée. Elle colore ensuite ton calendrier et la vue de l'année." },
  { cible: "#renard", titre: "Le renard", texte: "Un clic sur lui ouvre les réglages : ambiance, sons doux, organisation des panneaux… et cette visite, si tu veux la revoir." },
  { titre: "Te voilà chez toi", texte: "Quelques raccourcis pour la route : Ctrl + H floute ta page d'un coup, F11 passe en plein écran, Ctrl + Z annule un geste. Ton refuge t'attend.", bouton: "Commencer à écrire" },
];

let etapesActives = [];
let indexVisite = -1;
let enProposition = false;

function cibleVisible(sel) {
  const el = sel && document.querySelector(sel);
  if (!el || el.closest("[hidden]") || el.classList.contains("masque-reglage")) return null;
  const r = el.getBoundingClientRect();
  return r.width > 4 && r.height > 4 ? el : null;
}

function placerVisite(el) {
  const marge = 8;
  visite.classList.toggle("sans-cible", !el);
  if (el) {
    const r = el.getBoundingClientRect();
    const haut = Math.max(r.top, 6), bas = Math.min(r.bottom, innerHeight - 6);
    Object.assign(visiteTrou.style, { left: `${r.left - marge}px`, top: `${haut - marge}px`, width: `${r.width + marge * 2}px`, height: `${bas - haut + marge * 2}px` });
  }
  // La carte se pose à côté de ce qu'on montre, sans jamais sortir de la fenêtre.
  const c = visiteCarte.getBoundingClientRect();
  let x = (innerWidth - c.width) / 2, y = (innerHeight - c.height) / 2;
  if (el) {
    const r = el.getBoundingClientRect();
    if (r.right + 20 + c.width < innerWidth) x = r.right + 20;
    else if (r.left - 20 - c.width > 0) x = r.left - 20 - c.width;
    else x = Math.min(Math.max(16, r.left), innerWidth - c.width - 16);
    if (x === r.right + 20 || x === r.left - 20 - c.width) y = r.top + Math.min(r.height, 120) / 2 - 40;
    else y = r.bottom + 20 + c.height < innerHeight ? r.bottom + 20 : Math.max(16, r.top - 20 - c.height);
  }
  visiteCarte.style.left = `${Math.round(Math.min(Math.max(16, x), innerWidth - c.width - 16))}px`;
  visiteCarte.style.top = `${Math.round(Math.min(Math.max(16, y), innerHeight - c.height - 16))}px`;
}

function montrerCarte(remplir) {
  visiteCarte.classList.remove("entre");
  remplir();
  void visiteCarte.offsetWidth;
  visiteCarte.classList.add("entre");
}

function afficherEtape() {
  const e = etapesActives[indexVisite];
  const el = cibleVisible(e.cible);
  montrerCarte(() => {
    visiteEtape.textContent = `${indexVisite + 1} / ${etapesActives.length}`;
    visiteTitre.textContent = e.titre;
    visiteTexte.textContent = e.texte;
    visiteSuivant.textContent = e.bouton || "Suivant";
    visitePasser.textContent = "Passer la visite";
    visitePasser.hidden = indexVisite === etapesActives.length - 1;
  });
  placerVisite(el);
  visiteSuivant.focus();
}

function lancerVisite() {
  enProposition = false;
  ouvrirReglages(false);
  // Les deux panneaux ouverts, pour pouvoir tout montrer.
  ouvertExpres = true;
  basculerPanneau(true);
  basculerPanneauGauche(true);
  visite.hidden = false;
  setTimeout(() => {
    etapesActives = ETAPES_VISITE.filter((e) => !e.cible || cibleVisible(e.cible));
    indexVisite = 0;
    afficherEtape();
  }, 380); // le temps que les panneaux finissent de s'ouvrir
}

function finirVisite() {
  visite.hidden = true;
  indexVisite = -1;
  enProposition = false;
  try { localStorage.setItem("refuge.visite", "vue"); } catch {}
  editeur.focus();
}

function proposerVisite() {
  enProposition = true;
  visite.hidden = false;
  montrerCarte(() => {
    visiteEtape.textContent = "Bienvenue";
    visiteTitre.textContent = "Bienvenue dans ton refuge";
    visiteTexte.textContent = "Veux-tu une petite visite pour découvrir l'essentiel ? Une minute à peine. Tu pourras aussi la revoir plus tard dans les réglages.";
    visiteSuivant.textContent = "Faire la visite";
    visitePasser.textContent = "Non merci, j'écris";
    visitePasser.hidden = false;
  });
  placerVisite(null);
  visiteSuivant.focus();
}

visiteSuivant.addEventListener("click", () => {
  if (enProposition) return lancerVisite();
  if (indexVisite < etapesActives.length - 1) {
    indexVisite++;
    afficherEtape();
  } else finirVisite();
});
visitePasser.addEventListener("click", finirVisite);
window.addEventListener("keydown", (e) => {
  if (visite.hidden) return;
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finirVisite(); }
  else if (e.key === "ArrowRight" && !enProposition) visiteSuivant.click();
  else if (e.key === "ArrowLeft" && !enProposition && indexVisite > 0) { indexVisite--; afficherEtape(); }
}, true);
window.addEventListener("resize", () => { if (!visite.hidden) placerVisite(indexVisite >= 0 && !enProposition ? cibleVisible(etapesActives[indexVisite].cible) : null); });
document.querySelector("#revoir-visite").addEventListener("click", lancerVisite);

// Au premier lancement seulement, une fois la phrase d'accueil passée.
function peutEtreProposerVisite() {
  let dejaVue = false;
  try { dejaVue = localStorage.getItem("refuge.visite") === "vue"; } catch {}
  if (dejaVue) return;
  const attendre = () => {
    if (!introFinie) return setTimeout(attendre, 400);
    setTimeout(() => { if (visite.hidden) proposerVisite(); }, 700);
  };
  attendre();
}

// ---------- Au lancement ----------
// Les deux panneaux sont ouverts par défaut, et restent ouverts pendant qu'on écrit.
ouvertExpres = true;
basculerPanneau(true);
basculerPanneauGauche(true);
chargerJours();
// La fenêtre reste cachée le temps que la page soit prête : pas de flash au démarrage.
ouvrirJournee(journeeDuMoment()).finally(() => {
  requestAnimationFrame(() => {
    fenetre.show().catch(() => {});
    fenetre.setFocus().catch(() => {});
    // La fenêtre est là : les transitions douces reprennent pour la suite.
    setTimeout(() => document.documentElement.classList.remove("sans-transition"), 120);
    peutEtreProposerVisite();
  });
});
invoke("daily_backup", { today: dateCourante }).catch(() => {});
