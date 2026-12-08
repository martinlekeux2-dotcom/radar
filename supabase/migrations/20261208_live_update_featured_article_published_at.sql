alter table public.live_update
  add column if not exists featured_article_published_at timestamptz;

update public.live_update as live
set featured_article_published_at = (
  select max(article.published_at)
  from public.articles as article
  where article.status = 'published'
    and article.title = live.title
    and article.published_at is not null
)
where live.featured_article_published_at is null
  and exists (
    select 1
    from public.articles as article
    where article.status = 'published'
      and article.title = live.title
      and article.published_at is not null
  );
