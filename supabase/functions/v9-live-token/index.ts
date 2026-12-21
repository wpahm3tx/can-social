import { createClient } from "npm:@supabase/supabase-js@2.49.0";

import {
  AccessToken,
  RoomServiceClient,
  TrackSource,
  IngressClient,
  IngressInput
} from "npm:livekit-server-sdk@2.20.1";

const cors = {
  "Access-Control-Allow-Origin":
    "*",

  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",

  "Access-Control-Allow-Methods":
    "POST, OPTIONS"
};

function json(data: unknown, status = 200) {

  return new Response(JSON.stringify(data), {
    status,

    headers: {
      ...cors,
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });

}

Deno.serve(async (req) => {

  if (req.method === "OPTIONS") {

    return new Response("ok", {
      headers: cors
    });

  }

  if (req.method !== "POST") {

    return json({
      error: "Geçersiz istek."
    }, 405);

  }

  try {

    const authorization =
      req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {

      return json({
        error: "Giriş yapmanız gerekiyor."
      }, 401);

    }

    const db = createClient(

      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,

      {
        global: {
          headers: {
            Authorization: authorization
          }
        },

        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }

    );

    const {
      data: auth,
      error: authError
    } = await db.auth.getUser(
      authorization.slice(7)
    );

    if (authError || !auth.user) {

      return json({
        error: "Geçersiz oturum."
      }, 401);

    }

    const user = auth.user;

    const access = await db.rpc(
      "social_v8_live_access"
    );

    if (access.error || access.data !== true) {

      return json({
        error: "Canlı yayın erişiminiz yok."
      }, 403);

    }

    const url = Deno.env.get("LIVEKIT_URL");

    const key = Deno.env.get("LIVEKIT_API_KEY");

    const secret =
      Deno.env.get("LIVEKIT_API_SECRET");

    if (!url || !key || !secret) {

      return json({
        error: "LiveKit ayarları eksik."
      }, 500);

    }

    const server = new RoomServiceClient(
      url.replace(/^wss:/, "https:"),
      key,
      secret
    );

    const body = await req.json();

    const action = String(
      body.action || "join"
    );

    const liveId = String(
      body.liveId || ""
    );

    const validId =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!validId.test(liveId)) {

      return json({
        error: "Geçersiz yayın kimliği."
      }, 400);

    }

    const {
      data: live,
      error: liveError
    } = await db
      .from("social_live")
      .select("*")
      .eq("id", liveId)
      .maybeSingle();

    if (liveError || !live) {

      return json({
        error: "Yayın bulunamadı."
      }, 404);

    }

    const roomName =
      "can-social-live-" + live.id;

    const isHost =
      live.user_id === user.id;

    const admin = await db.rpc(
      "social_is_admin"
    );

    const isAdmin =
      !admin.error && admin.data === true;

    const ingress = new IngressClient(url.replace(/^wss:/, "https:"), key, secret);
    const obsIdentity = "obs-" + live.user_id;
    async function clearObs() {
      const entries = await ingress.listIngress({roomName});
      for (const entry of entries) {
        if (entry.participantIdentity === obsIdentity && entry.ingressId) {
          await ingress.deleteIngress(entry.ingressId);
        }
      }
    }

    // YAYINI SONLANDIR

    if (action === "end") {

      if (!isHost && !isAdmin) {

        return json({
          error: "Yayını kapatma yetkiniz yok."
        }, 403);

      }

      try { await clearObs(); } catch (e) { console.error("OBS cleanup", e); }

      if (live.status !== "ended") {

        const updated = await db
          .from("social_live")
          .update({
            status: "ended",
            ended_at: new Date().toISOString()
          })
          .eq("id", live.id)
          .select("id")
          .single();

        if (updated.error) {
          throw updated.error;
        }

      }

      const rooms = await server.listRooms([
        roomName
      ]);

      if (rooms.length) {

        await server.deleteRoom(roomName);

      }

      return json({
        success: true,
        message: "Canlı yayın sona erdi."
      });

    }

    // AKTİF YAYIN KONTROLÜ

    if (
      live.status !== "live" ||
      live.ended_at
    ) {

      return json({
        error: "Bu canlı yayın sona ermiş."
      }, 409);

    }

    if (action === "obs-create" || action === "obs-stop") {
      const host = await db.rpc("social_v8_is_live_host", {p_live: live.id});
      if (!isHost || host.error || host.data !== true) return json({error:"Yalnızca yayıncı OBS bağlantısını yönetebilir."},403);
      try {
        const entries = await ingress.listIngress({roomName});
        const existing = entries.find(i => i.participantIdentity === obsIdentity);
        if (action === "obs-stop") {
          await clearObs();
          return json({success:true});
        }
        const item = existing || await ingress.createIngress(IngressInput.RTMP_INPUT, {
          name: "CAN SOCIAL OBS " + live.id,
          roomName,
          participantIdentity: obsIdentity,
          participantName: "OBS"
        });
        return json({url:item.url,streamKey:item.streamKey});
      } catch (e) {
        console.error("OBS ingress error",e);
        return json({error:"OBS RTMP bağlantısı oluşturulamadı. LiveKit Ingress hizmetini kontrol edin."},502);
      }
    }

    // ENGELLENEN KULLANICILAR

    if (!isHost) {

      const banned = await db.rpc(
        "social_v8_is_live_banned",
        {
          p_live: live.id
        }
      );

      if (banned.error || banned.data !== false) {

        return json({
          error: "Yayına erişim izniniz yok."
        }, 403);

      }

    }

    // KONUK MİKROFON YETKİSİ

    if (action === "guest-microphone") {

      if (isHost) {

        return json({
          error: "Yayıncı zaten mikrofon yetkisine sahip."
        }, 400);

      }

      const guest = await db
        .from("social_v8_live_guests")
        .select("status")
        .eq("live_id", live.id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (guest.error) {
        throw guest.error;
      }

      const allowed =
        guest.data?.status === "accepted";

      await server.updateParticipant(
        roomName,
        user.id,
        {
          permission: {
            canPublish: allowed,

            canPublishSources: allowed
              ? [TrackSource.MICROPHONE]
              : [],

            canSubscribe: true,
            canPublishData: false
          }
        }
      );

      return json({
        success: true,
        allowed
      });

    }

    // KONUK ÇIKARMA

    if (action === "guest-remove") {

      const host = await db.rpc(
        "social_v8_is_live_host",
        {
          p_live: live.id
        }
      );

      if (host.error || host.data !== true) {

        return json({
          error: "Yetkiniz yok."
        }, 403);

      }

      const target = String(
        body.userId || ""
      );

      if (
        !validId.test(target) ||
        target === user.id
      ) {

        return json({
          error: "Geçersiz konuk."
        }, 400);

      }

      const result = await db.rpc(
        "social_v8_remove_guest",
        {
          p_live: live.id,
          p_user: target
        }
      );

      if (result.error) {

        throw result.error;

      }

      const participants =
        await server.listParticipants(roomName);

      if (
        participants.some(
          p => p.identity === target
        )
      ) {

        await server.updateParticipant(
          roomName,
          target,
          {
            permission: {
              canPublish: false,
              canPublishSources: [],
              canSubscribe: true,
              canPublishData: false
            }
          }
        );

      }

      return json({
        success: true
      });

    }

    // YAYINA KATILMA

    if (action !== "join") {

      return json({
        error: "Geçersiz işlem."
      }, 400);

    }

    const { data: profile } = await db
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle();

    const rooms = await server.listRooms([
      roomName
    ]);

    if (!rooms.length && !isHost) {

      return json({
        error: "Yayıncı henüz bağlanmadı."
      }, 409);

    }

    if (!rooms.length && isHost) {

      await server.createRoom({

        name: roomName,

        emptyTimeout: 60,

        maxParticipants: 20

      });

    }

    // GÜVENLİ BAĞLANTI TOKENI

    const token = new AccessToken(
      key,
      secret,
      {
        identity: user.id,

        name:
          profile?.username ||
          "CAN SOCIAL",

        ttl: "2m"
      }
    );

    token.addGrant({

      roomJoin: true,

      room: roomName,

      canPublish: isHost,

      canSubscribe: true,

      canPublishData: false

    });

    return json({

      token: await token.toJwt(),

      url,

      room: roomName,

      isHost,

      liveId: live.id

    });

  } catch (error) {

    console.error(
      "CAN SOCIAL LIVE ERROR",
      error
    );

    return json({
      error: "Canlı yayın işlemi başarısız."
    }, 500);

  }

});