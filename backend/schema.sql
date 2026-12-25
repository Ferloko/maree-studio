create schema maree;
revoke all on schema maree from public, anon, authenticated;
set local search_path=maree,pg_catalog;
CREATE TABLE inquiries (
	id text PRIMARY KEY NOT NULL,
	info text NOT NULL,
	status text NOT NULL,
	quote text NOT NULL,
	created text NOT NULL
);

CREATE TABLE media (
	id text PRIMARY KEY NOT NULL,
	kind text NOT NULL,
	created text NOT NULL
);

CREATE TABLE revisions (
	id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY NOT NULL,
	content text NOT NULL,
	created text NOT NULL
);
CREATE TABLE profiles (
	id text PRIMARY KEY NOT NULL,
	name text NOT NULL,
	phone text NOT NULL
);

CREATE TABLE ticket_events (
	id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY NOT NULL,
	ticket text NOT NULL,
	created text NOT NULL,
	body text NOT NULL
);

CREATE TABLE accounts(id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, secret TEXT NOT NULL);
CREATE TABLE sessions(token TEXT PRIMARY KEY, owner TEXT NOT NULL, expires bigint NOT NULL);
CREATE TABLE ticket_messages (
	id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY NOT NULL,
	ticket text NOT NULL,
	author text NOT NULL,
	reply_to text,
	created text NOT NULL,
	body text NOT NULL,
	photos text NOT NULL
);

CREATE INDEX IF NOT EXISTS ticket_messages_thread ON ticket_messages (ticket,id);

create table throttles (key text primary key, attempts integer not null, until_at timestamptz not null);
create table activation (code text not null default encode(extensions.gen_random_bytes(24),'hex'));
insert into activation default values;
create index on ticket_events(ticket,id);
create index on sessions(expires);
alter table maree.accounts enable row level security;
alter table maree.sessions enable row level security;
alter table maree.inquiries enable row level security;
alter table maree.media enable row level security;
alter table maree.ticket_events enable row level security;
alter table maree.ticket_messages enable row level security;
alter table maree.profiles enable row level security;
alter table maree.revisions enable row level security;
alter table maree.activation enable row level security;
alter table maree.throttles enable row level security;
create table maree.settings(email text primary key);alter table maree.settings enable row level security;
