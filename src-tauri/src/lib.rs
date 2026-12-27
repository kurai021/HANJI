use std::collections::HashMap;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use tauri::path::BaseDirectory;
use tauri::{Emitter, Manager, Url};

use tauri_plugin_fs::FsExt;

#[derive(Default)]
struct InitialFiles(Mutex<Vec<String>>);

#[derive(Clone, Default)]
struct SpellcheckState(Arc<Mutex<HashMap<String, Arc<spellbook::Dictionary>>>>);

#[tauri::command]
async fn spellcheck_words(
    app: tauri::AppHandle,
    state: tauri::State<'_, SpellcheckState>,
    words: Vec<String>,
    language: String,
) -> Result<Vec<bool>, String> {
    if language != "en" && language != "es" {
        return Err(format!("Unsupported spellcheck language: {language}"));
    }

    let dictionary_name = match language.as_str() {
        "en" => "en_GB-large",
        "es" => "es",
        _ => unreachable!("language was validated above"),
    };
    let aff_path = app
        .path()
        .resolve(
            format!("spellcheck/{dictionary_name}.aff"),
            BaseDirectory::Resource,
        )
        .map_err(|error| error.to_string())?;
    let dic_path = app
        .path()
        .resolve(
            format!("spellcheck/{dictionary_name}.dic"),
            BaseDirectory::Resource,
        )
        .map_err(|error| error.to_string())?;
    let dictionaries = state.0.clone();

    tauri::async_runtime::spawn_blocking(move || {
        let dictionary = {
            let mut cache = dictionaries
                .lock()
                .map_err(|_| "Spellcheck dictionary cache is poisoned".to_string())?;

            if let Some(dictionary) = cache.get(&language) {
                Arc::clone(dictionary)
            } else {
                let aff = std::fs::read_to_string(&aff_path)
                    .map_err(|error| format!("Could not read {}: {error}", aff_path.display()))?;
                let dic = std::fs::read_to_string(&dic_path)
                    .map_err(|error| format!("Could not read {}: {error}", dic_path.display()))?;
                let dictionary =
                    Arc::new(spellbook::Dictionary::new(&aff, &dic).map_err(|error| {
                        format!("Could not parse {language} dictionary: {error:?}")
                    })?);
                cache.insert(language.clone(), Arc::clone(&dictionary));
                dictionary
            }
        };

        Ok(words.iter().map(|word| dictionary.check(word)).collect())
    })
    .await
    .map_err(|error| error.to_string())?
}

fn markdown_paths(args: impl IntoIterator<Item = String>, cwd: &Path) -> Vec<String> {
    args.into_iter()
        .filter_map(|arg| {
            if arg.starts_with('-') {
                return None;
            }
            let candidate = PathBuf::from(arg);
            let path = if candidate.is_absolute() {
                candidate
            } else {
                cwd.join(candidate)
            };
            let extension = path.extension()?.to_str()?.to_ascii_lowercase();
            if extension != "md" && extension != "markdown" {
                return None;
            }
            path.is_file().then(|| {
                std::fs::canonicalize(&path)
                    .unwrap_or(path)
                    .to_string_lossy()
                    .into_owned()
            })
        })
        .collect()
}

#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn take_initial_files(files: tauri::State<'_, InitialFiles>) -> Vec<String> {
    std::mem::take(&mut *files.0.lock().expect("initial file queue poisoned"))
}

fn authorized_document_file(
    path: &Path,
    is_allowed: impl Fn(&Path) -> bool,
) -> Result<PathBuf, String> {
    if !path.is_absolute() {
        return Err("Document path must be absolute".into());
    }
    let document = std::fs::canonicalize(path).map_err(|error| error.to_string())?;
    if !document.is_file() {
        return Err("The selected path is not a file".into());
    }
    if !is_allowed(&document) {
        return Err("Refusing to open a file that was not authorized by HANJI".into());
    }
    Ok(document)
}

fn authorized_document_directory(
    path: &Path,
    is_allowed: impl Fn(&Path) -> bool,
) -> Result<PathBuf, String> {
    let document = authorized_document_file(path, is_allowed)?;
    document
        .parent()
        .map(Path::to_path_buf)
        .ok_or_else(|| "Document path has no parent directory".to_string())
}

