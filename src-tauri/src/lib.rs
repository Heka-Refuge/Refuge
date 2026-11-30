// Refuge — partie invisible de l'app : lecture, sauvegarde et copies de secours du journal.
use base64::{Engine as _, engine::general_purpose::STANDARD};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;

/// Vérifie qu'une date a bien la forme AAAA-MM-JJ (évite tout chemin bizarre).
fn valid_date(d: &str) -> bool {
    d.len() == 10
        && d.chars().enumerate().all(|(i, c)| {
            if i == 4 || i == 7 {
                c == '-'
            } else {
                c.is_ascii_digit()
            }
        })
}

/// Dossier propre à l'app : AppData\Roaming\com.refuge.journal
fn data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(|e| e.to_string())
}

fn journal_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(data_dir(app)?.join("journal"))
}

/// Une page par jour : journal\AAAA\AAAA-MM-JJ.md
fn entry_path(app: &tauri::AppHandle, date: &str) -> Result<PathBuf, String> {
    if !valid_date(date) {
        return Err("date invalide".into());
    }
    Ok(journal_dir(app)?
        .join(&date[0..4])
        .join(format!("{date}.md")))
}

#[tauri::command]
fn load_entry(app: tauri::AppHandle, date: String) -> Result<String, String> {
    let path = entry_path(&app, &date)?;
    match fs::read_to_string(&path) {
        Ok(text) => Ok(text),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(String::new()),
        Err(e) => Err(e.to_string()),
    }
}

