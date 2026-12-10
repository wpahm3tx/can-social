
import React, {
  useEffect,
  useState
} from "react";

import "./V7.css";

export default function PrivacySettings({
  db,
  user,
  logo
}) {

  const [settings, setSettings] =
    useState({
      private_account: false,
      show_online: true
    });

  const [blocks, setBlocks] =
    useState([]);

  const [people, setPeople] =
    useState({});

  const [busy, setBusy] =
    useState(false);

  const [notice, setNotice] =
    useState("");

  async function load() {

    try {

      const [prefs, blocked] =
        await Promise.all([

          db.from("social_preferences")
            .select("*")
            .eq("user_id", user.id)
            .maybeSingle(),

          db.from("social_blocks")
            .select("*")
            .eq("blocker_id", user.id)

        ]);

      if (prefs.error) {
        throw prefs.error;
      }

      if (blocked.error) {
        throw blocked.error;
      }

      setSettings({

        private_account:
          prefs.data?.private_account || false,

        show_online:
          prefs.data?.show_online !== false

      });

      const rows = blocked.data || [];

      setBlocks(rows);

      if (rows.length) {

        const result = await db
          .from("profiles")
          .select("id,username,avatar_url")
          .in(
            "id",
            rows.map(b => b.blocked_id)
          );

        if (result.error) {
          throw result.error;
        }

        setPeople(
          Object.fromEntries(
            (result.data || []).map(p =>
              [p.id, p]
            )
          )
        );

      }

    } catch (e) {

      setNotice(e.message);

    }

  }

  useEffect(() => {

    load();

  }, [db, user.id]);

  async function save() {

    setBusy(true);

    const result = await db
      .from("social_preferences")
      .upsert({
        user_id: user.id,
        private_account:
          settings.private_account,
        show_online:
          settings.show_online
      });

    setNotice(
      result.error
        ? result.error.message
        : "Gizlilik ayarları kaydedildi."
    );

    setBusy(false);

  }

  async function unblock(id) {

    const result = await db.rpc(
      "social_unblock_user",
      { p_user: id }
    );

    if (result.error) {

      setNotice(result.error.message);

      return;

    }

    setNotice("Kullanıcının engeli kaldırıldı.");

    await load();

  }

  return (

    <section className="cs7-settings">

      <div className="card">

        <span className="eyebrow">
          CAN SOCIAL SECURITY
        </span>

        <h2>Gizlilik ve Güvenlik</h2>

        <label className="cs7-switch">

          <div>

            <strong>Gizli Hesap</strong>

            <p>
              İçeriklerini yalnızca
              onayladığın takipçiler görsün.
            </p>

          </div>

          <input
            type="checkbox"
            checked={settings.private_account}
            onChange={e =>
              setSettings(old => ({
                ...old,
                private_account:
                  e.target.checked
              }))
            }
          />

        </label>

        <label className="cs7-switch">

          <div>

            <strong>Çevrimiçi Durum</strong>

            <p>
              Aktif olduğunu diğer
              kullanıcılar görebilsin.
            </p>

          </div>

          <input
            type="checkbox"
            checked={settings.show_online}
            onChange={e =>
              setSettings(old => ({
                ...old,
                show_online:
                  e.target.checked
              }))
            }
          />

        </label>

        <button
          disabled={busy}
          onClick={save}
        >

          Ayarları Kaydet

        </button>

      </div>

      <section className="card">

        <h2>Engellenen Hesaplar</h2>

        {!blocks.length && (

          <p>
            Engellenen hesap bulunmuyor.
          </p>

        )}

        {blocks.map(b => (

          <article
            className="user-row"
            key={b.blocked_id}
          >

            <img
              className="avatar"
              src={
                people[b.blocked_id]?.avatar_url ||
                logo
              }
              alt=""
            />

            <div className="grow">

              <strong>

                @{people[b.blocked_id]?.username ||
                  "kullanici"}

              </strong>

            </div>

            <button
              className="ghost"
              onClick={() =>
                unblock(b.blocked_id)
              }
            >

              Engeli Kaldır

            </button>

          </article>

        ))}

      </section>

      {notice && (

        <p className="message">
          {notice}
        </p>

      )}

    </section>

  );

}
