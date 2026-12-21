import RoleBadge from "./RoleBadge.jsx";
import LivePK,{LiveTasks} from "./LivePK.jsx";
import "./V9PK.css";

import React, {
  useState,
  useEffect,
  useRef
} from "react";

import { Track } from "livekit-client";

import {
  LiveKitRoom,
  RoomAudioRenderer,
  VideoTrack,
  StartAudio,
  useTracks,
  useParticipants,
  useLocalParticipant,
  useConnectionState
} from "@livekit/components-react";

import "@livekit/components-styles";
import "./Live.css";
import "./V8Finance.css";
import LiveV8Panel from "./LiveV8Panel.jsx";
import LiveV8Settings from "./LiveV8Settings.jsx";
import LiveBackground from "./LiveBackground.jsx";
import LiveTTS from "./LiveTTS.jsx";
import LiveAudio from "./LiveAudio.jsx";
import AgencyBadge from "./AgencyBadge.jsx";

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

async function liveRequest(db, action, liveId) {

  const result = await db.functions.invoke(
    "v9-live-token",
    {
      body: {
        action,
        liveId
      }
    }
  );

  if (result.error) {

    let message = result.error.message;

    try {
      const body = await result.error.context.json();
      message = body.error || message;
    } catch {}

    throw new Error(message);
  }

  if (result.data?.error) {
    throw new Error(result.data.error);
  }

  return result.data;
}

// CANLI YAYIN GORUNTUSU