/// Écriture sûre : on écrit d'abord un fichier temporaire, puis on le met à la place de l'ancien.
/// Si le PC s'éteint en plein milieu, l'ancienne version reste intacte.
#[tauri::command]
fn save_entry(app: tauri::AppHandle, date: String, content: String) -> Result<(), String> {
    let path = entry_path(&app, &date)?;
    if content.trim().is_empty() && !path.exists() {
        return Ok(());
    }
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let tmp = path.with_extension("md.tmp");
    fs::write(&tmp, content.as_bytes()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

/// Les petits à-côtés du jour (météo, musiques…) : journal\AAAA\AAAA-MM-JJ.json
fn meta_path(app: &tauri::AppHandle, date: &str) -> Result<PathBuf, String> {
    Ok(entry_path(app, date)?.with_extension("json"))
}

#[tauri::command]
fn load_meta(app: tauri::AppHandle, date: String) -> Result<String, String> {
    let path = meta_path(&app, &date)?;
    match fs::read_to_string(&path) {
        Ok(text) => Ok(text),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok("{}".into()),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn save_meta(app: tauri::AppHandle, date: String, content: String) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(&content).map_err(|e| e.to_string())?;
    let path = meta_path(&app, &date)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, content.as_bytes()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

// ---------- Calendrier : la liste des jours où quelque chose a été noté ----------
#[derive(serde::Serialize)]
struct JourInfo {
    date: String,
    humeur: Option<String>,
}

#[tauri::command]
fn list_days(app: tauri::AppHandle) -> Result<Vec<JourInfo>, String> {
    use std::collections::BTreeMap;
    let journal = journal_dir(&app)?;
    // date -> (texte non vide, humeur, a des photos)
    let mut jours: BTreeMap<String, (bool, Option<String>, bool)> = BTreeMap::new();
    if !journal.exists() {
        return Ok(Vec::new());
    }
    for annee in fs::read_dir(&journal).map_err(|e| e.to_string())? {
        let annee = annee.map_err(|e| e.to_string())?.path();
        if !annee.is_dir() {
            continue;
        }
        for fichier in fs::read_dir(&annee).map_err(|e| e.to_string())? {
            let chemin = fichier.map_err(|e| e.to_string())?.path();
            let Some(date) = chemin.file_stem().and_then(|s| s.to_str()) else {
                continue;
            };
            if !valid_date(date) {
                continue;
            }
            let ext = chemin.extension().and_then(|e| e.to_str()).unwrap_or("");
            let entree = jours.entry(date.to_string()).or_insert((false, None, false));
            if ext == "md" {
                entree.0 = !fs::read_to_string(&chemin).unwrap_or_default().trim().is_empty();
            } else if ext == "json" {
                if let Ok(v) = serde_json::from_str::<serde_json::Value>(
                    &fs::read_to_string(&chemin).unwrap_or_default(),
                ) {
                    entree.1 = v.get("humeur").and_then(|h| h.as_str()).map(String::from);
                    entree.2 = v
                        .get("photos")
                        .and_then(|p| p.as_array())
                        .map_or(false, |p| !p.is_empty());
                }
            }
        }
    }
    Ok(jours
        .into_iter()
        .filter(|(_, (texte, humeur, photos))| *texte || humeur.is_some() || *photos)
        .map(|(date, (_, humeur, _))| JourInfo { date, humeur })
        .collect())
}

// ---------- Recherche : toutes les pages écrites ----------
#[derive(serde::Serialize)]
struct Page {
    date: String,
    texte: String,
}

#[tauri::command]
async fn all_entries(app: tauri::AppHandle) -> Result<Vec<Page>, String> {
    let journal = journal_dir(&app)?;
    let mut pages = Vec::new();
    if !journal.exists() {
        return Ok(pages);
    }
    for annee in fs::read_dir(&journal).map_err(|e| e.to_string())? {
        let annee = annee.map_err(|e| e.to_string())?.path();
        if !annee.is_dir() {
            continue;
        }
        for fichier in fs::read_dir(&annee).map_err(|e| e.to_string())? {
            let chemin = fichier.map_err(|e| e.to_string())?.path();
            if chemin.extension().and_then(|e| e.to_str()) != Some("md") {
                continue;
            }
            let Some(date) = chemin.file_stem().and_then(|s| s.to_str()) else {
                continue;
            };
            if !valid_date(date) {
                continue;
            }
            let texte = fs::read_to_string(&chemin).unwrap_or_default();
            if !texte.trim().is_empty() {
                pages.push(Page {
                    date: date.to_string(),
                    texte,
                });
            }
        }
    }
    pages.sort_by(|a, b| b.date.cmp(&a.date));
    Ok(pages)
}

// ---------- Documents de Refuge (vider ma tête, lettres) : journal\_refuge ----------
fn refuge_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(journal_dir(app)?.join("_refuge"))
}

const DOCUMENTS: [&str; 3] = ["vider-ma-tete", "lettres", "phrases"];

#[tauri::command]
fn load_doc(app: tauri::AppHandle, nom: String) -> Result<String, String> {
    if !DOCUMENTS.contains(&nom.as_str()) {
        return Err("document inconnu".into());
    }
    match fs::read_to_string(refuge_dir(&app)?.join(format!("{nom}.json"))) {
        Ok(t) => Ok(t),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok("{}".into()),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn save_doc(app: tauri::AppHandle, nom: String, contenu: String) -> Result<(), String> {
    if !DOCUMENTS.contains(&nom.as_str()) {
        return Err("document inconnu".into());
    }
    serde_json::from_str::<serde_json::Value>(&contenu).map_err(|e| e.to_string())?;
    let dir = refuge_dir(&app)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join(format!("{nom}.json"));
    let tmp = dir.join(format!("{nom}.json.tmp"));
    fs::write(&tmp, contenu.as_bytes()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn save_letter(app: tauri::AppHandle, id: String, contenu: String) -> Result<(), String> {
    if !valid_name(&id) {
        return Err("lettre invalide".into());
    }
    let dir = refuge_dir(&app)?.join("lettres");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    fs::write(dir.join(format!("{id}.md")), contenu.as_bytes()).map_err(|e| e.to_string())
}

#[tauri::command]
fn read_letter(app: tauri::AppHandle, id: String) -> Result<String, String> {
    if !valid_name(&id) {
        return Err("lettre invalide".into());
    }
    fs::read_to_string(refuge_dir(&app)?.join("lettres").join(format!("{id}.md")))
        .map_err(|e| e.to_string())
}

// ---------- Plein écran « sans bord » : la fenêtre couvre exactement l'écran ----------
#[derive(Default)]
struct AvantPleinEcran(
    std::sync::Mutex<Option<(tauri::PhysicalPosition<i32>, tauri::PhysicalSize<u32>, bool)>>,
);

#[tauri::command]
fn basculer_plein_ecran(
    window: tauri::WebviewWindow,
    etat: tauri::State<'_, AvantPleinEcran>,
) -> Result<bool, String> {
    let mut avant = etat.0.lock().map_err(|e| e.to_string())?;
    if let Some((position, taille, agrandie)) = avant.take() {
        let _ = window.set_always_on_top(false);
        let _ = window.set_resizable(true);
        let _ = window.set_shadow(true);
        window.set_size(taille).map_err(|e| e.to_string())?;
        window.set_position(position).map_err(|e| e.to_string())?;
        if agrandie {
            let _ = window.maximize();
        }
        return Ok(false);
    }
    let ecran = match window.current_monitor().map_err(|e| e.to_string())? {
        Some(e) => e,
        None => window
            .primary_monitor()
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "écran introuvable".to_string())?,
    };
    *avant = Some((
        window.outer_position().map_err(|e| e.to_string())?,
        window.outer_size().map_err(|e| e.to_string())?,
        window.is_maximized().unwrap_or(false),
    ));
    let _ = window.unmaximize();
    // Sans bord redimensionnable et au premier plan, Windows la traite comme un vrai plein écran
    // et fait passer la barre des tâches en dessous.
    let _ = window.set_resizable(false);
    // Sans ombre, Windows ne dessine plus le fin liseré coloré autour de la fenêtre.
    let _ = window.set_shadow(false);
    window
        .set_position(*ecran.position())
        .map_err(|e| e.to_string())?;
    // Un pixel de moins en hauteur : la fenêtre ne recouvre pas l'écran à 100 %, donc Windows
    // ne bascule pas dans son mode « plein écran optimisé », qui fige le curseur avec WebView2.
    // Étant au premier plan, elle passe quand même par-dessus la barre des tâches.
    let taille = *ecran.size();
    window
        .set_size(tauri::PhysicalSize::new(taille.width, taille.height.saturating_sub(1)))
        .map_err(|e| e.to_string())?;
    let _ = window.set_always_on_top(true);
    let _ = window.set_focus();
    Ok(true)
}

// ---------- Lancer une musique dans Spotify (recherche du titre) ----------
#[tauri::command]
fn ouvrir_spotify(recherche: String) -> Result<(), String> {
    let mut encode = String::new();
    for octet in recherche.trim().bytes().take(300) {
        if octet.is_ascii_alphanumeric() {
            encode.push(octet as char);
        } else {
            encode.push_str(&format!("%{octet:02X}"));
        }
    }
    std::process::Command::new("explorer")
        .arg(format!("spotify:search:{encode}"))
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

// ---------- Photos du jour : journal\AAAA\photos\AAAA-MM-JJ-1.jpg ----------
fn photos_dir(app: &tauri::AppHandle, date: &str) -> Result<PathBuf, String> {
    entry_path(app, date)?
        .parent()
        .map(|p| p.join("photos"))
        .ok_or_else(|| "dossier introuvable".to_string())
}

fn valid_name(n: &str) -> bool {
    !n.is_empty()
        && n.len() < 100
        && !n.starts_with('.')
        && n.chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.')
}

#[tauri::command]
fn save_photo(app: tauri::AppHandle, date: String, data: String) -> Result<String, String> {
    let bytes = STANDARD.decode(data.as_bytes()).map_err(|e| e.to_string())?;
    let dir = photos_dir(&app, &date)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let mut n = 1;
    loop {
        let name = format!("{date}-{n}.jpg");
        let path = dir.join(&name);
        if !path.exists() {
            fs::write(&path, &bytes).map_err(|e| e.to_string())?;
            return Ok(format!("photos/{name}"));
        }
        n += 1;
    }
}

/// Enregistre une image PNG (une page ou un passage mis en forme) là où l'on a choisi.
#[tauri::command]
fn enregistrer_image(chemin: String, donnees: String) -> Result<(), String> {
    let p = PathBuf::from(&chemin);
    let png = p
        .extension()
        .and_then(|e| e.to_str())
        .map_or(false, |e| e.eq_ignore_ascii_case("png"));
    if !png {
        return Err("seules les images PNG sont enregistrées".into());
    }
    let bytes = STANDARD.decode(donnees.as_bytes()).map_err(|e| e.to_string())?;
    fs::write(&p, &bytes).map_err(|e| e.to_string())
}

#[tauri::command]
fn read_photo(app: tauri::AppHandle, date: String, chemin: String) -> Result<String, String> {
    let name = chemin
        .strip_prefix("photos/")
        .ok_or_else(|| "chemin invalide".to_string())?;
    if !valid_name(name) {
        return Err("chemin invalide".into());
    }
    let bytes = fs::read(photos_dir(&app, &date)?.join(name)).map_err(|e| e.to_string())?;
    Ok(STANDARD.encode(bytes))
}

#[derive(serde::Serialize)]
struct Morceau {
    titre: String,
    artiste: String,
}

/// Demande à Windows ce qui est en train de jouer (Spotify, YouTube dans le navigateur…).
#[cfg(windows)]
fn lecture_en_cours() -> Option<Morceau> {
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSessionManager as Gestionnaire,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as Statut,
    };
    // Le gestionnaire des lecteurs de Windows est demandé une seule fois, puis gardé
    // (le redemander toutes les 15 s coûtait un aller-retour inutile avec Windows).
    thread_local! {
        static GESTIONNAIRE: std::cell::RefCell<Option<Gestionnaire>> = const { std::cell::RefCell::new(None) };
    }
    let gestionnaire = GESTIONNAIRE.with(|g| {
        let mut g = g.borrow_mut();
        if g.is_none() {
            *g = Gestionnaire::RequestAsync().ok()?.get().ok();
        }
        g.clone()
    })?;
    let session = gestionnaire.GetCurrentSession().ok()?;
    let statut = session.GetPlaybackInfo().ok()?.PlaybackStatus().ok()?;
    if statut != Statut::Playing {
        return None;
    }
    let infos = session.TryGetMediaPropertiesAsync().ok()?.get().ok()?;
    let titre = infos.Title().ok()?.to_string();
    let artiste = infos.Artist().ok()?.to_string();
    if titre.trim().is_empty() {
        return None;
    }
    Some(Morceau { titre, artiste })
}

#[cfg(not(windows))]
fn lecture_en_cours() -> Option<Morceau> {
    None
}

#[tauri::command]
async fn now_playing() -> Option<Morceau> {
    lecture_en_cours()
}

/// Copie le journal : textes copiés, photos liées (à la copie précédente si possible,
/// sinon à l'original) pour ne pas les dupliquer chaque jour.
fn copy_dir_ref(src: &Path, dst: &Path, reference: Option<&Path>) -> std::io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let from = entry.path();
        let to = dst.join(entry.file_name());
        let ref_sub = reference.map(|r| r.join(entry.file_name()));
        let ext = from
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        if entry.file_type()?.is_dir() {
            copy_dir_ref(&from, &to, ref_sub.as_deref())?;
        } else if ext == "md" || ext == "json" {
            fs::copy(&from, &to)?;
        } else if ext == "jpg" {
            let lie = ref_sub
                .as_ref()
                .map_or(false, |r| r.is_file() && fs::hard_link(r, &to).is_ok());
            if !lie && fs::hard_link(&from, &to).is_err() {
                fs::copy(&from, &to)?;
            }
        }
    }
    Ok(())
}

/// Les copies datées (AAAA-MM-JJ) d'un dossier, de la plus ancienne à la plus récente.
fn dates_dans(dir: &Path) -> Vec<String> {
    let mut v: Vec<String> = fs::read_dir(dir)
        .map(|it| {
            it.filter_map(|e| e.ok())
                .filter(|e| e.path().is_dir())
                .filter_map(|e| e.file_name().to_str().map(String::from))
                .filter(|n| valid_date(n))
                .collect()
        })
        .unwrap_or_default();
    v.sort();
    v
}

fn garder_dernieres(dir: &Path, n: usize) {
    let mut v = dates_dans(dir);
    while v.len() > n {
        let oldest = v.remove(0);
        let _ = fs::remove_dir_all(dir.join(oldest));
    }
}

fn copie_du_jour(journal: &Path, dossier: &Path, today: &str, reference: Option<&Path>) -> Result<(), String> {
    fs::create_dir_all(dossier).map_err(|e| e.to_string())?;
    let in_progress = dossier.join(format!("{today}.en-cours"));
    let _ = fs::remove_dir_all(&in_progress);
    copy_dir_ref(journal, &in_progress, reference).map_err(|e| e.to_string())?;
    fs::rename(&in_progress, dossier.join(today)).map_err(|e| e.to_string())
}

// ---------- Deuxième copie, ailleurs (un disque externe par exemple) ----------
fn reglages_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(data_dir(app)?.join("reglages.json"))
}

fn lire_reglages(app: &tauri::AppHandle) -> serde_json::Value {
    reglages_path(app)
        .ok()
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|t| serde_json::from_str::<serde_json::Value>(&t).ok())
        .filter(|v| v.is_object())
        .unwrap_or_else(|| serde_json::json!({}))
}

fn second_emplacement(app: &tauri::AppHandle) -> Option<PathBuf> {
    lire_reglages(app)
        .get("second_emplacement")
        .and_then(|v| v.as_str())
        .map(PathBuf::from)
}

fn dossier_seconde(chemin: &Path) -> PathBuf {
    chemin.join("Refuge - copies de secours")
}

#[tauri::command]
fn definir_second_emplacement(app: tauri::AppHandle, chemin: Option<String>) -> Result<(), String> {
    let mut v = lire_reglages(&app);
    let obj = v.as_object_mut().ok_or("réglages illisibles")?;
    match chemin {
        Some(c) => {
            if !Path::new(&c).is_dir() {
                return Err("dossier introuvable".into());
            }
            obj.insert("second_emplacement".into(), serde_json::Value::String(c));
        }
        None => {
            obj.remove("second_emplacement");
        }
    }
    let dir = data_dir(&app)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = reglages_path(&app)?;
    let tmp = dir.join("reglages.json.tmp");
    fs::write(&tmp, v.to_string().as_bytes()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())
}

#[derive(serde::Serialize)]
struct EtatSeconde {
    chemin: Option<String>,
    present: bool,
    derniere: Option<String>,
}

#[tauri::command]
fn etat_second_emplacement(app: tauri::AppHandle) -> EtatSeconde {
    match second_emplacement(&app) {
        None => EtatSeconde { chemin: None, present: false, derniere: None },
        Some(c) => {
            let present = c.is_dir();
            let derniere = if present { dates_dans(&dossier_seconde(&c)).pop() } else { None };
            EtatSeconde { chemin: Some(c.to_string_lossy().into_owned()), present, derniere }
        }
    }
}

/// Une copie de secours par jour dans sauvegardes\AAAA-MM-JJ (on garde les 30 dernières),
/// et, si un deuxième emplacement est choisi et branché, une autre là-bas (on garde les 10 dernières).
#[tauri::command]
fn daily_backup(app: tauri::AppHandle, today: String) -> Result<(), String> {
    if !valid_date(&today) {
        return Err("date invalide".into());
    }
    let journal = journal_dir(&app)?;
    if !journal.exists() {
        return Ok(());
    }
    let backups = data_dir(&app)?.join("sauvegardes");
    if !backups.join(&today).exists() {
        copie_du_jour(&journal, &backups, &today, None)?;
        garder_dernieres(&backups, 30);
    }
    if let Some(c) = second_emplacement(&app) {
        if c.is_dir() {
            let d = dossier_seconde(&c);
            if !d.join(&today).exists() {
                let precedente = dates_dans(&d).pop().map(|n| d.join(n));
                copie_du_jour(&journal, &d, &today, precedente.as_deref())?;
                garder_dernieres(&d, 10);
            }
        }
    }
    Ok(())
}

/// Ouvre le dossier du journal dans l'Explorateur Windows.
#[tauri::command]
fn open_journal_folder(app: tauri::AppHandle) -> Result<(), String> {
    let dir = data_dir(&app)?;
    fs::create_dir_all(dir.join("journal")).map_err(|e| e.to_string())?;
    std::process::Command::new("explorer")
        .arg(&dir)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(AvantPleinEcran::default())
        // Filet de sécurité : si la page tardait à s'afficher, on montre la fenêtre quand même.
        .setup(|app| {
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(3));
                if let Some(fenetre) = handle.get_webview_window("main") {
                    let _ = fenetre.show();
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_entry,
            save_entry,
            load_meta,
            save_meta,
            now_playing,
            save_photo,
            read_photo,
            list_days,
            all_entries,
            load_doc,
            save_doc,
            save_letter,
            read_letter,
            basculer_plein_ecran,
            ouvrir_spotify,
            daily_backup,
            definir_second_emplacement,
            etat_second_emplacement,
            enregistrer_image,
            open_journal_folder
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
