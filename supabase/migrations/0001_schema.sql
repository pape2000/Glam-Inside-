-- Glam Inside — schéma initial. Aucune ressource partagée avec un autre projet.

create type product_status as enum ('draft','published','sold_out','disabled','archived','deleted');
create type order_status as enum ('pending','confirmed','preparing','shipped','delivered','cancelled','refunded');
create type payment_status as enum ('unpaid','pending','paid','failed','refunded');
create type delivery_status as enum ('to_assign','assigned','in_transit','delivered','failed');

create table settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table media (
  id uuid primary key default gen_random_uuid(),
  storage_key text,
  source_url text,
  width int, height int, bytes int, mime text,
  alt text not null default '',
  created_at timestamptz not null default now(),
  check (storage_key is not null or source_url is not null)
);

create table categories (
  id bigint generated always as identity primary key,
  parent_id bigint references categories(id) on delete set null,
  name text not null check (length(name) between 1 and 120),
  slug text not null unique,
  description text not null default '',
  image_id uuid references media(id) on delete set null,
  position int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (parent_id is distinct from id)
);
create index on categories(parent_id);
create index on categories(image_id);

create table tags (
  id bigint generated always as identity primary key,
  name text not null unique,
  slug text not null unique,
  tone text not null default 'champagne' check (tone in ('champagne','noir','ivoire','nuit','bordeaux')),
  position int not null default 0
);

