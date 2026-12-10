
import React, {
  useEffect,
  useState
} from "react";

import "./V7.css";

export default function FollowRequests({
  db,
  user,
  logo,
  onProfile,
  onUpdated
}) {

  const [requests, setRequests] =
    useState([]);

  const [people, setPeople] =
    useState({});

  const [notice, setNotice] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  async function load() {

    try {

      const result = await db
        .from("social_follow_requests")
        .select("*")
        .eq("target_id", user.id)
        .order("created_at", {
          ascending: false
        });

      if (result.error) {
        throw result.error;
      }

      const rows = result.data || [];

      setRequests(rows);

      if (rows.length) {

        const p = await db
          .from("profiles")
          .select("id,username,avatar_url")
          .in(
            "id",
            rows.map(r =>
              r.requester_id
            )
          );

        if (p.error) {
          throw p.error;
        }

        setPeople(
          Object.fromEntries(
            (p.data || []).map(item =>
              [item.id, item]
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

    const timer = setInterval(
      load,
      15000
    );

    return () => clearInterval(timer);

  }, [db, user.id]);

  async function answer(id, accept) {

    if (busy) return;

    setBusy(true);

    try {

      const result = await db.rpc(

        "social_answer_follow",

        {
          p_user: id,
          p_accept: accept
        }

      );

      if (result.error) {
        throw result.error;
      }

      setRequests(old =>
        old.filter(
          r => r.requester_id !== id
        )
      );

      setNotice(

        accept
          ? "Takip isteği onaylandı."
          : "Takip isteği reddedildi."

      );

      await onUpdated?.();

    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }

  return (

    <section className="card">

      <h2>Takip İstekleri</h2>

      {notice && (

        <p className="message">
          {notice}
        </p>

      )}

      {!requests.length && (

        <p>
          Bekleyen takip isteği yok.
        </p>

      )}

      {requests.map(r => (

        <article
          className="cs7-request"
          key={r.requester_id}
        >

          <img
            className="avatar"
            src={
              people[r.requester_id]?.avatar_url ||
              logo
            }
            alt=""
          />

          <button
            className="plain grow"
            onClick={() =>
              onProfile?.(r.requester_id)
            }
          >

            @{people[r.requester_id]?.username ||
              "kullanici"}

          </button>

          <button
            disabled={busy}
            onClick={() =>
              answer(r.requester_id, true)
            }
          >

            Onayla

          </button>

          <button
            className="ghost"
            disabled={busy}
            onClick={() =>
              answer(r.requester_id, false)
            }
          >

            Reddet

          </button>

        </article>

      ))}

    </section>

  );

}