fn normalize_writable_document_path(path: &Path) -> Result<PathBuf, String> {
    if !path.is_absolute() {
        return Err("Document path must be absolute".into());
    }
    match std::fs::symlink_metadata(path) {
        Ok(_) => {
            let resolved = std::fs::canonicalize(path).map_err(|error| error.to_string())?;
            if !resolved.is_file() {
                return Err("The selected path is not a file".into());
            }
            Ok(resolved)
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            let parent = path
                .parent()
                .ok_or_else(|| "Document path has no parent directory".to_string())?;
            let file_name = path
                .file_name()
                .ok_or_else(|| "Document path has no file name".to_string())?;
            let parent = std::fs::canonicalize(parent).map_err(|error| error.to_string())?;
            Ok(parent.join(file_name))
        }
        Err(error) => Err(error.to_string()),
    }
}

fn normalize_trashable_path(
    path: &Path,
    is_allowed: impl Fn(&Path) -> bool,
) -> Result<PathBuf, String> {
    if !path.is_absolute() {
        return Err("Trash path must be absolute".into());
    }
    let parent = path
        .parent()
        .ok_or_else(|| "Trash path has no parent directory".to_string())?;
    let file_name = path
        .file_name()
        .ok_or_else(|| "Trash path has no file name".to_string())?;
    let normalized = std::fs::canonicalize(parent)
        .map_err(|error| error.to_string())?
        .join(file_name);
    if !is_allowed(&normalized) {
        return Err("Refusing to trash a path outside the granted folders".into());
    }
    Ok(normalized)
}

fn is_allowed_navigation(url: &Url, dev_url: Option<&Url>, is_dev: bool) -> bool {
    if is_dev
        && let Some(dev_url) = dev_url
        && url.origin() == dev_url.origin()
    {
        return true;
    }

    matches!(
        (url.scheme(), url.host_str()),
        ("tauri", Some("localhost"))
            | ("http", Some("tauri.localhost"))
            | ("https", Some("tauri.localhost"))
    )
}

