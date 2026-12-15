import React, {
  useEffect,
  useState
} from "react";

import {
  useLocalParticipant
} from "@livekit/components-react";

export default function LiveGuests({
  db,
  user,
  live,
  people = []
}) {

  const host = live.user_id === user.id;

  const {
    localParticipant,
    isMicrophoneEnabled
  } = useLocalParticipant();

  const [rows, setRows] = useState([]);
  const [target, setTarget] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {

    const { data, error } = await db
      .from("social_v8_live_guests")
      .select("user_id,status")
      .eq("live_id", live.id);

    if (error) {

      setNotice(error.message);
      return;

    }

    setRows(data || []);

  }

  useEffect(() => {

    load();

    const timer = setInterval(load, 3000);

    return () => clearInterval(timer);

  }, [db, live.id, user.id]);

  async function request(action, extra = {}) {

    const { data, error } =
      await db.functions.invoke(
        "live-token",
        {
          body: {
            action,
            liveId: live.id,
            ...extra
          }
        }
      );

    if (error) throw error;

    if (data?.error) {

      throw new Error(data.error);

    }

    return data;

  }

  async function run(name, args = {}) {

    if (busy) return;

    setBusy(true);
    setNotice("");

    try {

      if (name === "remove") {

        await request("guest-remove", {
          userId: args.p_user
        });

      } else {

        if (
          name === "social_v8_leave_guest"
        ) {

          await localParticipant
            .setMicrophoneEnabled(false);

        }

        const { error } = await db.rpc(
          name,
          {
            p_live: live.id,
            ...args
          }
        );

        if (error) throw error;

        if (
          name === "social_v8_answer_guest" ||
          name === "social_v8_leave_guest"
        ) {

          await request("guest-microphone");

        }

      }

      await load();

      setNotice("İşlem tamamlandı.");

    } catch (error) {

      setNotice(error.message);

    } finally {

      setBusy(false);

    }

  }

  const own = rows.find(
    row => row.user_id === user.id
  );

  useEffect(() => {

    if (
      !host &&
      own?.status !== "accepted" &&
      isMicrophoneEnabled
    ) {

      localParticipant
        .setMicrophoneEnabled(false)
        .catch(console.error);

    }

  }, [
    host,
    own?.status,
    isMicrophoneEnabled,
    localParticipant
  ]);

  async function toggleMicrophone() {

    if (
      busy ||
      own?.status !== "accepted"
    ) return;

    setBusy(true);

    try {

      if (isMicrophoneEnabled) {

        await localParticipant
          .setMicrophoneEnabled(false);

      } else {

        const result =
          await request("guest-microphone");

        if (!result.allowed) {

          throw new Error(
            "Mikrofon yetkiniz yok."
          );

        }

        await localParticipant
          .setMicrophoneEnabled(true);

      }

    } catch (error) {

      setNotice(error.message);

    } finally {

      setBusy(false);

    }

  }

  return (

    <section className="cs-v8-live-card">

      <h3>🎙 CAN SOCIAL SESLİ KONUK</h3>

      {host ? (

        <>

          <select
            value={target}
            onChange={e =>
              setTarget(e.target.value)
            }
          >

            <option value="">
              Konuk seç
            </option>

            {people
              .filter(p => p.id !== user.id)
              .map(p => (

                <option
                  key={p.id}
                  value={p.id}
                >

                  {p.username}

                </option>

              ))}

          </select>

          <button
            disabled={busy || !target}
            onClick={() =>
              run(
                "social_v8_invite_guest",
                {
                  p_user: target
                }
              )
            }
          >

            Konuk Davet Et

          </button>

          {rows
            .filter(row =>
              ["pending", "accepted"]
                .includes(row.status)
            )
            .map(row => (

              <div key={row.user_id}>

                <strong>

                  {people.find(
                    p => p.id === row.user_id
                  )?.username || row.user_id}

                </strong>

                <p>

                  {row.status === "accepted"
                    ? "🎙 Sesli konuk"
                    : "Davet bekleniyor"}

                </p>

                <button
                  disabled={busy}
                  onClick={() =>
                    run("remove", {
                      p_user: row.user_id
                    })
                  }
                >

                  Konuğu Çıkar

                </button>

              </div>

            ))}

        </>

      ) : own?.status === "pending" ? (

        <>

          <p>
            Yayıncı seni sesli konuk
            olarak davet etti.
          </p>

          <button
            disabled={busy}
            onClick={() =>
              run(
                "social_v8_answer_guest",
                {
                  p_accept: true
                }
              )
            }
          >

            Kabul Et

          </button>

          <button
            disabled={busy}
            onClick={() =>
              run(
                "social_v8_answer_guest",
                {
                  p_accept: false
                }
              )
            }
          >

            Reddet

          </button>

        </>

      ) : own?.status === "accepted" ? (

        <>

          <p>
            🎙 Sesli konuk olarak yayındasın.
          </p>

          <button
            disabled={busy}
            onClick={toggleMicrophone}
          >

            {isMicrophoneEnabled
              ? "🔴 Mikrofonu Kapat"
              : "🟢 Mikrofonu Aç"}

          </button>

          <button
            disabled={busy}
            onClick={() =>
              run("social_v8_leave_guest")
            }
          >

            Konukluktan Ayrıl

          </button>

        </>

      ) : (

        <p>Konuk daveti bulunmuyor.</p>

      )}

      {notice && <p>{notice}</p>}

    </section>

  );

}
