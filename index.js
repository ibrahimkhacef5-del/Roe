// FullTheme — إضافة Endcord لتلوين كل الواجهة + حجم الخط + Color Pickers
const PLUGIN_ID = "fulltheme";
const STYLE_ID = "fulltheme-style";

// القيم الافتراضية
const DEFAULTS = {
  bg: "#1e1f22",          // خلفية عامة
  surface: "#2b2d31",     // بطاقات/قوائم
  surfaceAlt: "#313338",  // عناصر ثانوية
  text: "#e6e6e6",        // لون النص
  textMuted: "#b5bac1",   // نص ثانوي
  accent: "#5865f2",      // لون التمييز (أزرار، روابط)
  danger: "#ed4245",      // أخطاء/حذف
  success: "#3ba55d",     // نجاح
  border: "#444",         // حدود
  fontFamily: "system-ui, sans-serif",
  fontSize: "14px",       // حجم الخط الأساسي
  radius: "8px",          // استدارة الحواف
};

// تحميل الإعدادات المحفوظة
function loadSettings() {
  try {
    const raw = localStorage.getItem(PLUGIN_ID + "_settings");
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

function saveSettings(s) {
  localStorage.setItem(PLUGIN_ID + "_settings", JSON.stringify(s));
}

// توليد CSS من الإعدادات
function buildCSS(s) {
  return `
    /* ===== خلفيات ===== */
    body, .theme-dark, #app-mount, .app-1q1i1E,
    .bg-1QIAus, .container-1NXE61, .chat-2ZfjoI,
    .content-1SgpWY, .sidebar-1tnWFu, .wrapper-1_HaEi {
      background-color: ${s.bg} !important;
      color: ${s.text} !important;
    }

    /* ===== بطاقات وقوائم ===== */
    .card-2Tu0Ej, .item-3XjbnG, .menu-1QACrS,
    .scroller-2FKFPG, .listItem-3SmSlK,
    .container-2ax-kl, .section-2gLsgF,
    .modal-2LslP8, .root-g14mjS,
    .popout-1KHNAq, .messagesPopoutWrap-3_1Wx7 {
      background-color: ${s.surface} !important;
      border-color: ${s.border} !important;
    }

    .item-3XjbnG:hover, .channel-2QD9_O:hover,
    .channel-2QD9_O.selected-3OD7Ip {
      background-color: ${s.surfaceAlt} !important;
    }

    /* ===== النصوص ===== */
    .markup-eYLPri, .messageContent-2t3eCI,
    .username-h_Y3Us, .headerText-3Uvj1Y,
    .title-3sZWYQ, .name-3Uvkfv,
    p, span, div, label {
      color: ${s.text} !important;
    }

    .timestamp-3J7h2L, .muted-1W1r40,
    .subtext-2jDIzN, .description-3_Nu_4 {
      color: ${s.textMuted} !important;
    }

    /* ===== الأزرار والتمييز ===== */
    .button-1cRKG6, button[type="submit"],
    .lookFilled-1H1eQp.colorBrand-2zA8K4,
    a, .anchor-1MIrj0 {
      background-color: ${s.accent} !important;
      color: #fff !important;
    }

    .button-1cRKG6:hover, a:hover {
      filter: brightness(1.15);
    }

    /* ===== الأخطاء والحذف ===== */
    .colorDanger-2qLCe1, .lookFilled-1H1eQp.colorRed-2kR4jG,
    .error-3sK1t7 {
      background-color: ${s.danger} !important;
      color: #fff !important;
    }

    /* ===== النجاح ===== */
    .colorGreen-2s3KzE, .success-1K7xV2 {
      background-color: ${s.success} !important;
    }

    /* ===== الحدود ===== */
    .divider-2tV9zF, hr, .separator-2OaeRP {
      border-color: ${s.border} !important;
    }

    /* ===== الخط ===== */
    body, *, input, textarea, button {
      font-family: ${s.fontFamily} !important;
      font-size: ${s.fontSize} !important;
    }

    /* ===== استدارة الحواف ===== */
    .card-2Tu0Ej, .button-1cRKG6, .item-3XjbnG,
    .modal-2LslP8, .popout-1KHNAq, input, textarea {
      border-radius: ${s.radius} !important;
    }

    /* ===== شريط التمرير ===== */
    ::-webkit-scrollbar { width: 8px; }
    ::-webkit-scrollbar-track { background: ${s.bg}; }
    ::-webkit-scrollbar-thumb { background: ${s.surfaceAlt}; border-radius: 4px; }
    ::-webkit-scrollbar-thumb:hover { background: ${s.accent}; }
  `;
}

// حقن أو تحديث CSS
function applyCSS(css) {
  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = css;
}

function removeCSS() {
  const style = document.getElementById(STYLE_ID);
  if (style) style.remove();
}

// ===== واجهة الإعدادات =====
let settings = loadSettings();

function createSettingsUI() {
  const { React } = window;
  if (!React) return null;
  const h = React.createElement;

  const makeRow = (label, key, type = "color") => {
    const inputProps = {
      value: settings[key],
      onChange: (e) => {
        settings[key] = e.target.value;
        saveSettings(settings);
        applyCSS(buildCSS(settings));
      },
      style: {
        width: type === "color" ? "60px" : "160px",
        height: "32px",
        border: "1px solid #444",
        borderRadius: "6px",
        background: "#1e1f22",
        color: "#e6e6e6",
        padding: "2px 6px",
      },
    };
    return h("div", {
      key,
      style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0" },
    }, [
      h("span", { key: "l", style: { fontSize: "13px" } }, label),
      h("input", { key: "i", type, ...inputProps }),
    ]);
  };

  return h("div", { style: { padding: "16px", color: "#e6e6e6" } }, [
    h("h2", { key: "t", style: { fontSize: "16px", marginBottom: "12px" } }, "🎨 FullTheme — إعدادات الألوان"),
    makeRow("خلفية عامة", "bg"),
    makeRow("بطاقات/قوائم", "surface"),
    makeRow("عناصر ثانوية", "surfaceAlt"),
    makeRow("لون النص", "text"),
    makeRow("نص ثانوي", "textMuted"),
    makeRow("لون التمييز", "accent"),
    makeRow("أخطاء/حذف", "danger"),
    makeRow("نجاح", "success"),
    makeRow("حدود", "border"),
    makeRow("حجم الخط", "fontSize", "text"),
    makeRow("نوع الخط", "fontFamily", "text"),
    makeRow("استدارة الحواف", "radius", "text"),
    h("button", {
      key: "reset",
      onClick: () => {
        settings = { ...DEFAULTS };
        saveSettings(settings);
        applyCSS(buildCSS(settings));
      },
      style: {
        marginTop: "12px", padding: "8px 14px", borderRadius: "6px",
        background: "#5865f2", color: "#fff", border: "none", cursor: "pointer",
      },
    }, "إعادة تعيين"),
  ]);
}

// ===== تسجيل الإضافة =====
module.exports = {
  onLoad() {
    applyCSS(buildCSS(settings));
  },
  onUnload() {
    removeCSS();
  },
  settings: createSettingsUI,
};