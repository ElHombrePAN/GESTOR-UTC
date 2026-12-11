CREATE TABLE team_events (room TEXT NOT NULL, rev INTEGER NOT NULL, request_id TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(room,rev), UNIQUE(room,request_id));
