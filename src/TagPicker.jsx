
import React, {
  useState,
  useEffect
} from "react";

import RoleBadge from "./RoleBadge.jsx";

export default function TagPicker({
  db,
  user,
  selected = [],
  onChange,
  onClose,
  logo
}) {

  const [people, setPeople] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {

    let active = true;

    const timer = setTimeout(async () => {

      setLoading(true);
      setError("");

      try {

        const q = query
          .trim()
          .replace(/^@/, "")
          .replace(/[^a-zA-Z0-9_.]/g, "");

        let request = db
          .from("profiles")
          .select("id,username,full_name,avatar_url")
          .order("username")
          .limit(50);

        if (q) {
          request = request.ilike(
            "username",
            "%" + q + "%"
          );
        }

        const result = await request;

        if (result.error) throw result.error;

        if (active) {
          setPeople(result.data || []);
        }

      } catch (e) {

        if (active) setError(e.message);

      } finally {

        if (active) setLoading(false);

      }

    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };

  }, [db, query]);

  function toggle(person) {

    const exists = selected.some(
      p => p.id === person.id
    );

    if (exists) {

      onChange(
        selected.filter(p => p.id !== person.id)
      );

    } else {

      if (selected.length >= 20) {
        setError("En fazla 20 kişi etiketleyebilirsin.");
        return;
      }

      onChange([...selected, person]);

    }

  }

  return (

    <div className="overlay">

      <section className="modal card tag-picker">

        <div className="heading">

          <div>
            <h2>Kişi Etiketle</h2>
            <small>
              Paylaşımına arkadaşlarını ekle.
            </small>
          </div>

          <button
            type="button"
            className="ghost"
            onClick={onClose}
          >
            ×
          </button>

        </div>

        <input
          autoFocus
          placeholder="@kullaniciadi"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />

        <div className="tag-selected">

          {selected.map(p => (

            <button
              type="button"
              className="tag-chip"
              key={p.id}
              onClick={() => toggle(p)}
            >
              @{p.username} ×
            </button>

          ))}

        </div>

        {error && (
          <p className="message">{error}</p>
        )}

        {loading && <p>Kullanıcılar aranıyor...</p>}

        <div className="tag-results">

          {people.map(p => {

            const checked = selected.some(
              item => item.id === p.id
            );

            return (

              <button
                type="button"
                key={p.id}
                className={
                  "tag-person " +
                  (checked ? "selected" : "")
                }
                onClick={() => toggle(p)}
              >

                <img
                  src={p.avatar_url || logo}
                  alt="Profil"
                  onError={e => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = logo;
                  }}
                />

                <div className="grow">

                  <div className="account-name">

                    <strong>@{p.username}</strong>

                    <RoleBadge
                      db={db}
                      userId={p.id}
                    />

                  </div>

                  <small>{p.full_name}</small>

                </div>

                <span className="tag-check">
                  {checked ? "✓" : "+"}
                </span>

              </button>

            );

          })}

          {!loading && !people.length && (
            <p>Kullanıcı bulunamadı.</p>
          )}

        </div>

        <button
          type="button"
          onClick={onClose}
        >
          Tamam · {selected.length} kişi seçildi
        </button>

      </section>

    </div>

  );

}

export function TaggedPeople({
  tags = [],
  person,
  onProfile
}) {

  if (!tags.length) return null;

  return (

    <div className="tagged-people">

      <small>Etiketlenen kişiler</small>

      <div className="tag-selected">

        {tags.map(tag => {

          const p = person(tag.tagged_user_id);

          return (

            <button
              type="button"
              key={tag.id}
              className="tag-chip"
              onClick={() =>
                onProfile(tag.tagged_user_id)
              }
            >
              @{p?.username || "kullanici"}
            </button>

          );

        })}

      </div>

    </div>

  );

}
