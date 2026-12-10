
import React, {
  useState,
  useRef
} from "react";

import "./V7.css";

export default function ProfileCover({
  db,
  user,
  profile,
  logo,
  onUpdated
}) {

  const input = useRef(null);

  const [busy, setBusy] =
    useState(false);

  const [notice, setNotice] =
    useState("");

  const [cover, setCover] =
    useState(profile?.cover_url || "");

  const [path, setPath] =
    useState(profile?.cover_path || "");

  const owner =
    user?.id === profile?.id;

  async function upload(e) {

    const file = e.target.files?.[0];

    if (!file || !owner || busy) return;

    setBusy(true);
    setNotice("");

    let newPath = "";
    let uploaded = false;
    let committed = false;

    try {

      const formats = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"
      };

      if (!formats[file.type]) {
        throw new Error(
          "JPG, PNG veya WEBP seç."
        );
      }

      if (file.size > 5242880) {
        throw new Error(
          "Fotoğraf en fazla 5 MB olabilir."
        );
      }

      newPath =
        user.id + "/" +
        crypto.randomUUID() + "." +
        formats[file.type];

      const result = await db.storage
        .from("profile-covers")
        .upload(newPath, file, {
          contentType: file.type,
          upsert: false
        });

      if (result.error) {
        throw result.error;
      }

      uploaded = true;

      const url = db.storage
        .from("profile-covers")
        .getPublicUrl(newPath)
        .data.publicUrl;

      const update = await db
        .from("profiles")
        .update({
          cover_url: url,
          cover_path: newPath
        })
        .eq("id", user.id)
        .select("id")
        .single();

      if (update.error) {
        throw update.error;
      }

      committed = true;

      const previousPath = path;

      setCover(url);
      setPath(newPath);

      if (
        previousPath &&
        previousPath.startsWith(user.id + "/")
      ) {

        await db.storage
          .from("profile-covers")
          .remove([previousPath]);

      }

      setNotice("Profil arka planı güncellendi.");

      await onUpdated?.();

    } catch (error) {

      if (
        uploaded &&
        !committed &&
        newPath
      ) {

        await db.storage
          .from("profile-covers")
          .remove([newPath]);

      }

      setNotice(error.message);

    } finally {

      setBusy(false);

      if (input.current) {
        input.current.value = "";
      }

    }

  }

  async function remove() {

    if (!owner || busy) return;

    if (!window.confirm(
      "Profil arka planı kaldırılsın mı?"
    )) return;

    setBusy(true);

    try {

      const result = await db
        .from("profiles")
        .update({
          cover_url: null,
          cover_path: null
        })
        .eq("id", user.id)
        .select("id")
        .single();

      if (result.error) {
        throw result.error;
      }

      if (
        path &&
        path.startsWith(user.id + "/")
      ) {

        await db.storage
          .from("profile-covers")
          .remove([path]);

      }

      setCover("");
      setPath("");

      setNotice(
        "Varsayılan arka plana geçildi."
      );

      await onUpdated?.();

    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }

  return (

    <section className="cs7-profile-cover">

      {cover ? (

        <img
          src={cover}
          className="cs7-cover-image"
          alt="Profil arka planı"
        />

      ) : (

        <div className="cs7-cover-default">

          <img
            src={logo}
            alt="CAN SOCIAL"
          />

          <strong>CAN SOCIAL</strong>

          <small>
            CONNECT TO THE WORLD
          </small>

        </div>

      )}

      {owner && (

        <div className="cs7-cover-actions">

          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={upload}
            hidden
          />

          <button
            disabled={busy}
            onClick={() =>
              input.current?.click()
            }
          >

            {busy
              ? "İşleniyor..."
              : "Arka Planı Değiştir"}

          </button>

          {cover && (

            <button
              className="ghost"
              disabled={busy}
              onClick={remove}
            >
              Kaldır
            </button>

          )}

        </div>

      )}

      {notice && (

        <p className="message">
          {notice}
        </p>

      )}

    </section>

  );

}
