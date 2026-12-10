
import React, {
  useState,
  useEffect
} from "react";

import "./Professional.css";

const categories = [

  "İçerik Üreticisi",
  "Dijital İçerik Üreticisi",
  "Canlı Yayıncı",
  "Oyun Yayıncısı",
  "Sanatçı",
  "Müzisyen",
  "Yazılım Şirketi",
  "Teknoloji",
  "Marka",
  "Girişimci",
  "Alışveriş",
  "Eğitim",
  "Medya",
  "Haber",
  "Spor",
  "Diğer"

];

const types = [

  {
    id: "personal",
    icon: "♙",
    title: "Kişisel Hesap",
    text: "Standart CAN SOCIAL hesabı."
  },

  {
    id: "business",
    icon: "▥",
    title: "İşletme Hesabı",
    text: "Markanı büyüt ve müşterilerine ulaş."
  },

  {
    id: "creator",
    icon: "▶",
    title: "İçerik Üreticisi",
    text: "İçeriklerini ve performansını analiz et."
  }

];

export default function Business({
  db,
  user,
  logo,
  onStudio,
  onUpdated
}) {

  const [form, setForm] = useState({

    account_type: "personal",
    category: "",
    business_name: "",
    contact_email: "",
    contact_phone: "",
    show_contact: false

  });

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [notice, setNotice] =
    useState("");

  const [savedType, setSavedType] =
    useState("personal");

  useEffect(() => {

    let active = true;

    async function load() {

      try {

        const result = await db
          .from("social_professional")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (result.error) {
          throw result.error;
        }

        if (active && result.data) {

          setForm(result.data);

          setSavedType(
            result.data.account_type
          );

        }

      } catch (e) {

        if (active) {
          setNotice(e.message);
        }

      } finally {

        if (active) {
          setLoading(false);
        }

      }

    }

    load();

    return () => {
      active = false;
    };

  }, [db, user.id]);

  function change(name, value) {

    setForm(old => ({

      ...old,

      [name]: value

    }));

  }

  async function save(e) {

    e.preventDefault();

    if (busy) return;

    setBusy(true);
    setNotice("");

    try {

      const personal =
        form.account_type === "personal";

      const result = await db
        .from("social_professional")
        .upsert({

          user_id: user.id,

          account_type: form.account_type,

          category: personal
            ? ""
            : form.category.trim(),

          business_name: personal
            ? ""
            : form.business_name.trim(),

          contact_email: personal
            ? ""
            : form.contact_email.trim(),

          contact_phone: personal
            ? ""
            : form.contact_phone.trim(),

          show_contact:
            !personal && form.show_contact,

          updated_at:
            new Date().toISOString()

        }, {

          onConflict: "user_id"

        });

      if (result.error) {
        throw result.error;
      }

      setSavedType(form.account_type);

      setNotice(

        personal

          ? "Kişisel hesaba geçildi."

          : "Profesyonel hesabın güncellendi."

      );

      await onUpdated?.();

    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }

  if (loading) {

    return (
      <section className="card">
        Hesap bilgileri yükleniyor...
      </section>
    );

  }

  return (

    <section className="cs-professional">

      <header className="cs-pro-hero">

        <img src={logo} alt="CAN SOCIAL" />

        <div>

          <small>
            PROFESSIONAL ACCOUNT CENTER
          </small>

          <h1>

            CAN SOCIAL <span>BUSINESS</span>

          </h1>

          <p>

            Hesabını profesyonel seviyeye yükselt.

          </p>

        </div>

      </header>

      <form onSubmit={save}>

        <div className="cs-pro-types">

          {types.map(t => (

            <button
              type="button"
              key={t.id}
              className={
                "cs-pro-type " +
                (
                  form.account_type === t.id
                    ? "selected"
                    : ""
                )
              }
              onClick={() =>
                change("account_type", t.id)
              }
            >

              <span className="cs-pro-icon">

                {t.icon}

              </span>

              <div>

                <strong>{t.title}</strong>

                <p>{t.text}</p>

              </div>

              <span>

                {form.account_type === t.id
                  ? "✓"
                  : "○"}

              </span>

            </button>

          ))}

        </div>

        {form.account_type !== "personal" && (

          <section className="card cs-pro-form">

            <h2>Profesyonel Profil Bilgileri</h2>

            <label>

              Kategori

              <select
                value={form.category}
                onChange={e =>
                  change(
                    "category",
                    e.target.value
                  )
                }
                required
              >

                <option value="">
                  Kategori seç
                </option>

                {categories.map(c => (

                  <option key={c} value={c}>

                    {c}

                  </option>

                ))}

              </select>

            </label>

            <label>

              Marka veya işletme adı

              <input
                value={form.business_name}
                maxLength={100}
                placeholder="İşletme adı"
                onChange={e =>
                  change(
                    "business_name",
                    e.target.value
                  )
                }
              />

            </label>

            <label>

              İletişim e-postası

              <input
                type="email"
                value={form.contact_email}
                maxLength={254}
                placeholder="iletisim@ornek.com"
                onChange={e =>
                  change(
                    "contact_email",
                    e.target.value
                  )
                }
              />

            </label>

            <label>

              İletişim telefonu

              <input
                type="tel"
                value={form.contact_phone}
                maxLength={30}
                onChange={e =>
                  change(
                    "contact_phone",
                    e.target.value
                  )
                }
              />

            </label>

            <label className="cs-pro-check">

              <input
                type="checkbox"
                checked={form.show_contact}
                onChange={e =>
                  change(
                    "show_contact",
                    e.target.checked
                  )
                }
              />

              İletişim bilgilerimi
              profilimde göster.

            </label>

          </section>

        )}

        <button disabled={busy}>

          {busy
            ? "Kaydediliyor..."
            : "Hesap Ayarlarını Kaydet"}

        </button>

      </form>

      {notice && (

        <p className="message">

          {notice}

        </p>

      )}

      {savedType !== "personal" && (

        <section className="cs-pro-studio-link">

          <h2>CAN SOCIAL CREATOR STUDIO</h2>

          <p>

            İstatistiklerini ve içerik
            performansını görüntüle.

          </p>

          <button onClick={onStudio}>

            Profesyonel Kontrol Paneli

          </button>

        </section>

      )}

    </section>

  );

}
