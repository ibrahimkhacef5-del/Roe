(function () {
    // FullTheme: local color theme for Discord. Only you see it.
    // Same style as EnhancedDecor: ES6 with var, no async/classes/const/let, starts with "("
    "use strict";
    var metro = vendetta.metro;
    var common = metro.common;
    var React = common.React;
    var RN = common.ReactNative;
    var h = React.createElement;
    var after = vendetta.patcher.after;
    var instead = vendetta.patcher.instead;
    var storage = vendetta.plugin.storage;
    var log = vendetta.logger || console;
    var G = typeof globalThis !== "undefined" ? globalThis : global;

    var NAME = "FullTheme";

    // Default palette
    var DEFAULTS = {
        bg: "#1e1f22",
        surface: "#2b2d31",
        surfaceAlt: "#313338",
        text: "#e6e6e6",
        textMuted: "#b5bac1",
        accent: "#5865f2",
        danger: "#ed4245",
        success: "#3ba55d",
        border: "#444444"
    };

    // Settings keys shown in the UI, in order
    var KEYS = [
        ["bg", "Background"],
        ["surface", "Surface / cards"],
        ["surfaceAlt", "Surface alt"],
        ["text", "Text"],
        ["textMuted", "Text muted"],
        ["accent", "Accent (buttons)"],
        ["danger", "Danger / delete"],
        ["success", "Success"],
        ["border", "Border"]
    ];

    // Semantic color names -> our setting keys.
    // Names verified against Discord Android's semanticColors; fall back to defaults if missing.
    var SEMANTIC_MAP = {
        BACKGROUND_PRIMARY: "bg",
        BACKGROUND_BASE_LOWER: "bg",
        BACKGROUND_SECONDARY: "surface",
        BACKGROUND_SECONDARY_ALT: "surfaceAlt",
        BACKGROUND_TERTIARY: "surfaceAlt",
        BACKGROUND_MOD_SUBTLE: "surfaceAlt",
        BACKGROUND_MOD_NORMAL: "surface",
        BACKGROUND_MOD_STRONG: "surfaceAlt",
        BACKGROUND_MODIFIER_ACCENT: "surfaceAlt",
        TEXT_NORMAL: "text",
        TEXT_DEFAULT: "text",
        TEXT_MUTED: "textMuted",
        TEXT_SUBTLE: "textMuted",
        BRAND_500: "accent",
        BRAND_560: "accent",
        STATUS_DANGER: "danger",
        STATUS_SUCCESS: "success",
        BORDER_SUBTLE: "border",
        BORDER_STRONG: "border"
    };

    // RawColor names -> our setting keys (fallback if semanticColors lookup fails)
    var RAW_MAP = {
        BACKGROUND_PRIMARY: "bg",
        BACKGROUND_SECONDARY: "surface",
        BACKGROUND_SECONDARY_ALT: "surfaceAlt",
        BACKGROUND_TERTIARY: "surfaceAlt",
        TEXT_NORMAL: "text",
        TEXT_MUTED: "textMuted",
        BRAND_500: "accent",
        STATUS_DANGER: "danger",
        STATUS_SUCCESS: "success"
    };

    // ---------- storage ----------
    function parse(key, fallback) {
        try {
            var v = JSON.parse(storage[key] || "null");
            return v == null ? fallback : v;
        } catch (e) {
            return fallback;
        }
    }

    function hexToInt(hex) {
        if (typeof hex !== "string") return null;
        var h2 = hex.replace("#", "");
        if (h2.length === 3) h2 = h2[0] + h2[0] + h2[1] + h2[1] + h2[2] + h2[2];
        if (h2.length !== 6) return null;
        var n = parseInt(h2, 16);
        return isNaN(n) ? null : n;
    }

    function isHex(s) {
        return typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
    }

    var settings = parse("fulltheme_settings", null);
    if (!settings || typeof settings !== "object") settings = {};
    var st = {};
    KEYS.forEach(function (k) {
        var key = k[0];
        st[key] = isHex(settings[key]) ? settings[key] : DEFAULTS[key];
    });

    function saveSettings() {
        storage.fulltheme_settings = JSON.stringify(st);
    }

    // ---------- apply ----------
    var unpatches = [];
    var listeners = [];

    function changed() {
        listeners.slice().forEach(function (fn) { fn(); });
    }

    function applyTheme() {
        var Theme = metro.findByProps("semanticColors", "rawColors");
        if (Theme && typeof Theme.resolveSemanticColor === "function") {
            unpatches.push(after("resolveSemanticColor", Theme, function (args, result) {
                var name = args[1];
                var key = SEMANTIC_MAP[name];
                if (!key) return result;
                var v = hexToInt(st[key]);
                return v == null ? result : v;
            }));
        }
        // RawColor fallback: patch the RawColor object's getter if present
        var Raw = metro.findByProps("RawColor");
        if (Raw && Raw.RawColor && typeof Raw.RawColor === "object") {
            Object.keys(RAW_MAP).forEach(function (rawName) {
                var key = RAW_MAP[rawName];
                var orig = Raw.RawColor[rawName];
                if (orig === undefined) return;
                var v = hexToInt(st[key]);
                if (v != null) {
                    try {
                        Raw.RawColor[rawName] = v;
                        unpatches.push(function () { Raw.RawColor[rawName] = orig; });
                    } catch (e) { }
                }
            });
        }
    }

    function removeTheme() {
        unpatches.splice(0).forEach(function (u) {
            try { u(); } catch (e) { }
        });
    }

    function redraw() {
        var stores = ["UserStore", "UserProfileStore", "ThemeStore"];
        stores.forEach(function (n) {
            try {
                var s = metro.findByStoreName(n);
                if (s && typeof s.emitChange === "function") s.emitChange();
            } catch (e) { }
        });
    }

    function setColor(key, value) {
        if (!isHex(value)) return false;
        st[key] = value;
        saveSettings();
        removeTheme();
        applyTheme();
        redraw();
        changed();
        return true;
    }

    function resetAll() {
        KEYS.forEach(function (k) { st[k[0]] = DEFAULTS[k[0]]; });
        saveSettings();
        removeTheme();
        applyTheme();
        redraw();
        changed();
    }

    // ---------- UI ----------
    var SC = vendetta.ui.semanticColors || {};
    function color() {
        for (var i = 0; i < arguments.length - 1; i++) if (SC[arguments[i]]) return SC[arguments[i]];
        return arguments[arguments.length - 1];
    }
    var BRAND = "#5865f2";
    var TEXT = color("TEXT_DEFAULT", "TEXT_NORMAL", "#dbdee1");
    var MUTED = color("TEXT_MUTED", "TEXT_SUBTLE", "#949ba4");
    var CARD = color("BACKGROUND_SECONDARY", "BACKGROUND_BASE_LOWER", "#2b2d31");
    var TILE = color("BACKGROUND_MOD_SUBTLE", "BACKGROUND_MOD_NORMAL", "BACKGROUND_SECONDARY_ALT", "#313338");
    var BORDER = color("BORDER_SUBTLE", "BACKGROUND_MOD_STRONG", "BACKGROUND_MODIFIER_ACCENT", "#4e5058");

    var styles = common.stylesheet.createThemedStyleSheet({
        page: { flex: 1, padding: 12, gap: 10 },
        text: { color: TEXT, fontSize: 14 },
        bold: { color: TEXT, fontSize: 16, fontWeight: "700" },
        label: { color: TEXT, fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
        muted: { color: MUTED, fontSize: 12 },
        card: { borderRadius: 16, overflow: "hidden", backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, padding: 12, gap: 8 },
        row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, padding: 12, borderRadius: 12, backgroundColor: TILE },
        input: { color: TEXT, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: TILE, borderWidth: 1, borderColor: BORDER, flex: 1 },
        swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: BORDER },
        swatchOn: { borderColor: TEXT, borderWidth: 3 },
        pill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99, borderWidth: 1.5, borderColor: BORDER, backgroundColor: TILE },
        on: { borderColor: BRAND, backgroundColor: "rgba(88, 101, 242, 0.25)" },
        buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
        preview: { height: 120, borderRadius: 12, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: BORDER },
        previewText: { fontSize: 16, fontWeight: "700" },
        previewMuted: { fontSize: 12 },
        previewBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, marginTop: 6 }
    });

    var SWATCHES = ["#1e1f22", "#2b2d31", "#313338", "#444444", "#e6e6e6", "#b5bac1", "#5865f2", "#ed4245", "#3ba55d", "#eb459e", "#f0b232", "#00a8fc", "#ffffff", "#111214"];

    function Pill(p) {
        return h(RN.Pressable, { onPress: p.onPress, style: [styles.pill, p.on && styles.on] },
            h(RN.Text, { style: styles.text }, p.label));
    }

    function ColorRow(p) {
        var key = p.k;
        var label = p.label;
        var vs = React.useState(st[key]);
        var v = vs[0];
        function commit(val) {
            if (isHex(val)) {
                setColor(key, val);
                vs[1](val);
            } else {
                vs[1](st[key]);
            }
        }
        return h(RN.View, { style: { gap: 6 } },
            h(RN.Text, { style: styles.label }, label),
            h(RN.View, { style: { flexDirection: "row", gap: 8, alignItems: "center" } },
                h(RN.View, { style: [styles.swatch, { backgroundColor: st[key] }] }),
                h(RN.TextInput, {
                    value: v,
                    onChangeText: vs[1],
                    onEndEditing: function () { commit(v); },
                    onSubmitEditing: function () { commit(v); },
                    placeholder: "#5865f2",
                    placeholderTextColor: "#949ba4",
                    autoCapitalize: "none",
                    autoCorrect: false,
                    maxLength: 7,
                    style: styles.input
                })),
            h(RN.View, { style: { flexDirection: "row", flexWrap: "wrap", gap: 6 } },
                SWATCHES.map(function (c) {
                    return h(RN.Pressable, {
                        key: c,
                        onPress: function () { setColor(key, c); vs[1](c); },
                        style: [styles.swatch, { width: 26, height: 26, borderRadius: 13, backgroundColor: c }, st[key] === c && styles.swatchOn]
                    });
                })));
    }

    function Preview() {
        return h(RN.View, { style: [styles.preview, { backgroundColor: st.bg }] },
            h(RN.View, { style: { padding: 12, gap: 6, alignItems: "center" } },
                h(RN.Text, { style: [styles.previewText, { color: st.text }] }, "Preview"),
                h(RN.Text, { style: [styles.previewMuted, { color: st.textMuted }] }, "Muted text on background"),
                h(RN.View, { style: { flexDirection: "row", gap: 8 } },
                    h(RN.View, { style: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: st.accent } },
                        h(RN.Text, { style: { color: "#ffffff", fontWeight: "700" } }, "Accent")),
                    h(RN.View, { style: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: st.surface } },
                        h(RN.Text, { style: { color: st.text } }, "Surface"))),
                h(RN.View, { style: { flexDirection: "row", gap: 8, marginTop: 4 } },
                    h(RN.View, { style: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 6, backgroundColor: st.danger } },
                        h(RN.Text, { style: { color: "#ffffff", fontSize: 12 } }, "Danger")),
                    h(RN.View, { style: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 6, backgroundColor: st.success } },
                        h(RN.Text, { style: { color: "#ffffff", fontSize: 12 } }, "Success")))));
    }

    function Page() {
        var tick = React.useState(0);
        React.useEffect(function () {
            var fn = function () { tick[1](function (x) { return x + 1; }); };
            listeners.push(fn);
            return function () { listeners.splice(listeners.indexOf(fn), 1); };
        }, []);
        return h(RN.ScrollView, { style: { flex: 1 }, contentContainerStyle: { gap: 12, paddingBottom: 80 }, keyboardShouldPersistTaps: "handled" },
            h(Preview, null),
            h(RN.View, { style: styles.card },
                KEYS.map(function (k) {
                    return h(ColorRow, { key: k[0], k: k[0], label: k[1] });
                })),
            h(RN.View, { style: styles.buttons },
                h(Pill, { label: "Reset to defaults", onPress: resetAll })),
            h(RN.Text, { style: styles.muted }, "Colors apply locally. Other people still see Discord's normal theme."));
    }

    function Settings() {
        var navigation = null;
        try {
            navigation = common.NavigationNative.useNavigation();
        } catch (e) { }
        return h(RN.View, { style: { padding: 12, gap: 10 } },
            h(RN.Pressable, {
                style: [styles.pill, styles.on, { alignItems: "center", paddingVertical: 12 }],
                onPress: function () { openPage(navigation); }
            }, h(RN.Text, { style: styles.bold }, "Open " + NAME)),
            h(RN.Text, { style: styles.muted }, "Also opens from the ✨ button in the chat bar, and from Settings → " + NAME + "."));
    }

    // ---------- open page ----------
    function openPage(navigation) {
        var render = function () { return h(Page, null); };
        if (navigation && typeof navigation.push === "function") {
            try {
                navigation.push("FULLTHEME_CUSTOM_PAGE", { title: NAME, render: render });
                return;
            } catch (e) { }
        }
        var modals = metro.findByProps("pushLazy");
        var nav = metro.findByProps("Navigator", "getHeaderCloseButton");
        if (!modals || typeof modals.push !== "function" || !nav) return;
        var close = function () { modals.pop(); };
        modals.push(function () {
            return h(nav.Navigator, {
                initialRouteName: "FULLTHEME_PAGE",
                screens: { FULLTHEME_PAGE: { title: NAME, headerLeft: nav.getHeaderCloseButton(close), render: render } }
            });
        });
    }

    // ---------- chat bar button + settings row ----------
    function findFile(path) {
        try {
            var b = G.bunny;
            return b && b.metro && typeof b.metro.findByFilePath === "function" ? b.metro.findByFilePath(path) : undefined;
        } catch (e) {
            return undefined;
        }
    }

    function afterRender(mod, key, cb) {
        var c = mod && mod[key];
        var wrap = function (a, res) { return cb(res); };
        if (typeof c === "function") return after(key, mod, wrap);
        if (c && typeof c.type === "function") return after("type", c, wrap);
        if (c && c.type && typeof c.type.render === "function") return after("render", c.type, wrap);
        if (c && typeof c.render === "function") return after("render", c, wrap);
        return null;
    }

    function icon(names) {
        for (var i = 0; i < names.length; i++) {
            var m = findFile("design/components/Icon/native/redesign/generated/" + names[i] + ".tsx");
            if (m && m[names[i]]) return m[names[i]];
            var p = metro.findByProps(names[i]);
            if (p && p[names[i]]) return p[names[i]];
        }
        return null;
    }

    function assetId(names) {
        for (var i = 0; i < names.length; i++) {
            try {
                var id = vendetta.ui.assets.getAssetIDByName(names[i]);
                if (id) return id;
            } catch (e) { }
        }
        return undefined;
    }

    function addChatButton() {
        var Btn = findFile("modules/chat_input/native/action_buttons/ChatInputActionButton.tsx");
        Btn = Btn && Btn.default;
        var Icon = icon(["PaintPaletteIcon", "SparklesIcon", "StarIcon", "PencilIcon"]);
        var actions = findFile("modules/chat_input/native/action_buttons/ChatInputActions.tsx");
        if (!Btn || !Icon || !actions) return;
        var ChatButton = function () {
            return h(Btn, { accessibilityLabel: NAME, IconComponent: Icon, onPress: function () { openPage(); } });
        };
        var un = afterRender(actions, "default", function (tree) {
            try {
                var node = vendetta.utils.findInReactTree(tree, function (n) { return n && n.props && Array.isArray(n.props.children); });
                if (!node) return tree;
                var kids = node.props.children;
                var at = kids.findIndex(function (c) { return c && c.key === "fulltheme"; });
                if (at !== -1) kids.splice(at, 1);
                kids.push(h(ChatButton, { key: "fulltheme" }));
            } catch (e) { }
            return tree;
        });
        if (un) unpatches.push(un);
    }

    function addSettingsRow() {
        var ui = G.bunny && G.bunny.ui && G.bunny.ui.settings;
        if (!ui || typeof ui.registerSection !== "function") return;
        unpatches.push(ui.registerSection({
            name: NAME,
            items: [{
                key: "FULLTHEME",
                title: function () { return NAME; },
                icon: assetId(["ic_paint_palette_24px", "PaintPaletteIcon", "ic_profile_24px"]),
                render: function () { return Promise.resolve({ default: Page }); }
            }]
        }));
    }

    function optional(what, fn) {
        try { fn(); } catch (e) { log.warn(NAME + ": " + what + " unavailable", e); }
    }

    return {
        onLoad: function () {
            applyTheme();
            optional("Chat bar button", addChatButton);
            optional("Settings row", addSettingsRow);
            redraw();
        },
        onUnload: function () {
            removeTheme();
            redraw();
        },
        settings: Settings
    };
})()