function Broadcast({
  live,
  isHost,
  username,
  onLeave,
  busy
}) {

  const tracks = useTracks([
    Track.Source.Camera,
    Track.Source.ScreenShare
  ]);

  const participants = useParticipants();

  const {
    localParticipant,
    isCameraEnabled,
    isMicrophoneEnabled,
    isScreenShareEnabled
  } = useLocalParticipant();

  const connection = useConnectionState();

  const [error, setError] = useState("");
  const [stageBackground,setStageBackground]=useState("default");
  const [cameras,setCameras]=useState([]);
  useEffect(()=>{let active=true;const load=()=>navigator.mediaDevices?.enumerateDevices().then(devices=>{if(active)setCameras(devices.filter(d=>d.kind==="videoinput"&&d.deviceId));}).catch(()=>{});load();navigator.mediaDevices?.addEventListener("devicechange",load);return()=>{active=false;navigator.mediaDevices?.removeEventListener("devicechange",load)}},[isCameraEnabled]);

  const hostTracks = tracks.filter(
    t => t.participant.identity === live.user_id || t.participant.identity === `obs-${live.user_id}`
  );

  const screen = hostTracks.find(
    t => t.source === Track.Source.ScreenShare
  );

  const camera = hostTracks.find(
    t => t.source === Track.Source.Camera
  );

  const obsTrack = hostTracks.find(t => t.participant.identity === `obs-${live.user_id}`);
  const mainTrack = obsTrack || screen || camera;

  const viewerCount = participants.filter(
    p => p.identity !== live.user_id && p.identity !== `obs-${live.user_id}`
  ).length;

  async function changeDevice(type) {

    setError("");

    try {

      if (type === "camera") {

        await localParticipant.setCameraEnabled(
          !isCameraEnabled
        );

      }

      if (type === "microphone") {

        await localParticipant.setMicrophoneEnabled(
          !isMicrophoneEnabled
        );

      }

      if (type === "screen") {

        await localParticipant.setScreenShareEnabled(
          !isScreenShareEnabled
        );

      }

    } catch (e) {

      setError(
        e.message ||
        "Kamera veya mikrofon açılamadı."
      );

    }

  }

  return (

    <div className="cs-live-broadcast">

      <div className="cs-live-stage" style={{background:({galaxy:"radial-gradient(ellipse,#402064,#080811)",neon:"radial-gradient(ellipse,#750b24,#09090e)",dark:"#000"})[stageBackground]}}>

        {mainTrack ? (

          <VideoTrack
            trackRef={mainTrack}
            className="cs-live-video"
          />

        ) : (

          <div className="cs-live-placeholder">

            <div className="cs-live-pulse">●</div>

            <h2>CAN SOCIAL LIVE</h2>

            <p>
              {isHost
                ? "Yayına başlamak için kameranı aç."
                : "Yayıncının görüntüsü bekleniyor."}
            </p>

          </div>

        )}

        {!obsTrack && screen && camera && (

          <VideoTrack
            trackRef={camera}
            className="cs-live-pip"
          />

        )}

        <div className="cs-live-top">

          <span className="cs-live-red">
            ● CANLI
          </span>

          <span className="cs-live-viewers">
            ◉ {viewerCount} izleyici
          </span>

        </div>

        <div className="cs-live-host">

          <strong>@{username}</strong>

          <small>{live.title}</small>

        </div>

      </div>

      {isHost && <><LiveBackground value={stageBackground} onChange={setStageBackground}/>{cameras.length>0&&<label className="cs-v8-live-card">Kamera cihazı<select defaultValue="" onChange={async e=>{try{if(e.target.value)await localParticipant.setCameraEnabled(true,{deviceId:e.target.value});}catch(err){setError(err.message)}}}><option value="">Kamera seç</option>{cameras.map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||`Kamera ${i+1}`}</option>)}</select></label>}</>}
      {isHost && <LiveAudio />}
      <RoomAudioRenderer />

      <StartAudio label="Yayın sesini aç" />

      <small className="cs-live-connection">
        Bağlantı: {
          connection === "connected"
            ? "Bağlandı"
            : connection
        }
      </small>

      {error && (
        <p className="message">{error}</p>
      )}

      <div className="cs-live-controls">

        {isHost && (

          <>

            <button
              className={isCameraEnabled
                ? "cs-live-enabled"
                : "ghost"}
              onClick={() => changeDevice("camera")}
            >
              {isCameraEnabled
                ? "Kamerayı Kapat"
                : "Kamerayı Aç"}
            </button>

            <button
              className={isMicrophoneEnabled
                ? "cs-live-enabled"
                : "ghost"}
              onClick={() =>
                changeDevice("microphone")
              }
            >
              {isMicrophoneEnabled
                ? "Mikrofonu Kapat"
                : "Mikrofonu Aç"}
            </button>

            <button
              className="ghost"
              onClick={() => changeDevice("screen")}
            >
              {isScreenShareEnabled
                ? "Ekran Paylaşımını Durdur"
                : "Ekran Paylaş"}
            </button>

          </>

        )}

        <button
          className="cs-live-end"
          disabled={busy}
          onClick={onLeave}
        >

          {busy
            ? "İşleniyor..."
            : isHost
              ? "Yayını Bitir"
              : "Yayından Çık"}

        </button>

      </div>

    </div>

  );

}

// ANA CANLI YAYIN SISTEMI

