
import React, {
  useState
} from "react";

export default function Drafts({
  user,
  body = "",
  kind = "post",
  onRestore
}) {

  const key = "can-social-drafts-" + user.id;

  function read() {

    try {

      const data = JSON.parse(
        localStorage.getItem(key) || "[]"
      );

      return Array.isArray(data)
        ? data
        : [];

    } catch {

      return [];

    }

  }

  const [drafts, setDrafts] = useState(read);

  const [notice, setNotice] = useState("");

  function save(rows) {

    try {

      localStorage.setItem(
        key,
        JSON.stringify(rows)
      );

      setDrafts(rows);

      return true;

    } catch {

      setNotice(
        "Taslak kaydedilemedi."
      );

      return false;

    }

  }

  function add() {

    if (!body.trim()) {

      setNotice(
        "Önce paylaşım açıklaması yaz."
      );

      return;

    }

    const draft = {

      id: crypto.randomUUID(),

      body: body.slice(0, 2000),

      kind,

      created_at:
        new Date().toISOString()

    };

    if (save([draft, ...drafts].slice(0, 20))) {

      setNotice("Taslak kaydedildi.");

    }

  }

  return (

    <section className="card cs-plus-drafts">

      <h3>Paylaşım Taslakları</h3>

      <button
        type="button"
        className="ghost"
        onClick={add}
      >

        Taslak Olarak Kaydet

      </button>

      {notice && (

        <small>{notice}</small>

      )}

      {!drafts.length && (

        <p>Henüz taslak yok.</p>

      )}

      {drafts.map(d => (

        <article
          key={d.id}
          className="cs-plus-draft"
        >

          <strong>

            {d.kind === "story"
              ? "Hikâye"
              : d.kind === "reel"
                ? "Reels"
                : "Gönderi"}

          </strong>

          <p>{d.body}</p>

          <small>

            {new Date(d.created_at)
              .toLocaleString("tr-TR")}

          </small>

          <div className="actions">

            <button
              type="button"
              onClick={() => onRestore?.(d)}
            >

              Düzenlemeye Devam Et

            </button>

            <button
              type="button"
              className="ghost"
              onClick={() => save(
                drafts.filter(
                  x => x.id !== d.id
                )
              )}
            >

              Sil

            </button>

          </div>

        </article>

      ))}

      <small>

        Taslaklar bu tarayıcıda saklanır.
        Fotoğraf ve videolar dahil değildir.

      </small>

    </section>

  );

}
