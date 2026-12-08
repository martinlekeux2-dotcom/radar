alter table public.live_update
  add column if not exists cover_image_url text,
  add column if not exists cover_image_caption text;
