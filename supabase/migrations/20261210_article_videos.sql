alter table public.articles
  add column if not exists video_url_1 text;

alter table public.articles
  add column if not exists video_url_2 text;
