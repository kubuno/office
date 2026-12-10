//! Tests over the views themselves (`document_window.kbview`, `backstage_info.kbcontrol`) and their
//! resources - what `ribbon.rs`'s tests checked when the ribbon was declared in Rust: every icon is
//! embedded, no command is an unnamed icon, the tabs follow the web's order, the clipboard group
//! comes first; plus the view compiles and every `{Res}` it names exists in both languages.

use kubuno_desktop::views::ast::{AstNode, Document, Element};
use kubuno_desktop::views::syntax::parse;

const WINDOW: &str = include_str!("document_window.kbview");
const BACKSTAGE: &str = include_str!("../pages/backstage_info.kbcontrol");
const RES_EN: &str = include_str!("../resources/resources.kbres");
const RES_FR: &str = include_str!("../resources/resources.fr.kbres");
const ICONS: &str = include_str!("../resources/icons.kbres");

fn elements(text: &str) -> Vec<Element> {
    let parsed = parse(text);
    let root = Document::cast(parsed.syntax()).and_then(|d| d.root_element()).expect("a root element");
    root.syntax().descendants().filter_map(Element::cast).collect()
}

fn attr(e: &Element, name: &str) -> Option<String> {
    e.attribute(name).and_then(|a| a.value())
}

/// The `<Command>`s of the window, by `x:Name`.
fn commands() -> Vec<Element> {
    elements(WINDOW).into_iter().filter(|e| e.name().as_deref() == Some("Command")).collect()
}

/// Every icon name embedded in the painting surface's asset files, as the painters look them up (the
/// framework's catalogue: the app builds against a tag of the core repository, so the files themselves are
/// not beside this crate).
fn embedded_icon_names() -> Vec<String> {
    let names: Vec<String> = kubuno_drive_desktop_app_controls::themed_icon::catalog().into_iter().map(|e| e.name.to_string()).collect();
    assert!(names.len() > 100, "the icon catalogue has only {} names", names.len());
    names
}

/// The resource keys a `.kbres` file defines.
fn resource_keys(text: &str) -> Vec<String> {
    elements(text).iter().filter_map(|e| attr(e, "Name")).collect()
}

#[test]
fn the_window_view_compiles() {
    // The view's own controls register when the library is linked (this test binary).
    let _ = (crate::PageCanvas::default(), crate::HorizontalRuler::default());
    let mut rt = kubuno_desktop::views::runtime::Runtime::new();
    let ok = rt.reload_from_text(WINDOW);
    assert!(ok, "{:#?}", rt.diagnostics());
}

/// The icon of the module's set a `{Res name, Source=icons}` value names.
fn office_icon(value: &str) -> Option<String> {
    let inner = value.trim().strip_prefix("{Res ")?.strip_suffix('}')?;
    let (name, source) = inner.split_once(',')?;
    (source.trim() == "Source=icons").then(|| name.trim().to_string())
}

#[test]
fn every_declared_icon_exists_in_the_asset_files() {
    // A name that is not embedded draws NOTHING, with no error anywhere: an icon is a glyph of the
    // framework's set, or an image of the module's icon set (`icons.kbres`, generated).
    let glyphs = embedded_icon_names();
    let images = resource_keys(ICONS);
    let mut from_the_set = 0;
    for text in [WINDOW, BACKSTAGE] {
        for e in elements(text) {
            for a in ["SmallIcon", "LargeIcon", "Icon"] {
                let Some(icon) = attr(&e, a) else { continue };
                let element = e.name().unwrap_or_default();
                // The window's own icon is the application's (`resources.kbres`).
                if icon == "{Res app_icon}" {
                    continue;
                }
                match office_icon(&icon) {
                    Some(name) => {
                        assert!(images.contains(&name), "`{element}` declares the icon `{name}`, which `icons.kbres` does not hold: run `npm run icons` in web/");
                        from_the_set += 1;
                    }
                    None => assert!(glyphs.contains(&icon), "`{element}` declares the icon `{icon}`, which is not embedded"),
                }
            }
        }
    }
    assert!(from_the_set > 100, "only {from_the_set} icons come from the module's icon set");
}

