
import React, {
  useEffect,
  useState
} from "react";

import "./V7.css";

export function StoryAudience({
  audience = "everyone",
  setAudience
}) {
  return (
    <div className="cs7-story-audience">

      <label>
        Hikâyeyi Kimler Görebilir?
      </label>

      <select
        value={audience}
        onChange={e =>
          setAudience?.(e.target.value)
        }
      >
        <option value="everyone">
          Herkes
        </option>

        <option value="close_friends">
          🟢 Yakın Arkadaşlar
        </option>
      </select>

      {audience === "close_friends" && (
        <small style={{ color: "#22c55e" }}>
          Bu hikâyeyi yalnızca yakın
          arkadaşların görebilir.
        </small>
      )}

    </div>
  );
}

export default function CloseFriends({
  db,
  user,
  logo
}) {

  const [profiles, setProfiles] = useState([]);
  const [friends, setFriends] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const userId = user?.id;

  async function load() {

    if (!db || !userId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {

      const [profileResult, friendResult] =
        await Promise.all([

          db
            .from("profiles")
            .select("id,username,avatar_url,bio")
            .neq("id", userId)
            .order("username")
            .limit(500),

          db
            .from("social_close_friends")
            .select("friend_id")
            .eq("user_id", userId)

        ]);

      if (profileResult.error) {
        throw profileResult.error;
      }

      if (friendResult.error) {
        throw friendResult.error;
      }

      setProfiles(profileResult.data || []);

      setFriends(
        (friendResult.data || []).map(
          item => item.friend_id
        )
      );

    } catch (e) {

      setError(e.message);

    } finally {

      setLoading(false);

    }

  }

  useEffect(() => {
    load();
  }, [db, userId]);

  async function toggle(profile) {

    if (busy || !userId) return;

    setBusy(profile.id);
    setError("");
    setNotice("");

    const exists = friends.includes(
      profile.id
    );

    try {

      if (exists) {

        const result = await db
          .from("social_close_friends")
          .delete()
          .eq("user_id", userId)
          .eq("friend_id", profile.id);

        if (result.error) {
          throw result.error;
        }

        setFriends(old =>
          old.filter(
            id => id !== profile.id
          )
        );

        setNotice(
          "Yakın arkadaş listesinden çıkarıldı."
        );

      } else {

        const result = await db
          .from("social_close_friends")
          .insert({
            user_id: userId,
            friend_id: profile.id
          });

        if (result.error) {
          throw result.error;
        }

        setFriends(old => [
          ...old,
          profile.id
        ]);

        setNotice(
          "Yakın arkadaş listesine eklendi."
        );

      }

    } catch (e) {

      setError(e.message);

    } finally {

      setBusy("");

    }

  }

  const filtered = profiles
    .filter(profile =>
      (profile.username || "")
        .toLocaleLowerCase("tr")
        .includes(
          search.toLocaleLowerCase("tr")
        )
    )
    .sort((a, b) =>
      Number(friends.includes(b.id)) -
      Number(friends.includes(a.id))
    );

  return (

    <section className="card cs7-settings">

      <header>

        <h2>🟢 Yakın Arkadaşlar</h2>

        <p>
          Hikâyelerini paylaşmak istediğin
          yakın arkadaşlarını seç.
        </p>

        <strong style={{ color: "#22c55e" }}>
          {friends.length} yakın arkadaş
        </strong>

      </header>

      <input
        value={search}
        placeholder="Kullanıcı adı ara..."
        onChange={e =>
          setSearch(e.target.value)
        }
      />

      {notice && (
        <div className="cs7-success">
          {notice}
        </div>
      )}

      {error && (
        <div className="cs7-error">
          {error}
        </div>
      )}

      <button
        className="ghost"
        disabled={loading || Boolean(busy)}
        onClick={load}
      >
        Listeyi Yenile
      </button>

      {loading && (
        <p>Arkadaş listesi yükleniyor...</p>
      )}

      {!loading && !filtered.length && (
        <p>Kullanıcı bulunamadı.</p>
      )}

      <div className="cs7-friends-list">

        {filtered.map(profile => {

          const selected =
            friends.includes(profile.id);

          return (

            <div
              className="cs7-friend-row"
              key={profile.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: 12,
                borderBottom:
                  "1px solid rgba(255,255,255,.08)"
              }}
            >

              {profile.avatar_url || logo ? (

                <img
                  src={profile.avatar_url || logo}
                  alt=""
                  style={{
                    width: 45,
                    height: 45,
                    objectFit: "cover",
                    borderRadius: "50%",
                    border: selected
                      ? "2px solid #22c55e"
                      : "1px solid #555"
                  }}
                />

              ) : (

                <span>👤</span>

              )}

              <div style={{ flex: 1 }}>

                <strong>
                  @{profile.username || "kullanici"}
                </strong>

                {selected && (
                  <div style={{ color: "#22c55e" }}>
                    Yakın Arkadaş
                  </div>
                )}

              </div>

              <button
                disabled={Boolean(busy)}
                onClick={() => toggle(profile)}
                style={{
                  background: selected
                    ? "#166534"
                    : "#991b1b",
                  color: "#fff"
                }}
              >

                {busy === profile.id
                  ? "..."
                  : selected
                    ? "✓ Çıkar"
                    : "+ Ekle"}

              </button>

            </div>

          );

        })}

      </div>

    </section>

  );

}

