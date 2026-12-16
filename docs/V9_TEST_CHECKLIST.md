# CAN SOCIAL V9.0 – test and release gate
Branch: v9-next-generation. Do not merge until authenticated, two-device and Windows tests pass. No real payments or withdrawals have been enabled.

## Verified during development
- Earlier and intermediate Vercel builds passed. Verify the latest exact commit before release.
- JavaScript/JSX source parsed locally.
- Supabase transaction tests (rolled back): group owner/member can read, outsider cannot; call initiator cannot self-accept, callee can accept, outsider cannot see call; PK invitation/accept/zero-score; feed ranking; monthly ranking and agency reporting; rule-based moderation flag; profile/publisher level. These do not verify media transport.
- Private voice bucket created, RLS enabled, new calls Edge Function deployed. No existing direct text message data removed.

## Manual acceptance tests (two accounts, preferably PC + phone)
- [ ] Admin, founder, blue badge on post/profile/DM/live; grant/revoke to ordinary user, verify unauthorized grant denied
- [ ] Avatar and cover crop: zoom, rotate, drag, preview, cancel, upload and reload
- [ ] Windows PWA: compare responsiveness/RAM/CPU, low-hardware mode and startup; Android/iOS mobile menu
- [ ] DM text compatibility; block user; voice recording permission/denial, preview, send, play, cancel; check outsider cannot obtain signed URL
- [ ] Group create, invite, send text and voice, leave, outsider denied
- [ ] Audio/video calls: incoming from outside messages, accept/reject/cancel, microphone/camera off/on, end on both devices, unauthorized token denied
- [ ] Explore suggestions, Reels navigation, music, notification count/read, creator dashboard; professional contact opt-in and XP
- [ ] V8 live start/end, OBS, guest, moderator, TTS, PC audio, backgrounds, old gifts
- [ ] PK two simultaneous broadcasters, decline/accept, countdown, gift scores, show opponent video, result; weekly/monthly rankings
- [ ] Agency weekly/monthly reports, CSV, owner-only access; live tasks
- [ ] Content moderation rule review and false-positive dismiss; ordinary user cannot access panel
- [ ] New V9 gifts are inactive; activate only after release approval with sql/v9_gift_activation_AFTER_RELEASE.sql (test mode only), verify effects.

## Limits
Rules detect selected text patterns only, not image/video or every harmful statement. No AI added. User levels are cosmetic and derived from activity. PK opponent uses the existing live-token function, which has a production origin restriction; confirm cross-origin preview access before interpreting media failures. Voice/call hardware cannot be confirmed without authenticated client tests. PWA performance improvements need actual measurements.
