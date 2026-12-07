
import React, {
  useState,
  useEffect,
  useRef
} from "react";

import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";

import Admin from "./Admin.jsx";
import Music from "./Music.jsx";
import Explore from "./Explore.jsx";

import logo from "../Uluyan Kurt ve Kızıl Dünya Logo.png";
import "./style.css";

const db = createClient(
  "https://ljxntffslaiktvowfrhy.supabase.co",
  "sb_publishable_ocK6GDjELMi0f6qD0NrpVQ_ZkkmURzf"
);

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function Badge({ verified }) {
  if (!verified) return null;

  return (
    <svg
      className="verified"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      aria-label="Doğrulanmış hesap"
    >
      <path
        fill="#3897E9"
        d="M12 0L15 3L19 2L20 6L24 9L22 12L24 16L20 19L19 23L15 22L12 24L9 22L5 23L4 19L0 16L2 12L0 9L4 6L5 2L9 3Z"
      />
      <path
        d="M6 12L10 16L18 8"
        stroke="white"
        strokeWidth="2.8"
        fill="none"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Avatar({ person, size = 44 }) {
  return (
    <img
      className="avatar"
      src={safeUrl(person?.avatar_url) || logo}
      width={size}
      height={size}
      alt="Profil"
      onError={e => {
        e.currentTarget.onerror = null;
        e.currentTarget.src = logo;
      }}
    />
  );
}

function Name({ person }) {
  return (
    <strong>
      @{person?.username || "kullanici"}
      <Badge verified={person?.verified} />
    </strong>
  );
}

async function signed(bucket, path, seconds = 3600) {
  if (!path) return null;

  const result = await db.storage
    .from(bucket)
    .createSignedUrl(path, seconds);

  return result.data?.signedUrl || null;
}

async function uploadMedia(file, userId) {
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/webm": "webm"
  };

  if (!extensions[file.type]) {
    throw new Error("Desteklenmeyen dosya türü.");
  }

  if (file.size > 20971520) {
    throw new Error("Dosya en fazla 20 MB olabilir.");
  }

  const path =
    userId + "/" +
    crypto.randomUUID() + "." +
    extensions[file.type];

  check(
    await db.storage
      .from("social-media")
      .upload(path, file, {
        contentType: file.type
      })
  );

  return path;
}

async function preparePost(post, song = null) {
  let seconds = 3600;

  if (post.kind === "story") {
    seconds = Math.max(
      1,
      Math.min(
        3600,
        Math.floor(
          (new Date(post.expires_at).getTime() -
            Date.now()) / 1000
        )
      )
    );
  }

  let musicUrl = null;

  if (post.music_id) {

    if (!song) {
      const result = await db
        .from("social_music")
        .select("*")
        .eq("id", post.music_id)
        .maybeSingle();

      song = result.data;
    }

    if (song?.published !== false) {
      musicUrl = await signed(
        "music-library",
        song?.audio_path,
        seconds
      );
    }

  } else if (
    post.external_music_source === "openverse" &&
    ["cc0", "pdm"].includes(
      post.external_music_license
    )
  ) {

    musicUrl = safeUrl(
      post.external_music_url
    );

  } else if (post.music_path) {

    musicUrl = await signed(
      "social-media",
      post.music_path,
      seconds
    );
  }

  return {
    ...post,
    song,
    musicUrl,
    mediaUrl: await signed(
      "social-media",
      post.media_path,
      seconds
    )
  };
}

/* MUZIK OYNATICISI */

function MusicPlayer({
  post,
  autoPlay = false,
  videoRef
}) {

  const audioRef = useRef(null);
  const [blocked, setBlocked] = useState(false);

  const start = Math.max(
    0,
    Number(post.music_start) || 0
  );

  const duration = Math.min(
    60,
    Math.max(
      1,
      Number(post.music_duration) || 30
    )
  );

  const clipped = Boolean(post.music_id);

  useEffect(() => {

    const audio = audioRef.current;

    if (!audio || !post.musicUrl) return;

    let cancelled = false;

    function initialize() {

      if (clipped) {
        audio.currentTime = start;
      }

      if (autoPlay && !videoRef?.current) {
        audio.play().catch(() => {
          if (!cancelled) setBlocked(true);
        });
      }
    }

    function timeUpdate() {

      if (
        clipped &&
        audio.currentTime >= start + duration
      ) {

        if (
          autoPlay ||
          (
            videoRef?.current &&
            !videoRef.current.paused
          )
        ) {
          audio.currentTime = start;
        } else {
          audio.pause();
          audio.currentTime = start;
        }
      }
    }

    function videoPlay() {

      if (clipped) {
        audio.currentTime =
          start +
          (
            (videoRef.current?.currentTime || 0)
            % duration
          );
      }

      audio.play().catch(() => {
        if (!cancelled) setBlocked(true);
      });
    }

    function videoPause() {
      audio.pause();
    }

    function videoSeek() {
      if (
        clipped &&
        Number.isFinite(audio.duration)
      ) {
        audio.currentTime =
          start +
          (
            (videoRef.current?.currentTime || 0)
            % duration
          );
      }
    }

    const video = videoRef?.current;

    audio.addEventListener(
      "loadedmetadata",
      initialize
    );

    audio.addEventListener(
      "timeupdate",
      timeUpdate
    );

    if (video) {

      video.addEventListener(
        "play", videoPlay
      );

      video.addEventListener(
        "pause", videoPause
      );

      video.addEventListener(
        "ended", videoPause
      );

      video.addEventListener(
        "seeked", videoSeek
      );
    }

    if (audio.readyState >= 1) {
      initialize();
    }

    if (video && !video.paused) {
      videoPlay();
    }

    return () => {

      cancelled = true;

      audio.pause();

      audio.removeEventListener(
        "loadedmetadata",
        initialize
      );

      audio.removeEventListener(
        "timeupdate",
        timeUpdate
      );

      if (video) {

        video.removeEventListener(
          "play", videoPlay
        );

        video.removeEventListener(
          "pause", videoPause
        );

        video.removeEventListener(
          "ended", videoPause
        );

        video.removeEventListener(
          "seeked", videoSeek
        );
      }
    };

  }, [
    post.musicUrl,
    start,
    duration,
    autoPlay,
    clipped,
    videoRef
  ]);

  if (!post.musicUrl) return null;

  return (
    <div className="music-player">

      <div className="music-info">

        <div className="music-disc">
          ♫
        </div>

        <div className="grow">

          <strong>
            {
              post.song?.title ||
              post.external_music_title ||
              "Gönderi müziği"
            }
          </strong>

          <small>
            {
              post.song?.artist ||
              post.external_music_artist ||
              ""
            }
          </small>

          {clipped && (
            <small>
              {duration} saniyelik müzik
            </small>
          )}

        </div>

      </div>

      <audio
        ref={audioRef}
        src={post.musicUrl}
        controls
        preload="metadata"
        onPlay={() => {

          setBlocked(false);

          const audio = audioRef.current;

          if (
            clipped &&
            (
              audio.currentTime < start ||
              audio.currentTime >= start + duration
            )
          ) {
            audio.currentTime = start;
          }

        }}
      />

      {blocked && (
        <button
          className="ghost"
          onClick={() => {
            audioRef.current?.play()
              .then(() => setBlocked(false))
              .catch(() => setBlocked(true));
          }}
        >
          ♫ Müziği Başlat
        </button>
      )}

      {safeUrl(post.external_music_link) && (
        <a
          href={safeUrl(post.external_music_link)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Müzik kaynağı
        </a>
      )}

    </div>
  );
}

/* FOTOĞRAF VE VIDEO */

function Media({ post, active = false }) {

  const videoRef = useRef(null);

  useEffect(() => {

    const video = videoRef.current;

    if (!video) return;

    if (
      post.kind === "reel" &&
      typeof IntersectionObserver !== "undefined"
    ) {

      const observer = new IntersectionObserver(
        entries => {

          for (const entry of entries) {

            if (
              entry.isIntersecting &&
              entry.intersectionRatio >= 0.75
            ) {
              video.play().catch(() => {});
            } else {
              video.pause();
            }

          }

        },
        { threshold: [0, 0.75, 1] }
      );

      observer.observe(video);

      return () => {
        observer.disconnect();
        video.pause();
      };

    }

  }, [post.kind, post.mediaUrl]);

  return (
    <>

      {post.mediaUrl && (

        post.media_type === "video" ? (

          <video
            ref={videoRef}
            className="media"
            src={post.mediaUrl}
            controls
            playsInline
            preload="metadata"
            muted={Boolean(post.musicUrl)}
            autoPlay={active}
            loop={post.kind === "reel"}
          />

        ) : (

          <img
            className="media"
            src={post.mediaUrl}
            alt="Paylaşım"
            loading="lazy"
          />

        )

      )}

      {post.musicUrl && (

        <MusicPlayer
          key={post.id}
          post={post}
          autoPlay={active}
          videoRef={
            post.media_type === "video"
              ? videoRef : undefined
          }
        />

      )}

      {/^[A-Za-z0-9_-]{11}$/.test(
        post.youtube_id || ""
      ) && (

        <iframe
          className="youtube-player"
          src={
            "https://www.youtube-nocookie.com/embed/" +
            post.youtube_id
          }
          title="YouTube müzik videosu"
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />

      )}

    </>
  );
}

/* GONDERI KARTI */

function PostCard({
  post,
  person,
  user,
  likes,
  comments,
  saved,
  admin,
  onLike,
  onComment,
  onDelete,
  onSave,
  onReport,
  onProfile
}) {

  const [showComments, setShowComments] =
    useState(false);

  const [menu, setMenu] = useState(false);

  const liked = likes.some(l =>
    l.post_id === post.id &&
    l.user_id === user.id
  );

  const isSaved = saved.some(s =>
    s.post_id === post.id
  );

  const postComments = comments.filter(c =>
    c.post_id === post.id
  );

  return (
    <article className="card post">

      <div className="post-header">

        <button
          className="plain"
          onClick={() => onProfile(post.user_id)}
        >
          <Avatar person={person(post.user_id)} />
        </button>

        <div className="grow">

          <button
            className="plain"
            onClick={() => onProfile(post.user_id)}
          >
            <Name person={person(post.user_id)} />
          </button>

          {post.song && (
            <small className="block">
              ♫ {post.song.artist} — {post.song.title}
            </small>
          )}

        </div>

        <button
          className="ghost"
          onClick={() => setMenu(!menu)}
          aria-label="Gönderi seçenekleri"
        >
          ⋯
        </button>

      </div>

      {menu && (

        <div className="post-menu">

          {(post.user_id === user.id || admin) && (
            <button onClick={() => {
              setMenu(false);
              onDelete(post);
            }}>
              İçeriği Sil
            </button>
          )}

          {post.user_id !== user.id && (
            <button
              className="ghost"
              onClick={() => {
                setMenu(false);
                onReport(post.id);
              }}
            >
              Şikâyet Et
            </button>
          )}

          <button
            className="ghost"
            onClick={() => setMenu(false)}
          >
            Kapat
          </button>

        </div>

      )}

      <Media post={post} />

      <div className="post-actions">

        <button
          className={liked ? "liked" : "plain"}
          onClick={() => onLike(post.id)}
          aria-label="Beğen"
        >
          {liked ? "♥" : "♡"}
        </button>

        <button
          className="plain"
          onClick={() =>
            setShowComments(!showComments)
          }
        >
          ♧
        </button>

        <button
          className="plain push"
          onClick={() => onSave(post.id)}
        >
          {isSaved ? "▣" : "▢"}
        </button>

      </div>

      <strong>
        {
          likes.filter(l =>
            l.post_id === post.id
          ).length
        } beğenme
      </strong>

      <p className="post-caption">
        <Name person={person(post.user_id)} />
        {" "}{post.body}
      </p>

      <button
        className="plain muted"
        onClick={() =>
          setShowComments(!showComments)
        }
      >
        {postComments.length} yorumu
        {showComments ? " gizle" : " gör"}
      </button>

      {showComments && (

        <div className="comments">

          {postComments.map(c => (

            <div className="comment" key={c.id}>

              <Avatar
                person={person(c.user_id)}
                size={30}
              />

              <div>

                <Name person={person(c.user_id)} />

                <p>{c.body}</p>

              </div>

            </div>

          ))}

        </div>

      )}

      <small className="block">
        {
          new Date(post.created_at)
            .toLocaleString("tr-TR")
        }
      </small>

      <form
        className="inline"
        onSubmit={async e => {

          e.preventDefault();

          const form = e.currentTarget;

          const text =
            new FormData(form).get("comment");

          if (await onComment(post.id, text)) {
            form.reset();
            setShowComments(true);
          }

        }}
      >

        <input
          name="comment"
          maxLength={1000}
          placeholder="Yorum yaz..."
          required
        />

        <button>Gönder</button>

      </form>

    </article>
  );
}

/* ANA SOSYAL MEDYA SISTEMI */

function Social({
  user,
  profile,
  page,
  setPage,
  admin,
  onEdit
}) {

  const [posts, setPosts] = useState([]);
  const [people, setPeople] = useState([]);
  const [likes, setLikes] = useState([]);
  const [comments, setComments] = useState([]);
  const [follows, setFollows] = useState([]);
  const [saved, setSaved] = useState([]);
  const [messages, setMessages] = useState([]);
  const [announcements, setAnnouncements] =
    useState([]);

  const [target, setTarget] = useState(null);
  const [viewProfile, setViewProfile] =
    useState(null);

  const [openedPost, setOpenedPost] =
    useState(null);

  const [story, setStory] = useState(null);
  const [viewers, setViewers] = useState([]);
  const [kind, setKind] = useState("post");

  const [musicOpen, setMusicOpen] =
    useState(false);

  const [selectedMusic, setSelectedMusic] =
    useState(null);

  const [chat, setChat] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const [now, setNow] =
    useState(Date.now());

  const [feedMode, setFeedMode] =
    useState("all");

  const [profileTab, setProfileTab] =
    useState("all");

  const [preview, setPreview] =
    useState(null);

  const [previewType, setPreviewType] =
    useState("");

  const loadId = useRef(0);

  function person(id) {

    return people.find(p => p.id === id) ||
      (id === user.id ? profile : {});

  }

  async function run(fn) {

    try {

      setNotice("");

      await fn();

      return true;

    } catch (e) {

      setNotice(
        e.message || "Bir hata oluştu."
      );

      return false;

    }

  }

  async function load() {

    const current = ++loadId.current;

    try {

      const results = await Promise.all([

        db.from("social_posts")
          .select("*")
          .order("created_at", {
            ascending: false
          })
          .limit(200),

        db.from("profiles")
          .select("*")
          .limit(1000),

        db.from("social_status")
          .select("user_id,verified"),

        db.from("social_likes")
          .select("*"),

        db.from("social_comments")
          .select("*")
          .order("created_at"),

        db.from("social_follows")
          .select("*"),

        db.from("social_saved")
          .select("*")
          .eq("user_id", user.id),

        db.from("social_announcements")
          .select("*")
          .order("created_at", {
            ascending: false
          })
          .limit(5)

      ]);

      if (current !== loadId.current) return;

      const errors = results
        .filter(r => r.error)
        .map(r => r.error.message);

      const rows = results[0].data || [];
      const profiles = results[1].data || [];
      const status = results[2].data || [];

      const songIds = [...new Set(
        rows.map(p => p.music_id).filter(Boolean)
      )];

      const musicMap = {};

      if (songIds.length) {

        const result = await db
          .from("social_music")
          .select("*")
          .in("id", songIds);

        for (const song of result.data || []) {
          musicMap[song.id] = song;
        }

      }

      const prepared = await Promise.all(
        rows.map(p =>
          preparePost(
            p,
            musicMap[p.music_id] || null
          )
        )
      );

      if (current !== loadId.current) return;

      if (!results[0].error) {
        setPosts(prepared);
      }

      if (!results[1].error) {

        setPeople(
          profiles.map(p => ({
            ...p,
            verified: status.some(s =>
              s.user_id === p.id &&
              s.verified
            )
          }))
        );

      }

      if (!results[3].error) {
        setLikes(results[3].data || []);
      }

      if (!results[4].error) {
        setComments(results[4].data || []);
      }

      if (!results[5].error) {
        setFollows(results[5].data || []);
      }

      if (!results[6].error) {
        setSaved(results[6].data || []);
      }

      if (!results[7].error) {
        setAnnouncements(results[7].data || []);
      }

      if (errors.length) {
        setNotice(errors.join(" | "));
      }

    } catch (e) {

      if (current === loadId.current) {
        setNotice(e.message);
      }

    } finally {

      if (current === loadId.current) {
        setLoading(false);
      }

    }

  }

  useEffect(() => {

    load();

    const clock = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    const refresh = setInterval(
      load, 60000
    );

    return () => {

      loadId.current++;

      clearInterval(clock);
      clearInterval(refresh);

    };

  }, []);

  useEffect(() => {

    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };

  }, [preview]);

  function create(type) {

    setKind(type);
    setSelectedMusic(null);
    setPreview(null);
    setPreviewType("");
    setPage("create");

  }

  function previewFile(e) {

    const file = e.target.files?.[0];

    if (!file) {
      setPreview(null);
      return;
    }

    setPreview(
      URL.createObjectURL(file)
    );

    setPreviewType(
      file.type.startsWith("video/")
        ? "video" : "image"
    );

  }

  async function publish(e) {

    e.preventDefault();

    if (busy) return;

    const form = e.currentTarget;
    const data = new FormData(form);

    const file = data.get("media");

    const body = String(
      data.get("body") || ""
    ).trim();

    let path = null;
    let inserted = false;

    setBusy(true);
    setNotice("");

    try {

      if (!body && !file?.size && !selectedMusic) {
        throw new Error("Bir içerik eklemelisin.");
      }

      if (
        kind !== "post" &&
        !file?.size
      ) {
        throw new Error("Fotoğraf veya video gerekli.");
      }

      if (
        kind === "reel" &&
        !file?.type.startsWith("video/")
      ) {
        throw new Error("Reels için video seç.");
      }

      if (file?.size) {

        path = await uploadMedia(
          file,
          user.id
        );

      }

      const library =
        selectedMusic?.type === "library";

      const external =
        selectedMusic?.type === "openverse";

      if (
        external &&
        (
          !safeUrl(selectedMusic.url) ||
          !["cc0","pdm"].includes(
            selectedMusic.license
          )
        )
      ) {
        throw new Error("Geçersiz müzik kaynağı.");
      }

      const youtube =
        selectedMusic?.type === "youtube"
          ? selectedMusic.videoId : null;

      check(
        await db
          .from("social_posts")
          .insert({

            user_id: user.id,

            body: body || (
              kind === "story" ? "Hikâye" :
              kind === "reel" ? "Reels" :
              "Yeni paylaşım"
            ),

            kind,

            media_path: path,

            media_type: path
              ? file.type.startsWith("video/")
                ? "video"
                : "image"
              : null,

            music_id: library
              ? selectedMusic.id
              : null,

            music_start: library
              ? selectedMusic.start
              : 0,

            music_duration: library
              ? selectedMusic.duration
              : 30,

            music_path: null,

            youtube_id: youtube,

            external_music_source: external
              ? "openverse" : null,

            external_music_url: external
              ? selectedMusic.url : null,

            external_music_title: external
              ? selectedMusic.title : null,

            external_music_artist: external
              ? selectedMusic.artist : null,

            external_music_license: external
              ? selectedMusic.license : null,

            external_music_link: external
              ? selectedMusic.link : null

          })
      );

      inserted = true;

      form.reset();

      setPreview(null);
      setSelectedMusic(null);

      setPage(
        kind === "story" ? "stories" :
        kind === "reel" ? "reels" :
        "home"
      );

      setNotice("Paylaşım yayınlandı.");

      await load();

    } catch (e) {

      if (!inserted && path) {

        await db.storage
          .from("social-media")
          .remove([path]);

      }

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }

  async function deletePost(post) {

    if (
      !confirm(
        "Bu içerik kalıcı olarak silinsin mi?"
      )
    ) return;

    await run(async () => {

      const deleted = check(

        await db.from("social_posts")
          .delete()
          .eq("id", post.id)
          .select("id")
          .maybeSingle()

      );

      if (!deleted) {
        throw new Error(
          "Silme yetkiniz yok veya içerik bulunamadı."
        );
      }

      setPosts(old =>
        old.filter(p => p.id !== post.id)
      );

      setStory(null);
      setOpenedPost(null);

      const paths = [
        post.media_path,
        post.music_path
      ].filter(Boolean);

      if (paths.length) {

        const result = await db.storage
          .from("social-media")
          .remove([...new Set(paths)]);

        if (result.error) {
          throw new Error(
            "İçerik silindi, medya temizlenemedi: " +
            result.error.message
          );
        }

      }

      await load();

      setNotice("İçerik başarıyla silindi.");

    });

  }

  async function like(id) {

    await run(async () => {

      const exists = likes.some(l =>
        l.post_id === id &&
        l.user_id === user.id
      );

      if (exists) {

        check(
          await db.from("social_likes")
            .delete()
            .eq("post_id", id)
            .eq("user_id", user.id)
        );

        setLikes(old =>
          old.filter(l =>
            !(
              l.post_id === id &&
              l.user_id === user.id
            )
          )
        );

      } else {

        check(
          await db.from("social_likes")
            .insert({
              user_id: user.id,
              post_id: id
            })
        );

        setLikes(old => [
          ...old,
          {
            user_id: user.id,
            post_id: id
          }
        ]);

      }

    });

  }

  async function save(id) {

    await run(async () => {

      if (saved.some(s => s.post_id === id)) {

        check(
          await db.from("social_saved")
            .delete()
            .eq("user_id", user.id)
            .eq("post_id", id)
        );

        setSaved(old =>
          old.filter(s => s.post_id !== id)
        );

      } else {

        check(
          await db.from("social_saved")
            .insert({
              user_id: user.id,
              post_id: id
            })
        );

        setSaved(old => [
          ...old,
          {
            user_id: user.id,
            post_id: id
          }
        ]);

      }

    });

  }

  async function comment(id, text) {

    if (!text?.trim()) return false;

    return run(async () => {

      const row = check(
        await db.from("social_comments")
          .insert({
            user_id: user.id,
            post_id: id,
            body: text.trim()
          })
          .select()
          .single()
      );

      setComments(old => [...old, row]);

    });

  }

  async function follow(id) {

    if (id === user.id) return;

    await run(async () => {

      const exists = follows.some(f =>
        f.follower_id === user.id &&
        f.following_id === id
      );

      if (exists) {

        check(
          await db.from("social_follows")
            .delete()
            .eq("follower_id", user.id)
            .eq("following_id", id)
        );

        setFollows(old =>
          old.filter(f =>
            !(
              f.follower_id === user.id &&
              f.following_id === id
            )
          )
        );

      } else {

        check(
          await db.from("social_follows")
            .insert({
              follower_id: user.id,
              following_id: id
            })
        );

        setFollows(old => [
          ...old,
          {
            follower_id: user.id,
            following_id: id
          }
        ]);

      }

    });

  }

  async function report(id) {

    const reason = prompt(
      "Şikâyet nedenini yaz:"
    );

    if (!reason?.trim()) return;

    await run(async () => {

      check(
        await db.from("social_reports")
          .insert({
            reporter: user.id,
            post_id: id,
            reason: reason.trim().slice(0, 500)
          })
      );

      setNotice(
        "Şikâyet yöneticilere gönderildi."
      );

    });

  }

  async function openStory(post) {

    setStory(post);
    setViewers([]);

    await run(async () => {

      if (post.user_id !== user.id) {

        const result = await db
          .from("social_views")
          .insert({
            user_id: user.id,
            post_id: post.id
          });

        if (
          result.error &&
          result.error.code !== "23505"
        ) {
          throw result.error;
        }

      } else {

        setViewers(
          check(
            await db.from("social_views")
              .select("*")
              .eq("post_id", post.id)
          )
        );

      }

    });

  }

  async function loadMessages() {

    const rows = check(

      await db.from("social_messages")
        .select("*")
        .or(
          "sender_id.eq." + user.id +
          ",receiver_id.eq." + user.id
        )
        .order("created_at", {
          ascending: false
        })
        .limit(500)

    );

    setMessages([...rows].reverse());

    if (target) {

      check(
        await db.from("social_messages")
          .update({
            read_at: new Date().toISOString()
          })
          .eq("receiver_id", user.id)
          .eq("sender_id", target)
          .is("read_at", null)
      );

    }

  }

  useEffect(() => {

    if (page !== "messages") return;

    const refresh = () =>
      loadMessages().catch(e =>
        setNotice(e.message)
      );

    refresh();

    const timer = setInterval(
      refresh,
      2500
    );

    return () => clearInterval(timer);

  }, [page, target]);

  async function send(e) {

    e.preventDefault();

    if (!target || !chat.trim() || busy) return;

    setBusy(true);

    await run(async () => {

      check(
        await db.from("social_messages")
          .insert({
            sender_id: user.id,
            receiver_id: target,
            message: chat.trim()
          })
      );

      setChat("");

      await loadMessages();

    });

    setBusy(false);

  }

  function openProfile(id) {

    setOpenedPost(null);
    setViewProfile(id);
    setProfileTab("all");
    setPage("profile-view");

  }

  function openChat(id) {

    setTarget(id);
    setPage("messages");

  }

  const stories = posts.filter(p =>
    p.kind === "story" &&
    new Date(p.expires_at).getTime() > now
  );

  const normal = posts.filter(p =>
    !p.kind || p.kind === "post"
  );

  const reels = posts.filter(p =>
    p.kind === "reel"
  );

  const following = new Set(
    follows.filter(f =>
      f.follower_id === user.id
    ).map(f => f.following_id)
  );

  const feedPosts = feedMode === "following"
    ? normal.filter(p =>
        following.has(p.user_id) ||
        p.user_id === user.id
      )
    : normal;

  const profileId =
    page === "profile"
      ? user.id
      : viewProfile;

  function renderPost(post) {

    return (

      <PostCard
        key={post.id}
        post={post}
        person={person}
        user={user}
        likes={likes}
        comments={comments}
        saved={saved}
        admin={admin}
        onLike={like}
        onComment={comment}
        onDelete={deletePost}
        onSave={save}
        onReport={report}
        onProfile={openProfile}
      />

    );

  }

  const storyBar = (

    <div className="story-bar">

      <button
        className="story-item"
        onClick={() => create("story")}
      >

        <div className="story-add">+</div>

        <small>Hikâye ekle</small>

      </button>

      {stories.map(s => (

        <button
          className="story-item"
          key={s.id}
          onClick={() => openStory(s)}
        >

          <Avatar
            person={person(s.user_id)}
            size={72}
          />

          <small>

            {person(s.user_id).username}

            <Badge
              verified={person(s.user_id).verified}
            />

          </small>

        </button>

      ))}

    </div>

  );

  return (

    <div className="feed">

      {notice && (

        <div className="message">

          <span>{notice}</span>

          <button
            className="plain"
            onClick={() => setNotice("")}
          >
            ×
          </button>

        </div>

      )}

      {loading && (
        <p className="muted">
          İçerikler yükleniyor...
        </p>
      )}

      {/* ANA SAYFA */}

      {page === "home" && (

        <>

          {storyBar}

          {announcements.map(a => (

            <section
              className="card announcement"
              key={a.id}
            >

              <strong>CAN SOCIAL DUYURU</strong>

              <p>{a.body}</p>

            </section>

          ))}

          <div className="feed-tabs">

            <button
              className={
                feedMode === "all" ? "" : "ghost"
              }
              onClick={() => setFeedMode("all")}
            >
              Senin İçin
            </button>

            <button
              className={
                feedMode === "following"
                  ? "" : "ghost"
              }
              onClick={() =>
                setFeedMode("following")
              }
            >
              Takip Edilenler
            </button>

          </div>

          {feedPosts.map(renderPost)}

          {!loading && !feedPosts.length && (
            <section className="card empty">
              <h3>Henüz gönderi yok</h3>
              <button onClick={() => create("post")}>
                İlk Gönderini Paylaş
              </button>
            </section>
          )}

        </>

      )}

      {/* KESFET */}

      {page === "search" && (

        <Explore
          db={db}
          user={user}
          logo={logo}
          onProfile={openProfile}
          onPost={p =>
            run(async () => {
              setOpenedPost(await preparePost(p));
            })
          }
        />

      )}

      {/* MUZIK KUTUPHANESI */}

      {page === "music" && (

        <Music
          onSelect={song => {

            setSelectedMusic(song);
            setKind("post");
            setPreview(null);
            setPage("create");

          }}
        />

      )}

      {/* PAYLASIM OLUSTURMA */}

      {page === "create" && (

        <section className="card create-card">

          <h2>Yeni Paylaşım</h2>

          <form onSubmit={publish}>

            <label>

              Paylaşım türü

              <select
                value={kind}
                onChange={e =>
                  setKind(e.target.value)
                }
              >

                <option value="post">Gönderi</option>

                <option value="story">
                  Hikâye
                </option>

                <option value="reel">Reels</option>

              </select>

            </label>

            <label className="upload-box">

              <span className="upload-icon">＋</span>

              Fotoğraf veya video seç

              <input
                type="file"
                name="media"
                accept={
                  kind === "reel"
                    ? "video/mp4,video/webm"
                    : "image/jpeg,image/png,image/webp,video/mp4,video/webm"
                }
                onChange={previewFile}
              />

            </label>

            {preview && (

              previewType === "video" ? (

                <video
                  className="media"
                  src={preview}
                  controls
                  playsInline
                />

              ) : (

                <img
                  className="media"
                  src={preview}
                  alt="Önizleme"
                />

              )

            )}

            <textarea
              name="body"
              maxLength={2000}
              placeholder="Bir açıklama yaz..."
            />

            <button
              type="button"
              onClick={() => setMusicOpen(true)}
            >
              ♫ Müzik Ekle
            </button>

            {selectedMusic && (

              <div className="song selected-song">

                <div className="song-cover">
                  ♫
                </div>

                <div className="grow">

                  <strong>
                    {
                      selectedMusic.title ||
                      "YouTube videosu"
                    }
                  </strong>

                  <small>
                    {selectedMusic.artist || ""}
                  </small>

                  {selectedMusic.type === "library" && (
                    <small>
                      {selectedMusic.duration} saniye
                      {" · "}
                      Başlangıç: {selectedMusic.start} sn
                    </small>
                  )}

                </div>

                <button
                  type="button"
                  className="ghost"
                  onClick={() =>
                    setSelectedMusic(null)
                  }
                >
                  Kaldır
                </button>

              </div>

            )}

            <button disabled={busy}>

              {
                busy ? "Yükleniyor..." :
                kind === "story" ? "Hikâyeyi Paylaş" :
                kind === "reel" ? "Reels Paylaş" :
                "Gönderiyi Paylaş"
              }

            </button>

          </form>

        </section>

      )}

      {/* HIKAYELER */}

      {page === "stories" && (

        <>

          <section className="card">

            <h2>Hikâyeler</h2>

            {storyBar}

            <p>
              Hikâyeler 24 saat boyunca görünür.
            </p>

          </section>

          {stories.map(s => (

            <button
              className="story-list-item"
              key={s.id}
              onClick={() => openStory(s)}
            >

              <Avatar person={person(s.user_id)} />

              <Name person={person(s.user_id)} />

              <small className="push">
                Hikâyeyi Gör
              </small>

            </button>

          ))}

        </>

      )}

      {/* REELS */}

      {page === "reels" && (

        <>

          <div className="card heading">

            <h2>Reels</h2>

            <button onClick={() => create("reel")}>
              + Reels
            </button>

          </div>

          <div className="reels">

            {reels.map(renderPost)}

            {!reels.length && (
              <section className="card empty">
                Henüz Reels videosu yok.
              </section>
            )}

          </div>

        </>

      )}

      {/* KAYDEDILENLER */}

      {page === "saved" && (

        <>

          <h2>Kaydedilenler</h2>

          {posts.filter(p =>
            saved.some(s => s.post_id === p.id)
          ).map(renderPost)}

          {!saved.length && (
            <section className="card empty">
              Kaydedilen gönderi bulunmuyor.
            </section>
          )}

        </>

      )}

      {/* PROFIL */}

      {["profile","profile-view"].includes(page) &&
        profileId && (

        <>

          <section className="card profile-view">

            <div className="profile-top">

              <Avatar
                person={person(profileId)}
                size={115}
              />

              <div className="grow">

                <h2>
                  <Name person={person(profileId)} />
                </h2>

                <div className="profile-counts">

                  <span>

                    <b>
                      {posts.filter(p =>
                        p.user_id === profileId &&
                        p.kind !== "story"
                      ).length}
                    </b>

                    Gönderi

                  </span>

                  <span>

                    <b>
                      {follows.filter(f =>
                        f.following_id === profileId
                      ).length}
                    </b>

                    Takipçi

                  </span>

                  <span>

                    <b>
                      {follows.filter(f =>
                        f.follower_id === profileId
                      ).length}
                    </b>

                    Takip

                  </span>

                </div>

              </div>

            </div>

            <h3>{person(profileId).full_name}</h3>

            <p>{person(profileId).bio}</p>

            {safeUrl(person(profileId).website) && (

              <a
                href={safeUrl(person(profileId).website)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {person(profileId).website}
              </a>

            )}

            {profileId === user.id ? (

              <button
                className="profile-edit"
                onClick={onEdit}
              >
                Profili Düzenle
              </button>

            ) : (

              <div className="actions">

                <button
                  onClick={() => follow(profileId)}
                >

                  {
                    following.has(profileId)
                      ? "Takibi Bırak"
                      : "Takip Et"
                  }

                </button>

                <button
                  className="ghost"
                  onClick={() => openChat(profileId)}
                >
                  Mesaj Gönder
                </button>

              </div>

            )}

          </section>

          <div className="profile-tabs">

            {[
              ["all","Tümü"],
              ["post","Gönderiler"],
              ["reel","Reels"]
            ].map(([id,label]) => (

              <button
                key={id}
                className={
                  profileTab === id ? "" : "ghost"
                }
                onClick={() => setProfileTab(id)}
              >
                {label}
              </button>

            ))}

          </div>

          <div className="explore-grid">

            {posts.filter(p =>

              p.user_id === profileId &&
              p.kind !== "story" &&
              (
                profileTab === "all" ||
                p.kind === profileTab
              )

            ).map(p => (

              <button
                className="explore-tile"
                key={p.id}
                onClick={() => setOpenedPost(p)}
              >

                {p.mediaUrl ? (

                  p.media_type === "video" ? (

                    <video
                      src={p.mediaUrl}
                      muted
                      playsInline
                      preload="metadata"
                    />

                  ) : (

                    <img
                      src={p.mediaUrl}
                      alt="Gönderi"
                    />

                  )

                ) : (

                  <div className="explore-text">
                    {p.body}
                  </div>

                )}

                {p.kind === "reel" && (
                  <span className="reel-symbol">
                    ▶
                  </span>
                )}

              </button>

            ))}

          </div>

        </>

      )}

      {/* MESAJLAR */}

      {page === "messages" && (

        <section className="card">

          <h2>Mesajlar</h2>

          <div className="chat-layout">

            <div className="contacts">

              {people.filter(p =>
                p.id !== user.id
              ).map(p => (

                <button
                  key={p.id}
                  className={
                    target === p.id ? "" : "ghost"
                  }
                  onClick={() => setTarget(p.id)}
                >

                  <Avatar person={p} size={38} />

                  <Name person={p} />

                  {messages.some(m =>
                    m.sender_id === p.id &&
                    m.receiver_id === user.id &&
                    !m.read_at
                  ) && (
                    <span className="unread-dot">●</span>
                  )}

                </button>

              ))}

            </div>

            <div className="chat-panel">

              {target ? (

                <>

                  <div className="post-header">

                    <Avatar person={person(target)} />

                    <Name person={person(target)} />

                  </div>

                  <div className="chat-history">

                    {messages.filter(m =>

                      (
                        m.sender_id === user.id &&
                        m.receiver_id === target
                      ) ||

                      (
                        m.sender_id === target &&
                        m.receiver_id === user.id
                      )

                    ).map(m => (

                      <div
                        key={m.id}
                        className={
                          "bubble " +
                          (
                            m.sender_id === user.id
                              ? "mine"
                              : "theirs"
                          )
                        }
                      >

                        {m.message}

                        <small>

                          {
                            new Date(m.created_at)
                              .toLocaleTimeString(
                                "tr-TR",
                                {
                                  hour: "2-digit",
                                  minute: "2-digit"
                                }
                              )
                          }

                          {m.sender_id === user.id && (
                            m.read_at
                              ? " · Görüldü"
                              : " · Gönderildi"
                          )}

                        </small>

                      </div>

                    ))}

                  </div>

                  <form
                    className="inline"
                    onSubmit={send}
                  >

                    <input
                      value={chat}
                      onChange={e =>
                        setChat(e.target.value)
                      }
                      maxLength={2000}
                      placeholder="Mesaj yaz..."
                      required
                    />

                    <button disabled={busy}>
                      Gönder
                    </button>

                  </form>

                </>

              ) : (

                <p>
                  Mesajlaşmak için bir kullanıcı seç.
                </p>

              )}

            </div>

          </div>

        </section>

      )}

      {/* MUZIK SECME PENCERESI */}

      {musicOpen && (

        <div className="overlay">

          <div className="modal">

            <Music
              onClose={() => setMusicOpen(false)}
              onSelect={song => {

                setSelectedMusic(song);
                setMusicOpen(false);

              }}
            />

          </div>

        </div>

      )}

      {/* GONDERI GORUNTULEME */}

      {openedPost && (

        <div className="overlay">

          <div className="modal">

            <button
              onClick={() => setOpenedPost(null)}
            >
              Kapat ×
            </button>

            {renderPost(openedPost)}

          </div>

        </div>

      )}

      {/* HIKAYE GORUNTULEME */}

      {story &&
        new Date(story.expires_at).getTime() > now && (

        <div className="overlay story-overlay">

          <div className="modal card story-viewer">

            <div className="story-progress">

              <div
                style={{
                  width:
                    Math.max(
                      0,
                      Math.min(
                        100,
                        (
                          new Date(story.expires_at)
                            .getTime() - now
                        ) / 864000
                      )
                    ) + "%"
                }}
              />

            </div>

            <div className="post-header">

              <Avatar person={person(story.user_id)} />

              <Name person={person(story.user_id)} />

              <button
                className="push ghost"
                onClick={() => setStory(null)}
              >
                ×
              </button>

            </div>

            <Media
              key={story.id}
              post={story}
              active
            />

            <p>{story.body}</p>

            <div className="actions">

              <button
                className="ghost"
                onClick={() => {

                  const index = stories.findIndex(
                    s => s.id === story.id
                  );

                  if (index > 0) {
                    openStory(stories[index - 1]);
                  }

                }}
              >
                ‹ Önceki
              </button>

              <button
                className="ghost"
                onClick={() => {

                  const index = stories.findIndex(
                    s => s.id === story.id
                  );

                  if (index < stories.length - 1) {
                    openStory(stories[index + 1]);
                  } else {
                    setStory(null);
                  }

                }}
              >
                Sonraki ›
              </button>

            </div>

            {story.user_id === user.id && (

              <section className="story-viewers">

                <h3>
                  {viewers.length} görüntüleme
                </h3>

                {viewers.map(v => (

                  <div
                    className="user-row"
                    key={v.user_id}
                  >

                    <Avatar
                      person={person(v.user_id)}
                    />

                    <Name person={person(v.user_id)} />

                  </div>

                ))}

              </section>

            )}

            {(story.user_id === user.id || admin) && (

              <button
                onClick={() => deletePost(story)}
              >
                Hikâyeyi Sil
              </button>

            )}

          </div>

        </div>

      )}

    </div>

  );

}

/* GIRIS VE UYELIK */

function App() {

  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState({});
  const [admin, setAdmin] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState("home");
  const [mode, setMode] = useState("login");
  const [editing, setEditing] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(fn) {

    setBusy(true);
    setNotice("");

    try {

      await fn();

    } catch (e) {

      setNotice(
        e.message || "Bir hata oluştu."
      );

    } finally {

      setBusy(false);

    }

  }

  useEffect(() => {

    db.auth.getSession().then(({ data, error }) => {

      if (error) setNotice(error.message);

      setSession(data?.session || null);

      if (!data?.session) {
        setLoading(false);
      }

    });

    const { data } = db.auth.onAuthStateChange(
      (event, nextSession) => {

        setSession(nextSession);

        if (event === "PASSWORD_RECOVERY") {
          setRecovery(true);
        }

      }
    );

    return () => {
      data.subscription.unsubscribe();
    };

  }, []);

  useEffect(() => {

    let active = true;

    setAllowed(false);
    setAdmin(false);

    if (!session) {

      setLoading(false);

      return;

    }

    setLoading(true);

    async function loadAccount() {

      try {

        const enabled = check(
          await db.rpc("social_active")
        );

        if (!enabled) {
          throw new Error(
            "Hesabınız yasaklanmış veya devre dışı bırakılmış."
          );
        }

        const p = check(
          await db.from("profiles")
            .select("*")
            .eq("id", session.user.id)
            .maybeSingle()
        );

        const role = check(
          await db.rpc("social_is_admin")
        );

        const status = check(
          await db.from("social_status")
            .select("verified")
            .eq("user_id", session.user.id)
            .maybeSingle()
        );

        if (!active) return;

        setProfile({

          ...(p || {

            username:
              session.user.user_metadata?.username ||
              "",

            full_name:
              session.user.user_metadata?.full_name ||
              "",

            bio: "",
            website: ""

          }),

          verified: status?.verified === true

        });

        setAdmin(role === true);
        setAllowed(true);
        setEditing(!p);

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

    loadAccount();

    const timer = setInterval(async () => {

      const result = await db.rpc(
        "social_active"
      );

      if (
        active &&
        !result.error &&
        result.data === false
      ) {

        setAllowed(false);
        setAdmin(false);

        setNotice("Hesabınız devre dışı bırakıldı.");

      }

    }, 30000);

    return () => {

      active = false;

      clearInterval(timer);

    };

  }, [session?.user.id]);

  async function authenticate(e) {

    e.preventDefault();

    const data = new FormData(
      e.currentTarget
    );

    await run(async () => {

      const email = String(
        data.get("email") || ""
      ).trim();

      const password = String(
        data.get("password") || ""
      );

      if (recovery) {

        check(
          await db.auth.updateUser({
            password
          })
        );

        setRecovery(false);

        setNotice("Şifreniz değiştirildi.");

      } else if (mode === "register") {

        if (password !== data.get("repeat")) {
          throw new Error("Şifreler aynı değil.");
        }

        const result = check(

          await db.auth.signUp({

            email,
            password,

            options: {

              data: {

                username: String(
                  data.get("username")
                ).trim().toLowerCase(),

                full_name: String(
                  data.get("full_name")
                ).trim()

              },

              emailRedirectTo:
                window.location.origin

            }

          })

        );

        setNotice(
          result.session
            ? "Hesabınız oluşturuldu."
            : "E-posta onay bağlantısını kontrol edin."
        );

      } else if (mode === "forgot") {

        check(

          await db.auth.resetPasswordForEmail(
            email,
            {
              redirectTo:
                window.location.origin
            }
          )

        );

        setNotice(
          "Şifre sıfırlama bağlantısı gönderildi."
        );

      } else {

        check(
          await db.auth.signInWithPassword({
            email,
            password
          })
        );

      }

    });

  }

  async function saveProfile(e) {

    e.preventDefault();

    const data = new FormData(
      e.currentTarget
    );

    await run(async () => {

      let avatarUrl =
        profile.avatar_url || null;

      const file = data.get("avatar");

      if (file?.size) {

        const types = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        };

        if (
          !types[file.type] ||
          file.size > 5242880
        ) {
          throw new Error(
            "En fazla 5 MB JPG, PNG veya WEBP seç."
          );
        }

        const path =
          session.user.id +
          "/avatar." +
          types[file.type];

        check(

          await db.storage
            .from("avatars")
            .upload(path,file,{
              upsert: true,
              contentType: file.type
            })

        );

        avatarUrl = db.storage
          .from("avatars")
          .getPublicUrl(path)
          .data.publicUrl +
          "?v=" + Date.now();

      }

      const result = await db
        .from("profiles")
        .upsert({

          id: session.user.id,

          username: String(
            data.get("username")
          ).trim().toLowerCase(),

          full_name: String(
            data.get("full_name")
          ).trim(),

          bio: String(
            data.get("bio") || ""
          ),

          website: String(
            data.get("website") || ""
          ),

          avatar_url: avatarUrl

        })
        .select()
        .single();

      if (result.error?.code === "23505") {
        throw new Error(
          "Bu kullanıcı adı kullanılıyor."
        );
      }

      setProfile({
        ...check(result),
        verified: profile.verified
      });

      setEditing(false);
      setPage("profile");

      setNotice("Profil kaydedildi.");

    });

  }

  async function logout() {

    await run(async () => {

      check(
        await db.auth.signOut()
      );

      setSession(null);
      setProfile({});
      setPage("home");
      setMode("login");
      setRecovery(false);
      setEditing(false);

    });

  }

  if (loading) {

    return (

      <div className="auth-screen">

        <img
          src={logo}
          className="brand-logo"
          alt="CAN SOCIAL"
        />

        <h2>CAN SOCIAL</h2>

        <div className="loader" />

        <p>Yükleniyor...</p>

      </div>

    );

  }

  if (!session || recovery) {

    return (

      <div className="auth-screen">

        <section className="auth-card">

          <img
            src={logo}
            className="brand-logo"
            alt="CAN SOCIAL"
          />

          <h1>CAN <span>SOCIAL</span></h1>

          <p>Türkiye'den dünyaya 🇹🇷</p>

          <h2>

            {
              recovery ? "Yeni Şifre" :
              mode === "register" ? "Hesap Oluştur" :
              mode === "forgot" ? "Şifremi Unuttum" :
              "Giriş Yap"
            }

          </h2>

          <form
            key={mode}
            onSubmit={authenticate}
          >

            {!recovery && mode === "register" && (

              <>

                <input
                  name="full_name"
                  placeholder="Ad Soyad"
                  maxLength={80}
                  required
                />

                <input
                  name="username"
                  placeholder="Kullanıcı adı"
                  pattern="[a-zA-Z0-9_.]{3,24}"
                  required
                />

              </>

            )}

            {!recovery && (

              <input
                name="email"
                type="email"
                placeholder="E-posta"
                required
              />

            )}

            {(recovery || mode !== "forgot") && (

              <input
                name="password"
                type="password"
                placeholder="Şifre"
                minLength={
                  mode === "login" && !recovery
                    ? 1 : 8
                }
                required
              />

            )}

            {!recovery && mode === "register" && (

              <input
                name="repeat"
                type="password"
                placeholder="Şifre tekrar"
                required
              />

            )}

            <button disabled={busy}>

              {
                busy ? "İşleniyor..." :
                recovery ? "Şifreyi Kaydet" :
                mode === "register" ? "Kayıt Ol" :
                mode === "forgot" ? "Bağlantı Gönder" :
                "Giriş Yap"
              }

            </button>

          </form>

          {!recovery && (

            <>

              <button
                className="ghost"
                onClick={() => {

                  setMode(
                    mode === "login"
                      ? "register"
                      : "login"
                  );

                  setNotice("");

                }}
              >

                {
                  mode === "login"
                    ? "Hesap Oluştur"
                    : "Girişe Dön"
                }

              </button>

              {mode === "login" && (

                <button
                  className="ghost"
                  onClick={() => setMode("forgot")}
                >
                  Şifremi Unuttum
                </button>

              )}

            </>

          )}

          {notice && (
            <p className="message">{notice}</p>
          )}

          <small>
            © 2026 CAN SOFTWARE · V5.0
          </small>

        </section>

      </div>

    );

  }

  if (!allowed) {

    return (

      <div className="auth-screen">

        <section className="auth-card">

          <img
            src={logo}
            className="brand-logo"
            alt="CAN SOCIAL"
          />

          <h2>Hesap Erişimi</h2>

          <p>
            {notice || "Hesap bilgileri yüklenemedi."}
          </p>

          <button onClick={logout}>
            Çıkış Yap
          </button>

        </section>

      </div>

    );

  }

  const menu = [

    ["home","⌂","Ana Sayfa"],
    ["search","⌕","Keşfet"],
    ["messages","✉","Mesajlar"],
    ["stories","◉","Hikâyeler"],
    ["reels","▶","Reels"],
    ["music","♫","Müzikler"],
    ["create","＋","Oluştur"],
    ["saved","▣","Kaydedilenler"],
    ["profile","◎","Profilim"]

  ];

  return (

    <div className="shell">

      <aside className="sidebar">

        <img
          src={logo}
          className="sidebar-logo"
          alt="CAN SOCIAL"
        />

        <h2>CAN <span>SOCIAL</span></h2>

        {menu.map(([id,icon,label]) => (

          <button
            key={id}
            className={
              page === id
                ? "nav active"
                : "nav"
            }
            onClick={() => {

              setEditing(false);
              setNotice("");
              setPage(id);

            }}
          >

            <span>{icon}</span>

            <b>{label}</b>

          </button>

        ))}

        {admin && (

          <button
            className={
              page === "admin"
                ? "nav active"
                : "nav"
            }
            onClick={() => setPage("admin")}
          >
            <span>♜</span>
            <b>Admin Paneli</b>
          </button>

        )}

        <div className="sidebar-footer">

          <Avatar person={profile} />

          <div className="grow">

            <Name person={profile} />

            <small className="block">
              CAN SOCIAL V5.0
            </small>

          </div>

        </div>

        <button
          className="nav logout"
          onClick={logout}
        >
          Çıkış Yap
        </button>

      </aside>

      <main className="content">

        <header className="topbar">

          <img src={logo} alt="CAN SOCIAL" />

          <strong>CAN SOCIAL</strong>

          <div className="push">

            <Name person={profile} />

          </div>

        </header>

        {notice && (
          <p className="message">{notice}</p>
        )}

        {page === "admin" && admin ? (

          <Admin
            db={db}
            close={() => setPage("home")}
          />

        ) : editing || !profile.username ? (

          <section className="card edit-profile">

            <h2>Profili Düzenle</h2>

            <Avatar person={profile} size={115} />

            <form onSubmit={saveProfile}>

              <label>

                Profil fotoğrafı

                <input
                  name="avatar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                />

              </label>

              <label>

                Ad Soyad

                <input
                  name="full_name"
                  defaultValue={profile.full_name}
                  maxLength={80}
                  required
                />

              </label>

              <label>

                Kullanıcı adı

                <input
                  name="username"
                  defaultValue={profile.username}
                  pattern="[a-zA-Z0-9_.]{3,24}"
                  required
                />

              </label>

              <label>

                Biyografi

                <textarea
                  name="bio"
                  defaultValue={profile.bio}
                  maxLength={150}
                />

              </label>

              <label>

                Web sitesi

                <input
                  name="website"
                  type="url"
                  defaultValue={profile.website}
                  maxLength={250}
                />

              </label>

              <button disabled={busy}>
                Profili Kaydet
              </button>

            </form>

          </section>

        ) : (

          <Social
            key={session.user.id}
            user={session.user}
            profile={profile}
            page={page}
            setPage={setPage}
            admin={admin}
            onEdit={() => setEditing(true)}
          />

        )}

      </main>

    </div>

  );

}

createRoot(
  document.getElementById("root")
).render(<App />);