export default function Live({
  db,
  user,
  profile,
  logo,
  admin = false,
  onProfile,
  requestedLive
}) {

  const [lives, setLives] = useState([]);
  const [people, setPeople] = useState([]);

  const [title, setTitle] = useState("");
  const [current, setCurrent] = useState(null);
  const [connection, setConnection] =
    useState(null);

  const [comments, setComments] =
    useState([]);

  const [likes, setLikes] =
    useState([]);

  const [comment, setComment] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const chatBox = useRef(null);
  const lock = useRef(false);
  const mounted = useRef(true);

  const currentRef = useRef(null);
  const lastRequested = useRef(null);

  function person(id) {

    if (id === user.id) {
      return profile || {};
    }

    return people.find(
      p => p.id === id
    ) || {};

  }

  async function loadLives() {

    try {

      const rows = check(
        await db.from("social_live")
          .select("*")
          .eq("status", "live")
          .order("created_at", {
            ascending: false
          })
          .limit(50)
      );

      if (!mounted.current) return;

      setLives(rows || []);

      const ids = [
        ...new Set(
          (rows || []).map(l => l.user_id)
        )
      ];

      if (ids.length) {

        const result = await db
          .from("profiles")
          .select("id,username,avatar_url,full_name")
          .in("id", ids);

        if (mounted.current && !result.error) {

          setPeople(old => {

            const map = new Map(
              old.map(p => [p.id, p])
            );

            for (const p of result.data || []) {
              map.set(p.id, p);
            }

            return [...map.values()];

          });

        }

      }

    } catch (e) {

      if (mounted.current) {
        setNotice(e.message);
      }

    } finally {

      if (mounted.current) {
        setLoading(false);
      }

    }

  }

  useEffect(() => {

    mounted.current = true;

    loadLives();

    const timer = setInterval(
      loadLives,
      15000
    );

    return () => {

      mounted.current = false;

      clearInterval(timer);

      const live = currentRef.current;

      if (live?.user_id === user.id) {

        liveRequest(
          db,
          "end",
          live.id
        ).catch(console.error);

      }

    };

  }, [db, user.id]);

  // YORUM VE BEGENI SISTEMI

  useEffect(() => {

    if (!current?.id) return;

    let active = true;

    const liveId = current.id;

    async function loadChat() {

      try {

        const results = await Promise.all([

          db.from("social_live_comments")
            .select("*")
            .eq("live_id", liveId)
            .order("created_at", {
              ascending: false
            })
            .limit(100),

          db.from("social_live_likes")
            .select("user_id")
            .eq("live_id", liveId),

          db.from("social_live")
            .select("status")
            .eq("id", liveId)
            .maybeSingle()

        ]);

        if (!active) return;

        const rows = check(results[0]) || [];

        setComments([...rows].reverse());

        setLikes(check(results[1]) || []);

        if (
          !results[2].error &&
          results[2].data?.status === "ended"
        ) {

          currentRef.current = null;

          setCurrent(null);
          setConnection(null);

          setNotice("Canlı yayın sona erdi.");

          loadLives();

          return;

        }

        const ids = [
          ...new Set(
            rows.map(c => c.user_id)
          )
        ];

        if (ids.length) {

          const profiles = await db
            .from("profiles")
            .select("id,username,avatar_url")
            .in("id", ids);

          if (active && !profiles.error) {

            setPeople(old => {

              const map = new Map(
                old.map(p => [p.id, p])
              );

              for (const p of profiles.data || []) {
                map.set(p.id, p);
              }

              return [...map.values()];

            });

          }

        }

      } catch (e) {

        if (active) {
          setNotice(e.message);
        }

      }

    }

    loadChat();

    const channel = db
      .channel("can-social-live-" + liveId)

      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "social_live_comments",
          filter: "live_id=eq." + liveId
        },
        loadChat
      )

      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "social_live_likes",
          filter: "live_id=eq." + liveId
        },
        loadChat
      )

      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "social_live",
          filter: "id=eq." + liveId
        },
        loadChat
      )

      .subscribe();

    const timer = setInterval(
      loadChat,
      10000
    );

    return () => {

      active = false;

      clearInterval(timer);

      db.removeChannel(channel);

    };

  }, [db, current?.id]);

  useEffect(() => {

    if (chatBox.current) {

      chatBox.current.scrollTop =
        chatBox.current.scrollHeight;

    }

  }, [comments.length]);

  // YAYINA BAGLAN

  async function connectLive(live) {

    const data = await liveRequest(
      db,
      "join",
      live.id
    );

    if (!data?.token || !data?.url) {
      throw new Error(
        "Canlı yayın bağlantısı alınamadı."
      );
    }

    if (!mounted.current) {

      if (live.user_id === user.id) {
        await liveRequest(db, "end", live.id);
      }

      return;

    }

    currentRef.current = live;

    setComments([]);
    setLikes([]);

    setConnection(data);
    setCurrent(live);

  }

  // CANLI YAYIN BASLAT

  async function startLive(e) {

    e.preventDefault();

    if (lock.current) return;

    const text = title.trim();

    if (!text) {
      setNotice("Yayın başlığı yaz.");
      return;
    }

    lock.current = true;
    setBusy(true);
    setNotice("");

    let created = null;

    try {

      const existing = check(
        await db.from("social_live")
          .select("*")
          .eq("user_id", user.id)
          .eq("status", "live")
          .maybeSingle()
      );

      if (existing) {

        await connectLive(existing);

        return;

      }

      created = check(
        await db.from("social_live")
          .insert({
            user_id: user.id,
            title: text.slice(0, 150),
            status: "live"
          })
          .select()
          .single()
      );

      await connectLive(created);

      setTitle("");

      loadLives();

    } catch (e) {

      if (created) {

        try {

          await liveRequest(
            db,
            "end",
            created.id
          );

        } catch {

          await db.from("social_live")
            .update({
              status: "ended",
              ended_at: new Date().toISOString()
            })
            .eq("id", created.id);

        }

      }

      setNotice(e.message);

    } finally {

      lock.current = false;

      if (mounted.current) {
        setBusy(false);
      }

    }

  }

  // CANLI YAYIN IZLE

  async function joinLive(live) {

    if (lock.current) return;

    lock.current = true;
    setBusy(true);
    setNotice("");

    try {

      await connectLive(live);

    } catch (e) {

      setNotice(e.message);

    } finally {

      lock.current = false;
      setBusy(false);

    }

  }

  // YAYINI KAPAT

  async function endLive(live = current) {

    if (!live || lock.current) return;

    if (
      live.user_id !== user.id &&
      !admin
    ) return;

    if (!window.confirm(
      "Canlı yayın sonlandırılsın mı?"
    )) return;

    lock.current = true;
    setBusy(true);
    setNotice("");

    try {

      await liveRequest(
        db,
        "end",
        live.id
      );

      if (current?.id === live.id) {

        currentRef.current = null;

        setCurrent(null);
        setConnection(null);

      }

      setNotice("Canlı yayın sona erdi.");

      await loadLives();

    } catch (e) {

      setNotice(e.message);

    } finally {

      lock.current = false;
      setBusy(false);

    }

  }

  function leaveLive() {

    if (!current) return;

    if (current.user_id === user.id) {

      endLive(current);

    } else {

      currentRef.current = null;

      setCurrent(null);
      setConnection(null);
      setComments([]);
      setLikes([]);

    }

  }

  // CANLI YORUM

  async function sendComment(e) {

    e.preventDefault();

    const text = comment.trim();

    if (!current || !text || lock.current) {
      return;
    }

    lock.current = true;

    try {

      check(
        await db.from("social_live_comments")
          .insert({
            live_id: current.id,
            user_id: user.id,
            body: text.slice(0, 500)
          })
      );

      setComment("");

    } catch (e) {

      setNotice(e.message);

    } finally {

      lock.current = false;

    }

  }

  async function deleteComment(row) {

    try {

      check(
        await db.from("social_live_comments")
          .delete()
          .eq("id", row.id).select("id").single()
      );

      setComments(old =>
        old.filter(c => c.id !== row.id)
      );

    } catch (e) {

      setNotice(e.message);

    }

  }

  // CANLI BEGENI

  const liked = likes.some(
    l => l.user_id === user.id
  );

  async function toggleLike() {

    if (!current || lock.current) return;

    lock.current = true;

    try {

      if (liked) {

        check(
          await db.from("social_live_likes")
            .delete()
            .eq("live_id", current.id)
            .eq("user_id", user.id)
        );

        setLikes(old =>
          old.filter(l => l.user_id !== user.id)
        );

      } else {

        check(
          await db.from("social_live_likes")
            .insert({
              live_id: current.id,
              user_id: user.id
            })
        );

        setLikes(old => [
          ...old.filter(l =>
            l.user_id !== user.id
          ),
          { user_id: user.id }
        ]);

      }

    } catch (e) {

      setNotice(e.message);

    } finally {

      lock.current = false;

    }

  }

  useEffect(() => {
    if (!requestedLive?.id || lastRequested.current === requestedLive.nonce || busy) return;
    lastRequested.current = requestedLive.nonce;
    if (currentRef.current?.id === requestedLive.id) return;
    if (currentRef.current) {
      setNotice("Başka bir yayına geçmeden önce mevcut yayından çıkın. Sonra yayını listeden açabilirsiniz.");
      return;
    }
    let active = true;
    async function openRequested() {
      try {
        const live = check(await db.from("social_live").select("*").eq("id", requestedLive.id).eq("status", "live").maybeSingle());
        if (!active || !mounted.current) return;
        if (!live) { setNotice("Bu yayın artık açık değil veya erişiminiz yok."); return; }
        await joinLive(live);
      } catch (e) { if (active) setNotice(e.message); }
    }
    openRequested();
    return () => { active = false; };
  }, [requestedLive, busy, db]);

  const isHost =
    current?.user_id === user.id;
  const [isModerator,setIsModerator]=useState(false);
  useEffect(()=>{setIsModerator(false);if(!current?.id)return;let active=true;async function refresh(){const {data,error}=await db.rpc("social_v8_is_live_mod",{p_live:current.id});if(active)setIsModerator(!error&&data===true);}refresh();const timer=setInterval(refresh,5000);return()=>{active=false;clearInterval(timer)}},[db,current?.id,user.id]);

  return (

    <section className="cs-live">

      <header className="cs-live-hero">

        <div className="cs-live-brand">

          <img src={logo} alt="CAN SOCIAL" />

          <div>

            <span className="eyebrow">
              CAN SOFTWARE BROADCASTING
            </span>

            <h1>
              CAN SOCIAL <span>LIVE</span>
            </h1>

            <p>
              Anı paylaş. Dünyaya bağlan.
            </p>

          </div>

        </div>

        <span className="cs-live-beta">
          V8.0 BETA
        </span>

      </header>

      {notice && (

        <div className="message">

          {notice}

          <button
            className="plain"
            onClick={() => setNotice("")}
          >
            ×
          </button>

        </div>

      )}

      {current && connection ? (

        <div className="cs-live-room-layout">

          <div className="cs-live-main">

            <LiveKitRoom
              key={current.id}
              serverUrl={connection.url}
              token={connection.token}
              connect={true}
              audio={false}
              video={false}
              onError={error =>
                setNotice(error.message)
              }
              onDisconnected={() => {

                if (currentRef.current) {

                  setNotice(
                    "Yayın bağlantısı kesildi. " +
                    "Yayını bitirebilir veya çıkabilirsin."
                  );

                }

              }}
            >

              <Broadcast
                live={current}
                username={
                  person(current.user_id)
                    .username || "kullanici"
                }
                isHost={isHost}
                busy={busy}
                onLeave={leaveLive}
              />

            <LiveV8Settings key={"settings-"+current.id} db={db} user={user} live={current} people={people} />

            </LiveKitRoom>

            <LivePK key={"pk-"+current.id} db={db} user={user} live={current} lives={lives} getName={id=>person(id).username}/>
            {isHost&&<LiveTasks db={db} user={user} live={current}/>}
            <LiveV8Panel key={current.id} db={db} user={user} live={current} logo={logo} disabled={busy} />
            {isHost && <LiveTTS key={current.id} comments={comments} liveId={current.id} isHost={true} getUsername={id => person(id).username} />}

            <div className="cs-live-summary">

              <div>

                <h2>{current.title}</h2>
                <RoleBadge userId={current.user_id}/><AgencyBadge db={db} userId={current.user_id} viewerId={user.id} compact />

                <small>
                  CAN SOCIAL LIVE
                </small>

              </div>

              <button
                className={
                  liked
                    ? "cs-live-liked"
                    : "ghost"
                }
                onClick={toggleLike}
              >
                {liked ? "♥" : "♡"}
                {" "}{likes.length}
              </button>

            </div>

            {admin && !isHost && (

              <button
                disabled={busy}
                onClick={() => endLive(current)}
              >
                Yönetici Olarak Yayını Kapat
              </button>

            )}

          </div>

          <aside className="cs-live-chat">

            <header>

              <h3>Canlı Sohbet</h3>

              <small>
                Topluluk kurallarına uyunuz.
              </small>

            </header>

            <div
              ref={chatBox}
              className="cs-live-chat-messages"
            >

              {!comments.length && (

                <p className="muted">
                  İlk yorumu sen yaz!
                </p>

              )}

              {comments.map(c => (

                <div
                  className="cs-live-comment"
                  key={c.id}
                >

                  <img
                    src={
                      person(c.user_id).avatar_url ||
                      logo
                    }
                    alt=""
                  />

                  <div className="grow">

                    <strong>
                      @{person(c.user_id)
                        .username || "kullanici"}
                    </strong>

                    <RoleBadge userId={c.user_id}/><AgencyBadge db={db} userId={c.user_id} viewerId={user.id} compact />
                    <p>{c.body}</p>

                  </div>

                  {(isHost ||
                    isModerator ||
                    admin ||
                    c.user_id === user.id) && (

                    <button
                      className="plain"
                      onClick={() =>
                        deleteComment(c)
                      }
                      aria-label="Yorumu sil"
                    >
                      ×
                    </button>

                  )}

                </div>

              ))}

            </div>

            <form
              className="cs-live-chat-form"
              onSubmit={sendComment}
            >

              <input
                value={comment}
                onChange={e =>
                  setComment(e.target.value)
                }
                placeholder="Yorum yaz..."
                maxLength={500}
                required
              />

              <button type="submit">
                Gönder
              </button>

            </form>

          </aside>

        </div>

      ) : (

        <>

          <section className="cs-live-create">

            <span className="cs-live-red">
              ● BROADCAST STUDIO
            </span>

            <h2>Kendi Canlı Yayınını Başlat</h2>

            <p>
              Kamera, mikrofon veya ekran paylaşımı
              ile takipçilerinle buluş.
            </p>

            <form onSubmit={startLive}>

              <input
                value={title}
                onChange={e =>
                  setTitle(e.target.value)
                }
                placeholder="Canlı yayın başlığı"
                maxLength={150}
                required
              />

              <button disabled={busy}>

                {busy
                  ? "Bağlanıyor..."
                  : "● Canlı Yayın Başlat"}

              </button>

            </form>

            <small>
              Beta sürüm · Yayın başına en fazla
              20 katılımcı.
            </small>

          </section>

          <div className="cs-live-list-heading">

            <h2>Şu Anda Canlı</h2>

            <button
              className="ghost"
              onClick={loadLives}
            >
              Yenile
            </button>

          </div>

          {loading && (

            <p>Yayınlar yükleniyor...</p>

          )}

          {!loading && !lives.length && (

            <div className="cs-live-empty">

              <div className="cs-live-pulse">
                ●
              </div>

              <h3>Henüz aktif yayın yok</h3>

              <p>
                İlk canlı yayını sen başlat!
              </p>

            </div>

          )}

          <div className="cs-live-grid">

            {lives.map(live => (

              <article
                className="cs-live-card"
                key={live.id}
              >

                <div className="cs-live-cover">

                  <span className="cs-live-red">
                    ● CANLI
                  </span>

                  <img
                    src={
                      person(live.user_id).avatar_url ||
                      logo
                    }
                    alt="Yayıncı"
                  />

                  <strong>CAN SOCIAL LIVE</strong>

                </div>

                <div className="cs-live-card-info">

                  <h3>{live.title}</h3>
                  <RoleBadge userId={live.user_id}/><AgencyBadge db={db} userId={live.user_id} viewerId={user.id} compact />

                  <button
                    className="plain"
                    onClick={() =>
                      onProfile?.(live.user_id)
                    }
                  >
                    @{person(live.user_id)
                      .username || "kullanici"}
                  </button>

                  <button
                    disabled={busy}
                    onClick={() => joinLive(live)}
                  >

                    {live.user_id === user.id
                      ? "Yayına Dön"
                      : "▶ Yayını İzle"}

                  </button>

                  {(admin ||
                    live.user_id === user.id) && (

                    <button
                      className="ghost"
                      disabled={busy}
                      onClick={() => endLive(live)}
                    >
                      Yayını Sonlandır
                    </button>

                  )}

                </div>

              </article>

            ))}

          </div>

        </>

      )}

    </section>

  );

}