#[tauri::command]
fn allow_opened_document(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let scope = app.fs_scope();
    let directory =
        authorized_document_directory(Path::new(&path), |candidate| scope.is_allowed(candidate))?;
    scope
        .allow_directory(directory, false)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn save_store_atomic(
    app: tauri::AppHandle,
    file_name: String,
    contents: String,
) -> Result<(), String> {
    // Keep the native command narrow: renderer code may only replace the
    // application's settings store, not arbitrary files in the app data dir.
    if file_name != "settings.json" {
        return Err("Unsupported settings store path".into());
    }
    let path = app
        .path()
        .resolve(&file_name, BaseDirectory::AppData)
        .map_err(|error| error.to_string())?;
    atomic_write_file(&path, contents.as_bytes())
}

fn atomic_temp_path(path: &Path) -> PathBuf {
    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("settings.json");
    path.with_file_name(format!(".{file_name}.{}.tmp", std::process::id()))
}

fn atomic_write_file(path: &Path, contents: &[u8]) -> Result<(), String> {
    let parent = path
        .parent()
        .ok_or_else(|| "Settings store has no parent directory".to_string())?;
    std::fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    let temporary = atomic_temp_path(path);

    let result = (|| -> Result<(), String> {
        let mut file = std::fs::File::create(&temporary).map_err(|error| error.to_string())?;
        file.write_all(contents)
            .map_err(|error| error.to_string())?;
        file.sync_all().map_err(|error| error.to_string())?;
        std::fs::rename(&temporary, path).map_err(|error| error.to_string())?;
        Ok(())
    })();

    if result.is_err() {
        let _ = std::fs::remove_file(&temporary);
    }
    result
}

#[tauri::command]
fn move_to_trash(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let scope = app.fs_scope();
    let path = normalize_trashable_path(Path::new(&path), |candidate| scope.is_allowed(candidate))?;

    trash::delete(&path).map_err(|error| error.to_string())
}

#[tauri::command]
fn allow_document_directory(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let scope = app.fs_scope();
    let path = normalize_writable_document_path(Path::new(&path))?;
    if !scope.is_allowed(&path) {
        return Err("Refusing to extend access for an ungranted document".into());
    }
    let directory = path
        .parent()
        .ok_or_else(|| "Document path has no parent directory".to_string())?;
    scope
        .allow_directory(directory, false)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn allow_document_asset(
    app: tauri::AppHandle,
    path: String,
    document_path: String,
) -> Result<(), String> {
    let scope = app.fs_scope();
    let document = authorized_document_file(Path::new(&document_path), |candidate| {
        scope.is_allowed(candidate)
    })?;
    let asset = canonical_asset_within_document(&document, Path::new(&path))?;
    scope.allow_file(asset).map_err(|error| error.to_string())
}

fn canonical_asset_within_document(
    document_path: &Path,
    asset_path: &Path,
) -> Result<PathBuf, String> {
    let document = std::fs::canonicalize(document_path).map_err(|error| error.to_string())?;
    let document_directory = document
        .parent()
        .ok_or_else(|| "Document path has no parent directory".to_string())?;
    let asset = std::fs::canonicalize(asset_path).map_err(|error| error.to_string())?;

    if !asset.starts_with(document_directory) {
        return Err("Refusing to read an asset outside the document folder".into());
    }

    Ok(asset)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temporary_directory(label: &str) -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock")
            .as_nanos();
        let directory =
            std::env::temp_dir().join(format!("mdwriter-{label}-{}-{nonce}", std::process::id()));
        fs::create_dir_all(&directory).expect("temporary directory");
        directory
    }

    #[test]
    fn bundled_spanish_dictionary_loads_and_checks_words() {
        let aff = include_str!("../resources/spellcheck/es.aff");
        let dic = include_str!("../resources/spellcheck/es.dic");
        let dictionary =
            spellbook::Dictionary::new(aff, dic).expect("bundled RLA-ES dictionary should parse");

        assert!(dictionary.check("casa"));
        assert!(dictionary.check("Panamá"));
        assert!(!dictionary.check("casaaa"));
    }

    #[test]
    fn cli_paths_accept_markdown_extensions_and_resolve_relative_paths() {
        let directory = temporary_directory("cli");
        let nested = directory.join("nested");
        let markdown = directory.join("notes with spaces.md");
        let alternate = directory.join("draft.markdown");
        let ignored = directory.join("plain.txt");
        fs::create_dir_all(&nested).expect("nested");
        fs::write(&markdown, "# Note").expect("markdown file");
        fs::write(&alternate, "# Draft").expect("alternate markdown file");
        fs::write(&ignored, "plain text").expect("text file");

        let paths = markdown_paths(
            [
                "notes with spaces.md".to_string(),
                "draft.markdown".to_string(),
                "nested/../notes with spaces.md".to_string(),
                "plain.txt".to_string(),
                "--version".to_string(),
            ],
            &directory,
        );

        let canonical_markdown = fs::canonicalize(&markdown).expect("canonical markdown");
        let canonical_alternate = fs::canonicalize(&alternate).expect("canonical alternate");
        assert_eq!(
            paths,
            vec![
                canonical_markdown.to_string_lossy().into_owned(),
                canonical_alternate.to_string_lossy().into_owned(),
                canonical_markdown.to_string_lossy().into_owned()
            ]
        );

        fs::remove_dir_all(directory).expect("cleanup");
    }

    #[test]
    fn accepts_assets_inside_the_document_directory() {
        let directory = temporary_directory("inside");
        let document = directory.join("note.md");
        let asset = directory.join("assets/image.png");
        fs::create_dir_all(asset.parent().expect("asset parent")).expect("assets");
        fs::write(&document, "# Note").expect("document");
        fs::write(&asset, [1, 2, 3]).expect("asset");

        let allowed = canonical_asset_within_document(&document, &asset).expect("asset path");
        assert_eq!(allowed, fs::canonicalize(asset).expect("canonical asset"));

        fs::remove_dir_all(directory).expect("cleanup");
    }

    #[test]
    fn rejects_assets_outside_the_document_directory() {
        let directory = temporary_directory("outside");
        let document_directory = directory.join("notes");
        let document = document_directory.join("note.md");
        let asset = directory.join("private/image.png");
        fs::create_dir_all(&document_directory).expect("notes");
        fs::create_dir_all(asset.parent().expect("asset parent")).expect("private");
        fs::write(&document, "# Note").expect("document");
        fs::write(&asset, [1, 2, 3]).expect("asset");

        assert!(
            canonical_asset_within_document(&document, &asset).is_err(),
            "an asset outside the document folder must not be authorized"
        );

        fs::remove_dir_all(directory).expect("cleanup");
    }

    fn within_root<'a>(root: &'a Path) -> impl Fn(&Path) -> bool + 'a {
        let root = fs::canonicalize(root).expect("canonical root");
        move |candidate| {
            fs::canonicalize(candidate)
                .map(|resolved| resolved.starts_with(&root))
                .unwrap_or_else(|_| candidate.starts_with(&root))
        }
    }

    #[test]
    fn authorizes_only_already_granted_document_files() {
        let directory = temporary_directory("authorize");
        let root = directory.join("notes");
        let nested = root.join("nested");
        let outside = directory.join("outside");
        fs::create_dir_all(&nested).expect("nested");
        fs::create_dir_all(&outside).expect("outside");
        let document = root.join("note.md");
        let outside_file = outside.join("secret.md");
        fs::write(&document, "# Note").expect("document");
        fs::write(&outside_file, "# Secret").expect("outside document");
        let allowed = within_root(&root);

        let traversed = root.join("nested/../note.md");
        let directory_result =
            authorized_document_directory(&traversed, &allowed).expect("authorized document");
        assert_eq!(directory_result, fs::canonicalize(&root).expect("root"));

        assert!(
            authorized_document_directory(&outside_file, &allowed).is_err(),
            "an ungranted file must not be authorized"
        );
        assert!(
            authorized_document_directory(&root, &allowed).is_err(),
            "a directory must not be treated as a document"
        );
        assert!(
            authorized_document_directory(Path::new("notes/note.md"), &allowed).is_err(),
            "a relative document path must not be authorized"
        );

        #[cfg(unix)]
        {
            let link = root.join("linked.md");
            std::os::unix::fs::symlink(&outside_file, &link).expect("symlink");
            assert!(
                authorized_document_directory(&link, &allowed).is_err(),
                "a symlink escaping the granted folder must not be authorized"
            );
        }

        fs::remove_dir_all(directory).expect("cleanup");
    }

    #[test]
    fn normalizes_save_targets_before_scope_checks() {
        let directory = temporary_directory("save");
        let root = directory.join("notes");
        let nested = root.join("nested");
        let outside = directory.join("outside");
        fs::create_dir_all(&nested).expect("nested");
        fs::create_dir_all(&outside).expect("outside");
        let existing = root.join("note.md");
        let outside_file = outside.join("secret.md");
        fs::write(&existing, "# Note").expect("document");
        fs::write(&outside_file, "# Secret").expect("outside document");
        let allowed = within_root(&root);

        let traversed_existing = root.join("nested/../note.md");
        let normalized_existing =
            normalize_writable_document_path(&traversed_existing).expect("existing path");
        assert_eq!(
            normalized_existing,
            fs::canonicalize(&existing).expect("canonical document")
        );
        assert!(allowed(&normalized_existing));

        let traversed_new = root.join("nested/../draft.md");
        let normalized_new =
            normalize_writable_document_path(&traversed_new).expect("new document path");
        assert_eq!(
            normalized_new,
            fs::canonicalize(&root)
                .expect("canonical root")
                .join("draft.md")
        );
        assert!(allowed(&normalized_new));

        let traversal_outside = root.join("nested/../../outside/secret.md");
        let normalized_outside =
            normalize_writable_document_path(&traversal_outside).expect("outside path resolves");
        assert!(!allowed(&normalized_outside));
        assert!(normalize_writable_document_path(Path::new("notes/note.md")).is_err());
        assert!(normalize_writable_document_path(&root).is_err());
        assert!(normalize_writable_document_path(Path::new("/")).is_err());

        #[cfg(unix)]
        {
            let link = root.join("linked.md");
            std::os::unix::fs::symlink(&outside_file, &link).expect("symlink");
            let normalized_link = normalize_writable_document_path(&link).expect("resolved link");
            assert!(!allowed(&normalized_link));
        }

        fs::remove_dir_all(directory).expect("cleanup");
    }

    #[test]
    fn normalizes_and_validates_paths_before_trashing() {
        let directory = temporary_directory("trash");
        let root = directory.join("notes");
        let nested = root.join("nested");
        let outside = directory.join("outside");
        fs::create_dir_all(&nested).expect("nested");
        fs::create_dir_all(&outside).expect("outside");
        let document = root.join("note.md");
        let outside_file = outside.join("secret.md");
        fs::write(&document, "# Note").expect("document");
        fs::write(&outside_file, "# Secret").expect("outside document");
        let allowed = within_root(&root);

        let traversed = root.join("nested/../note.md");
        assert_eq!(
            normalize_trashable_path(&traversed, &allowed).expect("authorized path"),
            fs::canonicalize(&document).expect("canonical document")
        );
        assert!(normalize_trashable_path(&outside_file, &allowed).is_err());
        assert!(normalize_trashable_path(Path::new("notes/note.md"), &allowed).is_err());
        assert!(normalize_trashable_path(Path::new("/"), &allowed).is_err());
        assert!(
            normalize_trashable_path(&root.join("../outside/secret.md"), &allowed).is_err(),
            "traversal outside the granted folder must be rejected"
        );

        #[cfg(unix)]
        {
            let link = root.join("linked.md");
            std::os::unix::fs::symlink(&outside_file, &link).expect("symlink");
            assert!(
                normalize_trashable_path(&link, &allowed).is_err(),
                "a symlink escaping the granted folder must not be trashed"
            );
        }

        fs::remove_dir_all(directory).expect("cleanup");
    }

    #[test]
    fn restricts_webview_navigation_to_app_content() {
        let dev_url = Url::parse("http://localhost:1420/").expect("dev url");
        let production = [
            "tauri://localhost/index.html",
            "tauri://localhost/index.html#section",
            "http://tauri.localhost/index.html",
            "https://tauri.localhost/index.html",
        ];
        for raw in production {
            let url = Url::parse(raw).expect("production url");
            assert!(
                is_allowed_navigation(&url, Some(&dev_url), false),
                "{raw} should be allowed"
            );
        }

        let blocked = [
            "https://example.com/",
            "http://localhost:1420/",
            "file:///etc/passwd",
            "javascript:alert(1)",
            "custom://localhost/page",
            "http://tauri.localhost.evil.example/",
        ];
        for raw in blocked {
            let url = Url::parse(raw).expect("blocked url");
            assert!(
                !is_allowed_navigation(&url, Some(&dev_url), false),
                "{raw} should be blocked"
            );
        }

        let dev_page = Url::parse("http://localhost:1420/index.html").expect("dev page");
        assert!(is_allowed_navigation(&dev_page, Some(&dev_url), true));
        let other_dev_port = Url::parse("http://localhost:1421/").expect("other port");
        assert!(!is_allowed_navigation(
            &other_dev_port,
            Some(&dev_url),
            true
        ));
    }

    #[test]
    fn atomic_store_write_replaces_the_complete_file() {
        let directory = temporary_directory("atomic-store");
        let path = directory.join("settings.json");
        fs::write(&path, "old").expect("initial store");

        atomic_write_file(&path, br#"{"recovery":{"documents":[]}}"#).expect("atomic write");

        assert_eq!(
            fs::read_to_string(&path).expect("updated store"),
            r#"{"recovery":{"documents":[]}}"#
        );
        assert!(!atomic_temp_path(&path).exists());
        fs::remove_dir_all(directory).expect("cleanup");
    }

    #[test]
    fn atomic_store_write_failure_preserves_the_previous_file() {
        let directory = temporary_directory("atomic-failure");
        let path = directory.join("settings.json");
        fs::write(&path, "previous complete snapshot").expect("initial store");
        fs::create_dir(atomic_temp_path(&path)).expect("block temp file");

        assert!(atomic_write_file(&path, b"partial replacement").is_err());
        assert_eq!(
            fs::read_to_string(&path).expect("previous store"),
            "previous complete snapshot"
        );

        fs::remove_dir_all(directory).expect("cleanup");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
            let args = markdown_paths(std::env::args().skip(1), &cwd);
            let scope = app.fs_scope();
            for path in &args {
                let _ = scope.allow_file(path);
            }
            app.manage(InitialFiles(Mutex::new(args)));
            app.manage(SpellcheckState::default());
            Ok(())
        })
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            let paths = markdown_paths(argv.into_iter().skip(1), Path::new(&cwd));
            if !paths.is_empty() {
                let scope = app.fs_scope();
                for path in &paths {
                    let _ = scope.allow_file(path);
                }
                let _ = app.emit("mdwriter://open-files", paths);
            }
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_focus();
            }
        }))
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                let paths = paths
                    .iter()
                    .filter_map(|path| path.to_str())
                    .map(str::to_owned)
                    .collect::<Vec<_>>();
                if !paths.is_empty() {
                    let _ = window.emit("mdwriter://open-files", paths);
                }
            }
        })
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_persisted_scope::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(
            tauri::plugin::Builder::<tauri::Wry>::new("navigation-guard")
                .on_navigation(|webview, url| {
                    let config = webview.app_handle().config();
                    is_allowed_navigation(url, config.build.dev_url.as_ref(), tauri::is_dev())
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            move_to_trash,
            allow_document_directory,
            allow_document_asset,
            allow_opened_document,
            take_initial_files,
            save_store_atomic,
            spellcheck_words,
            exit_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running HANJI");
}