#[test]
fn the_icon_set_holds_a_drawing_per_theme_and_a_large_one_for_large_buttons() {
    let images = resource_keys(ICONS);
    let has = |name: &str| images.iter().any(|n| n == name);
    // Every linked file is embedded (the `resources!` macro fails the build otherwise); here, the shape of the set.
    for name in ["paste", "paste.theme-dark", "paste.size-32", "paste.size-32.theme-dark", "bold", "bold.theme-dark"] {
        assert!(has(name), "`{name}` is missing from icons.kbres");
    }
    // A large ribbon button shows a 32 px drawing of its own (the web's rule, DESIGN.md).
    let cmds = commands();
    for e in elements(WINDOW) {
        if attr(&e, "Size").as_deref() != Some("Large") {
            continue;
        }
        let command = attr(&e, "Command").and_then(|c| cmds.iter().find(|k| attr(k, "x:Name").as_deref() == Some(c.as_str())).cloned());
        let icon = attr(&e, "LargeIcon").or_else(|| attr(&e, "SmallIcon")).or_else(|| command.as_ref().and_then(|c| attr(c, "LargeIcon").or_else(|| attr(c, "SmallIcon"))));
        if let Some(name) = icon.as_deref().and_then(office_icon) {
            assert!(has(&format!("{name}.size-32")), "the large button showing `{name}` has no 32 px drawing");
        }
    }
    // The accessors exist and name the resource the views paint.
    assert_eq!(crate::Icons::paste().uri(), "kbres:icons/paste");
}

#[test]
fn no_command_would_draw_a_blank_box_or_be_an_unnamed_icon() {
    let cmds = commands();
    for e in elements(WINDOW) {
        let name = e.name().unwrap_or_default();
        if !["RibbonButton", "RibbonToggleButton", "RibbonSplitButton", "RibbonMenuButton", "RibbonMenuItem"].contains(&name.as_str()) {
            continue;
        }
        // Its label (own, else its command's): the text shown, or the tooltip of an icon-only one.
        let command = attr(&e, "Command").and_then(|c| cmds.iter().find(|k| attr(k, "x:Name").as_deref() == Some(c.as_str())).cloned());
        let label = attr(&e, "Label").or_else(|| command.as_ref().and_then(|c| attr(c, "Label")));
        assert!(label.as_deref().is_some_and(|l| !l.is_empty()), "a `{name}` has no label ({:?})", attr(&e, "Command"));
        let icon = attr(&e, "SmallIcon").or_else(|| command.as_ref().and_then(|c| attr(c, "SmallIcon")));
        if name != "RibbonMenuItem" {
            assert!(icon.is_some(), "a `{name}` ({label:?}) has no icon");
        }
    }
}

#[test]
fn tabs_follow_the_web_order() {
    let tabs: Vec<String> = elements(WINDOW)
        .iter()
        .filter(|e| matches!(e.name().as_deref(), Some("RibbonTab") | Some("RibbonBackstage")))
        .filter_map(|e| attr(e, "x:Name"))
        .collect();
    assert_eq!(tabs, ["backstage", "tab_home", "tab_insert", "tab_layout", "tab_references", "tab_view", "tab_review"]);
}

#[test]
fn clipboard_is_the_first_group_of_home() {
    let all = elements(WINDOW);
    let home = all.iter().find(|e| attr(e, "x:Name").as_deref() == Some("tab_home")).expect("an Accueil tab");
    let first = home.syntax().children().filter_map(Element::cast).find(|e| e.name().as_deref() == Some("RibbonGroup")).expect("a group");
    assert_eq!(attr(&first, "x:Name").as_deref(), Some("grp_clip"));
}

#[test]
fn the_ruler_command_switches_the_rulers() {
    let ruler = commands().into_iter().find(|c| attr(c, "x:Name").as_deref() == Some("cmd_ruler")).expect("cmd_ruler");
    assert_eq!(attr(&ruler, "IsCheckable").as_deref(), Some("true"));
    assert_eq!(attr(&ruler, "Checked").as_deref(), Some("{Binding ShowRuler, Mode=TwoWay}"));
    for name in ["ruler_column", "horizontal_ruler"] {
        let e = elements(WINDOW).into_iter().find(|e| attr(e, "x:Name").as_deref() == Some(name)).expect(name);
        assert_eq!(attr(&e, "Visible").as_deref(), Some("{Binding ShowRuler}"), "{name}");
    }
}

#[test]
fn every_resource_the_views_name_exists_in_both_languages() {
    let (en, fr) = (resource_keys(RES_EN), resource_keys(RES_FR));
    for text in [WINDOW, BACKSTAGE] {
        for part in text.split("{Res ").skip(1) {
            let key = part.split('}').next().unwrap_or_default().trim();
            // The icons of the module's set have no culture: `every_declared_icon_exists_in_the_asset_files`.
            if key.ends_with("Source=icons") {
                continue;
            }
            assert!(en.iter().any(|k| k == key), "`{key}` is missing from resources.kbres");
            assert!(key == "app_icon" || fr.iter().any(|k| k == key), "`{key}` is missing from resources.fr.kbres");
        }
    }
    let mut seen = std::collections::HashSet::new();
    for k in &en {
        assert!(seen.insert(k), "`{k}` is defined twice");
    }
}