create table products (
  id bigint generated always as identity primary key,
  external_id text unique,
  slug text not null unique,
  name text not null check (length(name) between 1 and 200),
  sku text,
  kind text not null default '',
  description text not null default '',
  features jsonb not null default '[]',
  price int not null check (price >= 0),
  compare_at int check (compare_at is null or compare_at > price),
  stock int check (stock is null or stock >= 0),
  status product_status not null default 'draft',
  previous_status product_status,
  featured boolean not null default false,
  sales_count int not null default 0,
  search_text text not null default '',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on column products.stock is 'NULL = stock non suivi (toujours disponible)';
create index on products(status);
create index on products(price);

create table product_images (
  product_id bigint not null references products(id) on delete cascade,
  media_id uuid not null references media(id) on delete cascade,
  position int not null default 0,
  primary key (product_id, media_id)
);
create index on product_images(media_id);

create table product_variants (
  id bigint generated always as identity primary key,
  product_id bigint not null references products(id) on delete cascade,
  name text not null,
  price int check (price is null or price >= 0),
  stock int check (stock is null or stock >= 0),
  position int not null default 0,
  active boolean not null default true
);
create index on product_variants(product_id);

create table product_categories (
  product_id bigint not null references products(id) on delete cascade,
  category_id bigint not null references categories(id) on delete cascade,
  primary key (product_id, category_id)
);
create index on product_categories(category_id);

create table product_tags (
  product_id bigint not null references products(id) on delete cascade,
  tag_id bigint not null references tags(id) on delete cascade,
  primary key (product_id, tag_id)
);
create index on product_tags(tag_id);

create table promotions (
  id bigint generated always as identity primary key,
  name text not null,
  code text unique check (code is null or code = upper(code)),
  note text not null default '',
  kind text not null check (kind in ('percent','fixed')),
  value int not null check (value > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  max_uses int check (max_uses is null or max_uses > 0),
  per_customer int check (per_customer is null or per_customer > 0),
  min_amount int not null default 0 check (min_amount >= 0),
  applies_to text not null default 'all' check (applies_to in ('all','selection')),
  active boolean not null default true,
  uses int not null default 0,
  created_at timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
comment on column promotions.code is 'NULL = promotion automatique';

create table promotion_products (
  promotion_id bigint not null references promotions(id) on delete cascade,
  product_id bigint not null references products(id) on delete cascade,
  excluded boolean not null default false,
  primary key (promotion_id, product_id)
);
create index on promotion_products(product_id);

create table promotion_categories (
  promotion_id bigint not null references promotions(id) on delete cascade,
  category_id bigint not null references categories(id) on delete cascade,
  primary key (promotion_id, category_id)
);
create index on promotion_categories(category_id);

create table delivery_zones (
  id bigint generated always as identity primary key,
  name text not null,
  areas text[] not null default '{}',
  fee int not null check (fee >= 0),
  free_from int check (free_from is null or free_from > 0),
  delay text not null default '',
  active boolean not null default true,
  position int not null default 0
);

create table carts (
  id uuid primary key default gen_random_uuid(),
  promo_code text,
  status text not null default 'active' check (status in ('active','ordered')),
  customer_name text, phone text,
  contact_consent boolean not null default false,
  recovery text not null default 'none' check (recovery in ('none','contacted','recovered')),
  contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on carts(status, updated_at);

create table cart_items (
  id bigint generated always as identity primary key,
  cart_id uuid not null references carts(id) on delete cascade,
  product_id bigint not null references products(id) on delete cascade,
  variant_id bigint references product_variants(id) on delete cascade,
  quantity int not null check (quantity between 1 and 50),
  unique nulls not distinct (cart_id, product_id, variant_id)
);
create index on cart_items(product_id);
create index on cart_items(variant_id);

create table orders (
  id bigint generated always as identity (start with 1001) primary key,
  token uuid not null unique default gen_random_uuid(),
  cart_id uuid unique references carts(id) on delete set null,
  status order_status not null default 'pending',
  customer_name text not null, phone text not null, phone_key text not null,
  address text not null, city text not null, district text not null,
  instructions text not null default '',
  zone_id bigint references delivery_zones(id) on delete set null,
  zone_name text not null, zone_delay text not null default '',
  subtotal int not null check (subtotal >= 0),
  discount int not null default 0 check (discount >= 0),
  shipping int not null check (shipping >= 0),
  total int not null,
  promotion_id bigint references promotions(id) on delete set null,
  promotion_label text,
  payment_method text not null,
  payment_status payment_status not null default 'unpaid',
  purchase_tracked boolean not null default false,
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  check (total = subtotal - discount + shipping)
);
create index on orders(created_at);
create index on orders(status);
create index on orders(phone_key);
create index on orders(zone_id);
create index on orders(promotion_id);

create table order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders(id) on delete cascade,
  product_id bigint references products(id) on delete set null,
  variant_id bigint references product_variants(id) on delete set null,
  name text not null, variant_name text,
  media_id uuid references media(id) on delete set null,
  unit_price int not null, quantity int not null check (quantity > 0)
);
create index on order_items(order_id);
create index on order_items(product_id);
create index on order_items(variant_id);
create index on order_items(media_id);

create table order_events (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders(id) on delete cascade,
  kind text not null, detail text not null default '',
  actor text not null default 'système',
  created_at timestamptz not null default now()
);
create index on order_events(order_id);

create table payments (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders(id) on delete cascade,
  provider text not null, amount int not null,
  status payment_status not null default 'pending',
  provider_ref text unique,
  confirmed_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on payments(order_id);

create table deliveries (
  order_id bigint primary key references orders(id) on delete cascade,
  status delivery_status not null default 'to_assign',
  courier_name text not null default '', courier_phone text not null default '',
  note text not null default '',
  updated_at timestamptz not null default now()
);

create table sections (
  id uuid primary key default gen_random_uuid(),
  type text not null, name text not null,
  content jsonb not null default '{}',
  enabled boolean not null default true,
  position int not null default 0,
  updated_at timestamptz not null default now()
);
create table section_publications (
  id bigint generated always as identity primary key,
  snapshot jsonb not null, author text not null default '',
  created_at timestamptz not null default now()
);

create table social_links (
  id bigint generated always as identity primary key,
  name text not null, icon text not null, url text not null check (url ~* '^https://'),
  active boolean not null default true, position int not null default 0
);

create table pixels (
  id bigint generated always as identity primary key,
  provider text not null check (provider in ('meta','tiktok','snapchat','google')),
  pixel_id text not null, active boolean not null default false,
  events text[] not null default '{view_product,add_to_cart,begin_checkout,purchase}',
  last_check_at timestamptz, last_check_ok boolean, last_check_detail text,
  unique (provider, pixel_id)
);

create table newsletter_subscribers (
  email text primary key, created_at timestamptz not null default now()
);

create table visits (
  id uuid primary key, visitor_id uuid not null,
  started_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  device text not null default 'desktop', landing text not null default '/', referrer text not null default ''
);
create index on visits(started_at);
create index on visits(last_seen);

create table analytics_events (
  id bigint generated always as identity primary key,
  visit_id uuid references visits(id) on delete cascade,
  type text not null check (type in ('page_view','view_product','add_to_cart','begin_checkout','order_placed')),
  path text not null default '',
  product_id bigint references products(id) on delete set null,
  order_id bigint references orders(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on analytics_events(created_at, type);
create index on analytics_events(visit_id);
create index on analytics_events(product_id);
create index on analytics_events(order_id);

create table admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text not null, password_hash text not null,
  password_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table admin_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references admin_users(id) on delete cascade,
  token_hash text not null unique,
  ip text not null default '', user_agent text not null default '',
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  expires_at timestamptz not null, revoked_at timestamptz
);
create index on admin_sessions(user_id);
create table security_events (
  id bigint generated always as identity primary key,
  kind text not null, success boolean not null default true,
  email text not null default '', ip text not null default '', user_agent text not null default '',
  detail text not null default '', created_at timestamptz not null default now()
);
create index on security_events(created_at);
create table activity_log (
  id bigint generated always as identity primary key,
  actor text not null, action text not null, entity text not null, entity_id text not null default '',
  detail text not null default '', created_at timestamptz not null default now()
);
create table rate_limits (
  key text primary key, hits int not null default 1, window_start timestamptz not null default now()
);
create table import_runs (
  id bigint generated always as identity primary key,
  source text not null, report jsonb not null, created_at timestamptz not null default now()
);

-- Vue de lecture commune à la boutique et au gestionnaire.
create view product_cards with (security_invoker = true) as
select p.id, p.slug, p.name, p.kind, p.price, p.compare_at, p.stock, p.status, p.featured, p.sales_count,
  p.search_text, p.published_at, p.external_id, p.created_at, p.updated_at,
  coalesce(v.n, 0) as variant_count,
  (p.status = 'published' and case when coalesce(v.n, 0) > 0 then v.any_stock else p.stock is null or p.stock > 0 end) as available,
  im.ids[1] as image_id, im.ids[2] as image2_id,
  coalesce(c.ids, '{}') as category_ids, coalesce(t.tags, '[]'::jsonb) as tags
from products p
left join lateral (select count(*)::int n, bool_or(stock is null or stock > 0) any_stock from product_variants where product_id = p.id and active) v on true
left join lateral (select array_agg(media_id order by position) ids from product_images where product_id = p.id) im on true
left join lateral (
  select array_agg(distinct x) ids from product_categories pc join categories k on k.id = pc.category_id
  cross join lateral unnest(array[k.id, k.parent_id]) x where pc.product_id = p.id and x is not null) c on true
left join lateral (
  select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'slug', g.slug, 'tone', g.tone) order by g.position) tags
  from product_tags pt join tags g on g.id = pt.tag_id where pt.product_id = p.id) t on true;
