alter table public.articles
  add column if not exists pinned_in_latest boolean not null default false;

update public.articles
set pinned_in_latest = true
where slug = 'les-nordistes-boivent-ils-vraiment-plus-d-alcool-que-le-reste-des-francais'
  and status = 'published';
