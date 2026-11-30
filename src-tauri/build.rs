fn main() {
    let attributes = tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "steam_path",
            "read_text_file",
            "write_text_file",
            "write_binary_file",
            "file_exists",
            "remove_file",
            "list_rmg_json",
            "user_data_dir",
            "app_index_dir",
        ]),
    );
    tauri_build::try_build(attributes).expect("failed to run tauri-build");
}
