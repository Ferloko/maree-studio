set local search_path=maree,pg_catalog;
CREATE TABLE avatars (owner text primary key, photo text not null);
CREATE TABLE reviews (id text primary key, owner text unique not null, rating integer not null check(rating between 1 and 5), body text not null, created text not null);
CREATE TABLE presence (ticket text not null, author text not null, seen text not null, typing text not null, receipt integer not null, primary key(ticket,author));
CREATE TABLE reactions (ticket text not null, target text not null, author text not null, emoji text not null, primary key(ticket,target,author));
alter table avatars enable row level security;
alter table reviews enable row level security;
alter table presence enable row level security;
alter table reactions enable row level security;