/// What a ribbon button shows as its label: its own `Label`, else its command's.
fn ribbon_label(e: &Element, cmds: &[Element]) -> Option<String> {
    attr(e, "Label").or_else(|| {
        let command = attr(e, "Command")?;
        cmds.iter().find(|k| attr(k, "x:Name").as_deref() == Some(command.as_str())).and_then(|k| attr(k, "Label"))
    })
}

#[test]
fn every_ribbon_button_is_labelled_and_icon_only_buttons_keep_to_their_groups() {
    const BUTTONS: [&str; 4] = ["RibbonButton", "RibbonToggleButton", "RibbonSplitButton", "RibbonMenuButton"];
    let cmds = commands();
    let mut groups = 0;
    for group in elements(WINDOW).into_iter().filter(|e| e.name().as_deref() == Some("RibbonGroup")) {
        groups += 1;
        let name = attr(&group, "x:Name").unwrap_or_default();
        assert!(attr(&group, "Header").is_some_and(|h| !h.trim().is_empty()), "the group `{name}` has no header: folded, it would be a button without a name");
        let buttons: Vec<Element> = group.syntax().descendants().filter_map(Element::cast).filter(|e| e.name().is_some_and(|n| BUTTONS.contains(&n.as_str()))).collect();
        let icon_only = |e: &Element| attr(e, "ShowLabel").as_deref() == Some("false");
        for b in &buttons {
            let what = attr(b, "x:Name").or_else(|| attr(b, "Command")).unwrap_or_default();
            // The label is what the button shows, or - icon only - what its tooltip says.
            assert!(ribbon_label(b, &cmds).is_some_and(|l| !l.trim().is_empty()), "`{what}` of `{name}` has no label: nothing names it, on the button or in its tooltip");
            if icon_only(b) {
                assert_ne!(attr(b, "Size").as_deref(), Some("Large"), "`{what}` of `{name}` is a large button without its label");
            }
        }
        // An icon alone reads in a grid of icons (the font and paragraph groups); stacked with
        // labelled buttons it looks like a button that lost its label.
        let bare = buttons.iter().filter(|b| icon_only(b)).count();
        assert!(bare == 0 || bare == buttons.len(), "the group `{name}` mixes {bare} icon-only buttons with labelled ones");
    }
    assert!(groups > 20, "only {groups} ribbon groups were checked");
}

#[test]
fn every_ribbon_group_has_its_own_icon_and_every_tab_its_scaling_steps() {
    let images = resource_keys(ICONS);
    let all = elements(WINDOW);
    let mut seen = std::collections::HashSet::new();
    for tab in all.iter().filter(|e| e.name().as_deref() == Some("RibbonTab")) {
        let tab_name = attr(tab, "x:Name").unwrap_or_default();
        let inside: Vec<Element> = tab.syntax().descendants().filter_map(Element::cast).collect();
        let groups: Vec<String> = inside.iter().filter(|e| e.name().as_deref() == Some("RibbonGroup")).filter_map(|g| attr(g, "x:Name")).collect();
        // Folded, a group is a button: it shows an icon that stands for the group (not its first
        // command's), drawn for 32 px.
        for g in inside.iter().filter(|e| e.name().as_deref() == Some("RibbonGroup")) {
            let name = attr(g, "x:Name").unwrap_or_default();
            let icon = attr(g, "Icon").as_deref().and_then(office_icon).unwrap_or_else(|| panic!("the group `{name}` has no icon of the module's set"));
            assert!(images.contains(&format!("{icon}.size-32")), "the icon `{icon}` of the group `{name}` has no 32 px drawing");
            assert!(seen.insert((tab_name.clone(), icon.clone())), "two groups of `{tab_name}` fold into the same icon `{icon}`");
        }
        // Before a group folds, the tab gives room back step by step: every step names a group of
        // the tab, and never makes one larger again.
        let steps: Vec<(String, String)> = inside.iter().filter(|e| e.name().as_deref() == Some("Scale")).map(|s| (attr(s, "Group").unwrap_or_default(), attr(s, "Size").unwrap_or_default())).collect();
        assert!(!steps.is_empty(), "the tab `{tab_name}` has no scaling policy: its groups would fold at once");
        let rank = |size: &str| ["Large", "Medium", "Small", "Collapsed"].iter().position(|s| *s == size).unwrap_or_else(|| panic!("`{size}` is not a size"));
        let mut reached = std::collections::HashMap::new();
        for (group, size) in &steps {
            assert!(groups.contains(group), "the scaling policy of `{tab_name}` names `{group}`, which is not one of its groups");
            let before = reached.insert(group.clone(), rank(size)).unwrap_or(0);
            assert!(rank(size) > before, "the scaling policy of `{tab_name}` does not shrink `{group}` at the step `{size}`");
        }
    }
    assert!(seen.len() > 20, "only {} groups were checked", seen.len());
}
