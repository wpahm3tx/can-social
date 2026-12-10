
import React, { useState, useEffect } from "react";
import "./V7.css";

const THEMES = [
  ["red", "Kırmızı", "#ff1744"],
  ["purple", "Mor", "#aa55ff"],
  ["blue", "Mavi", "#258cff"],
  ["green", "Yeşil", "#22c55e"],
  ["dark", "Siyah", "#777777"]
];

const defaults = {
  theme: "red",
  background: "default",
  animated: false,
  neon: true,
  chat_background: "default"
};

export function applyTheme(settings) {
  const root = document.documentElement;

  root.dataset.csTheme = settings.theme || "red";
  root.dataset.csBackground =
    settings.background || "default";

  root.dataset.csAnimated =
    String(Boolean(settings.animated));

  root.dataset.csNeon =
    String(settings.neon !== false);

  root.dataset.csChat =
    settings.chat_background || "default";
}

export default function ThemeSettings({ db, user }) {
  const [form, setForm] = useState(defaults);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    db.from("social_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;

        if (error) {
          setNotice(error.message);
          return;
        }

        const next = { ...defaults, ...data };
        setForm(next);
        applyTheme(next);
      });

    return () => {
      active = false;
    };
  }, [db, user.id]);

  function change(name, value) {
    const next = {
      ...form,
      [name]: value
    };

    setForm(next);
    applyTheme(next);
  }

  async function save() {
    setBusy(true);

    const result = await db
      .from("social_preferences")
      .upsert({
        user_id: user.id,
        theme: form.theme,
        background: form.background,
        animated: form.animated,
        neon: form.neon,
        chat_background: form.chat_background
      });

    setNotice(
      result.error
        ? result.error.message
        : "Tema ayarları kaydedildi."
    );

    setBusy(false);
  }

  return (
    <section className="card cs7-settings">
      <h2>CAN SOCIAL TEMALAR</h2>

      <p>Kendi sosyal medya tasarımını oluştur.</p>

      <div className="cs7-colors">
        {THEMES.map(([id, label, color]) => (
          <button
            key={id}
            style={{ background: color }}
            aria-label={label}
            title={label}
            onClick={() => change("theme", id)}
          >
            {form.theme === id ? "✓" : label}
          </button>
        ))}
      </div>

      <label>
        Site arka planı

        <select
          value={form.background}
          onChange={e =>
            change("background", e.target.value)
          }
        >
          <option value="default">Varsayılan</option>
          <option value="galaxy">Galaksi</option>
          <option value="neon">Neon</option>
          <option value="matrix">Matrix</option>
          <option value="minimal">Minimal</option>
        </select>
      </label>

      <label>
        Sohbet arka planı

        <select
          value={form.chat_background}
          onChange={e =>
            change("chat_background", e.target.value)
          }
        >
          <option value="default">Varsayılan</option>
          <option value="hearts">Kalpler</option>
          <option value="stars">Yıldızlar</option>
          <option value="neon">Neon</option>
        </select>
      </label>

      <label>
        <input
          type="checkbox"
          checked={form.animated}
          onChange={e =>
            change("animated", e.target.checked)
          }
        />
        Hareketli arka plan
      </label>

      <label>
        <input
          type="checkbox"
          checked={form.neon}
          onChange={e =>
            change("neon", e.target.checked)
          }
        />
        Neon efektleri
      </label>

      <button disabled={busy} onClick={save}>
        Ayarları Kaydet
      </button>

      {notice && (
        <p className="message">{notice}</p>
      )}
    </section>
  );
}
