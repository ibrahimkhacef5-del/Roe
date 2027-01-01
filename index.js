(function () {
    // FullTheme: complete local UI theme for Discord (Revenge/Endcord Mobile/Bunny).
    // Same style as EnhancedDecor: ES6 with var, no async/classes/const/let, starts with "("
    "use strict";
    var metro = vendetta.metro;
    var common = metro.common;
    var React = common.React;
    var RN = common.ReactNative;
    var h = React.createElement;
    var after = vendetta.patcher.after;
    var before = vendetta.patcher.before;
    var storage = vendetta.plugin.storage;
    var log = vendetta.logger || console;
    var G = typeof globalThis !== "undefined" ? globalThis : global;

    var NAME = "FullTheme";

    // ---------- defaults ----------
    var DEFAULTS = {
        bg: "#1e1f22",
        surface: "#2b2d31",
        surfaceAlt: "#313338",
        text: "#e6e6e6",
        textMuted: "#b5bac1",
        accent: "#5865f2",
        danger: "#ed4245",
        success: "#3ba55d",
        border: "#444444",
        fontSize: 14,
        radius: 8,
        fontFamily: "",
        bgImage: ""
    };

    var COLOR_KEYS = [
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

    var NUMBER_KEYS = [
        ["fontSize", "Font size (px)", 10, 24, 1],
        ["radius", "Border radius (px)", 0, 28, 1]
    ];

    var TEXT_KEYS = [
        ["fontFamily", "Font family", "system-ui, sans-serif"],
        ["bgImage", "Background image URL", "https://…/bg.jpg"]
    ];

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
        BACKGROUND_MODIFIER_SELECTED: "accent",
        BACKGROUND_MODIFIER_HOVER: "surfaceAlt",
        BACKGROUND_MODIFIER_PRESSED: "surfaceAlt",
        TEXT_NORMAL: "text",
        TEXT_DEFAULT: "text",
        TEXT_MUTED: "textMuted",
        TEXT_SUBTLE: "textMuted",
        TEXT_LINK: "accent",
        BRAND_500: "accent",
        BRAND_560: "accent",
        BRAND_600: "accent",
        STATUS_DANGER: "danger",
        STATUS_SUCCESS: "success",
        STATUS_WARNING: "danger",
        BORDER_SUBTLE: "border",
        BORDER_STRONG: "border",
        BORDER_PRIMARY: "border"
    };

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

    // ---------- helpers ----------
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
        var s = hex.replace("#", "");
        if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
        if (s.length !== 6) return null;
        var n = parseInt(s, 16);
        return isNaN(n) ? null : n;
    }

    function isHex(s) {
        return typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
    }

    function isUrl(s) {
        return typeof s === "string" && /^(https:\/\/\S+|data:image\/[\w.+-]+;base64,\S+)$/i.test(s);
    }

    function clamp(n, lo, hi) {
        n = Number(n);
        if (isNaN(n)) return lo;
        return Math.max(lo, Math.min(hi, n));
    }

    // ---------- state ----------
    var owner = null;
    var st = {};
    var savedSt = null; // last saved snapshot
    var listeners = [];
    var unpatches = [];

    function loadFor(id) {
        var shared = parse("fulltheme_shared", null);
        if (!shared || typeof shared !== "object") shared = {};
        var own = id ? parse("fulltheme_" + id, null) : null;
        var base = shared;
        if (own && typeof own === "object") {
            base = {};
            Object.keys(shared).forEach(function (k) { base[k] = shared[k]; });
            Object.keys(own).forEach(function (k) { base[k] = own[k]; });
        }
        st = {};
        COLOR_KEYS.forEach(function (k) {
            st[k[0]] = isHex(base[k[0]]) ? base[k[0]] : DEFAULTS[k[0]];
        });
        NUMBER_KEYS.forEach(function (k) {
            st[k[0]] = base[k[0]] != null ? clamp(base[k[0]], k[2], k[3]) : DEFAULTS[k[0]];
        });
        TEXT_KEYS.forEach(function (k) {
            st[k[0]] = typeof base[k[0]] === "string" ? base[k[0]] : DEFAULTS[k[0]];
        });
        savedSt = JSON.parse(JSON.stringify(st));
    }

    function saveAll() {
        storage.fulltheme_shared = JSON.stringify(st);
        if (owner) storage["fulltheme_" + owner] = JSON.stringify(st);
        savedSt = JSON.parse(JSON.stringify(st));
    }

    function discard() {
        if (savedSt) {
            st = JSON.parse(JSON.stringify(savedSt));
            applyAll();
        }
    }

    function changed() {
        listeners.slice().forEach(function (fn) { fn(); });
    }

    function redraw() {
        ["UserStore", "UserProfileStore", "ThemeStore"].forEach(function (n) {
            try {
                var s = metro.findByStoreName(n);
                if (s && typeof s.emitChange === "function") s.emitChange();
            } catch (e) { }
        });
    }

    // ---------- apply theme ----------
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

        var ThemeStore = metro.findByStoreName("ThemeStore");
        if (ThemeStore && typeof ThemeStore.getColor === "function") {
            unpatches.push(after("getColor", ThemeStore, function (args, result) {
                var name = args[0];
                var key = SEMANTIC_MAP[name];
                if (!key) return result;
                var v = hexToInt(st[key]);
                return v == null ? result : v;
            }));
        }

        var TextMod = RN.Text;
        if (TextMod && TextMod.render) {
            unpatches.push(before("render", TextMod, function (args) {
                var p = args[0];
                if (!p || !p.style) return;
                var flat = [].concat(p.style);
                var next = {};
                flat.forEach(function (s) { if (s && typeof s === "object") Object.keys(s).forEach(function (k) { next[k] = s[k]; }); });
                if (st.fontSize) next.fontSize = st.fontSize;
                if (st.fontFamily) next.fontFamily = st.fontFamily;
                if (st.radius != null) next.borderRadius = st.radius;
                args[0] = Object.assign({}, p, { style: next });
            }));
        }

        if (st.bgImage) {
            var Image = RN.Image;
            if (Image) {
                var rootDone = false;
                unpatches.push(after("render", RN.View, function (args, res) {
                    if (rootDone) return res;
                    var p = args[0];
                    if (!p || !p.style) return res;
                    var flat = [].concat(p.style);
                    var bg = null;
                    flat.forEach(function (s) { if (s && typeof s === "object" && (s.flex === 1 || s.flexGrow === 1) && !bg) bg = s; });
                    if (!bg) return res;
                    rootDone = true;
                    var kids = p.children;
                    return h(RN.View, { style: [bg, { position: "relative" }] },
                        h(RN.Image, { source: { uri: st.bgImage }, style: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }, resizeMode: "cover" }),
                        kids);
                }));
            }
        }
    }

    function removeTheme() {
        unpatches.splice(0).forEach(function (u) {
            try { u(); } catch (e) { }
        });
    }

    function applyAll() {
        removeTheme();
        applyTheme();
        redraw();
        changed();
    }

    // ---------- mutations (no save, only preview) ----------
    function setColor(key, value) {
        if (!isHex(value)) return false;
        st[key] = value;
        applyAll();
        return true;
    }

    function setNumber(key, value) {
        var def = null;
        NUMBER_KEYS.forEach(function (k) { if (k[0] === key) def = k; });
        if (!def) return false;
        st[key] = clamp(value, def[2], def[3]);
        applyAll();
        return true;
    }

    function setText(key, value) {
        value = String(value || "").trim();
        if (key === "bgImage" && value && !isUrl(value)) return false;
        st[key] = value;
        applyAll();
        return true;
    }

    function resetAll() {
        COLOR_KEYS.forEach(function (k) { st[k[0]] = DEFAULTS[k[0]]; });
        NUMBER_KEYS.forEach(function (k) { st[k[0]] = DEFAULTS[k[0]]; });
        TEXT_KEYS.forEach(function (k) { st[k[0]] = DEFAULTS[k[0]]; });
        applyAll();
    }

    function resetKey(key) {
        if (DEFAULTS[key] != null) st[key] = DEFAULTS[key];
        applyAll();
    }

    // ---------- restart ----------
    function restartDiscord() {
        try {
            if (RN.BackHandler && typeof RN.BackHandler.exitApp === "function") {
                RN.BackHandler.exitApp();
                return;
            }
        } catch (e) { }
        try {
            if (RN.NativeModules && RN.NativeModules.ExitModule && typeof RN.NativeModules.ExitModule.exitApp === "function") {
                RN.NativeModules.ExitModule.exitApp();
                return;
            }
        } catch (e) { }
        try {
            if (RN.NativeModules && RN.NativeModules.DiscordRestart && typeof RN.NativeModules.DiscordRestart.restart === "function") {
                RN.NativeModules.DiscordRestart.restart();
                return;
            }
        } catch (e) { }
        try {
            if (RN.NativeModules && RN.NativeModules.AppRestart && typeof RN.NativeModules.AppRestart.restart === "function") {
                RN.NativeModules.AppRestart.restart();
                return;
            }
        } catch (e) { }
        try {
            if (G.bunny && G.bunny.utils && typeof G.bunny.utils.restart === "function") {
                G.bunny.utils.restart();
                return;
            }
        } catch (e) { }
        try {
            var restartMod = metro.findByProps("restartApp");
            if (restartMod && typeof restartMod.restartApp === "function") {
                restartMod.restartApp();
                return;
            }
        } catch (e) { }
        // fallback: show toast
        try { vendetta.ui.toasts.showToast("Restart Discord manually to apply"); } catch (e) { }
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
        input: { color: TEXT, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: TILE, borderWidth: 1, borderColor: BORDER, flex: 1 },
        swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: BORDER },
        smallSwatch: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: BORDER },
        smallSwatchOn: { borderColor: TEXT, borderWidth: 3 },
        pill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99, borderWidth: 1.5, borderColor: BORDER, backgroundColor: TILE },
        on: { borderColor: BRAND, backgroundColor: "rgba(88, 101, 242, 0.25)" },
        buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
        bar: { flexDirection: "row", gap: 8, paddingBottom: 8 },
        saveBtn: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 12, backgroundColor: BRAND },
        saveText: { color: "#ffffff", fontWeight: "700", fontSize: 14 },
        restartBtn: { alignItems: "center", paddingVertical: 12, borderRadius: 12, backgroundColor: "#3ba55d" },
        discardBtn: { alignItems: "center", paddingVertical: 12, borderRadius: 12, backgroundColor: "#4e5058" },
        preview: { height: 140, borderRadius: 12, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: BORDER, overflow: "hidden" }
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
        React.useEffect(function () { vs[1](st[key]); }, [st[key]]);
        function commit(val) {
            if (isHex(val)) {
                setColor(key, val);
                vs[1](val);
            } else {
                vs[1](st[key]);
            }
        }
        return h(RN.View, { style: { gap: 6 } },
            h(RN.View, { style: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" } },
                h(RN.Text, { style: styles.label }, label),
                h(Pill, { label: "Reset", onPress: function () { resetKey(key); vs[1](st[key]); } })),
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
                        style: [styles.smallSwatch, { backgroundColor: c }, st[key] === c && styles.smallSwatchOn]
                    });
                })));
    }

    function NumberRow(p) {
        var key = p.k;
        var label = p.label;
        var lo = p.lo, hi = p.hi;
        var vs = React.useState(String(st[key]));
        var v = vs[0];
        React.useEffect(function () { vs[1](String(st[key])); }, [st[key]]);
        function commit(val) {
            var n = clamp(val, lo, hi);
            setNumber(key, n);
            vs[1](String(n));
        }
        return h(RN.View, { style: { gap: 6 } },
            h(RN.View, { style: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" } },
                h(RN.Text, { style: styles.label }, label),
                h(RN.Text, { style: styles.muted }, String(st[key]))),
            h(RN.View, { style: { flexDirection: "row", gap: 8, alignItems: "center" } },
                h(Pill, { label: "-", onPress: function () { commit(st[key] - 1); } }),
                h(RN.TextInput, {
                    value: v,
                    onChangeText: vs[1],
                    onEndEditing: function () { commit(v); },
                    onSubmitEditing: function () { commit(v); },
                    keyboardType: "numeric",
                    style: styles.input
                }),
                h(Pill, { label: "+", onPress: function () { commit(st[key] + 1); } })));
    }

    function TextRow(p) {
        var key = p.k;
        var label = p.label;
        var ph = p.ph;
        var vs = React.useState(String(st[key] || ""));
        var v = vs[0];
        React.useEffect(function () { vs[1](String(st[key] || "")); }, [st[key]]);
        function commit(val) {
            var ok = setText(key, val);
            if (!ok) vs[1](st[key]);
        }
        return h(RN.View, { style: { gap: 6 } },
            h(RN.View, { style: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" } },
                h(RN.Text, { style: styles.label }, label),
                h(Pill, { label: "Reset", onPress: function () { resetKey(key); vs[1](st[key] || ""); } })),
            h(RN.TextInput, {
                value: v,
                onChangeText: vs[1],
                onEndEditing: function () { commit(v); },
                onSubmitEditing: function () { commit(v); },
                placeholder: ph,
                placeholderTextColor: "#949ba4",
                autoCapitalize: "none",
                autoCorrect: false,
                style: styles.input
            }));
    }

    function Preview() {
        return h(RN.View, { style: [styles.preview, { backgroundColor: st.bg }] },
            st.bgImage ? h(RN.Image, { source: { uri: st.bgImage }, style: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }, resizeMode: "cover" }) : null,
            h(RN.View, { style: { padding: 12, gap: 6, alignItems: "center" } },
                h(RN.Text, { style: { color: st.text, fontSize: st.fontSize, fontFamily: st.fontFamily || undefined, fontWeight: "700" } }, "Preview"),
                h(RN.Text, { style: { color: st.textMuted, fontSize: Math.max(10, st.fontSize - 2), fontFamily: st.fontFamily || undefined } }, "Muted text on background"),
                h(RN.View, { style: { flexDirection: "row", gap: 8 } },
                    h(RN.View, { style: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: st.radius, backgroundColor: st.accent } },
                        h(RN.Text, { style: { color: "#ffffff", fontWeight: "700", fontSize: st.fontSize } }, "Accent")),
                    h(RN.View, { style: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: st.radius, backgroundColor: st.surface } },
                        h(RN.Text, { style: { color: st.text, fontSize: st.fontSize } }, "Surface"))),
                h(RN.View, { style: { flexDirection: "row", gap: 8, marginTop: 4 } },
                    h(RN.View, { style: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: st.radius, backgroundColor: st.danger } },
                        h(RN.Text, { style: { color: "#ffffff", fontSize: Math.max(10, st.fontSize - 2) } }, "Danger")),
                    h(RN.View, { style: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: st.radius, backgroundColor: st.success } },
                        h(RN.Text, { style: { color: "#ffffff", fontSize: Math.max(10, st.fontSize - 2) } }, "Success")))));
    }

    function Page() {
        var tick = React.useState(0);
        React.useEffect(function () {
            var fn = function () { tick[1](function (x) { return x + 1; }); };
            listeners.push(fn);
            return function () { listeners.splice(listeners.indexOf(fn), 1); };
        }, []);

        var dirty = JSON.stringify(st) !== JSON.stringify(savedSt);

        return h(RN.View, { style: { flex: 1 } },
            h(RN.View, { style: styles.bar },
                h(RN.Pressable, {
                    style: styles.saveBtn,
                    onPress: function () { saveAll(); changed(); try { vendetta.ui.toasts.showToast("Saved"); } catch (e) { } }
                }, h(RN.Text, { style: styles.saveText }, dirty ? "Save changes *" : "Saved")),
                h(RN.Pressable, {
                    style: styles.restartBtn,
                    onPress: function () { saveAll(); restartDiscord(); }
                }, h(RN.Text, { style: styles.saveText }, "Save & Restart")),
                h(RN.Pressable, {
                    style: styles.discardBtn,
                    onPress: function () { discard(); try { vendetta.ui.toasts.showToast("Discarded"); } catch (e) { } }
                }, h(RN.Text, { style: styles.saveText }, "Discard"))),
            h(RN.ScrollView, { style: { flex: 1 }, contentContainerStyle: { gap: 12, paddingBottom: 80 }, keyboardShouldPersistTaps: "handled" },
                h(Preview, null),
                h(RN.View, { style: styles.card },
                    COLOR_KEYS.map(function (k) { return h(ColorRow, { key: k[0], k: k[0], label: k[1] }); })),
                h(RN.View, { style: styles.card },
                    NUMBER_KEYS.map(function (k) { return h(NumberRow, { key: k[0], k: k[0], label: k[1], lo: k[2], hi: k[3] }); })),
                h(RN.View, { style: styles.card },
                    TEXT_KEYS.map(function (k) { return h(TextRow, { key: k[0], k: k[0], label: k[1], ph: k[2] }); })),
                h(RN.View, { style: styles.buttons },
                    h(Pill, { label: "Reset everything", onPress: resetAll })),
                h(RN.Text, { style: styles.muted }, "Changes apply locally. Press Save to keep them after restart.")));
    }

    function Settings() {
        var navigation = null;
        try { navigation = common.NavigationNative.useNavigation(); } catch (e) { }
        return h(RN.View, { style: { padding: 12, gap: 10 } },
            h(RN.Pressable, {
                style: [styles.pill, styles.on, { alignItems: "center", paddingVertical: 12 }],
                onPress: function () { openPage(navigation); }
            }, h(RN.Text, { style: styles.bold }, "Open " + NAME)),
            h(RN.Text, { style: styles.muted }, "Also opens from the ✨ button in the chat bar, and from Settings → " + NAME + "."));
    }

    // ---------- open page / settings row / chat button ----------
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

    function findFile(path) {
        try {
            var b = G.bunny;
            return b && b.metro && typeof b.metro.findByFilePath === "function" ? b.metro.findByFilePath(path) : undefined;
        } catch (e) { return undefined; }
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

    // ---------- lifecycle ----------
    return {
        onLoad: function () {
            var UserStore = metro.findByStoreName("UserStore");
            var u = UserStore && UserStore.getCurrentUser ? UserStore.getCurrentUser() : null;
            owner = u && u.id ? u.id : null;
            loadFor(owner);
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