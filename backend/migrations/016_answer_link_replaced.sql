-- A newer mail with shows replaces the freelancer's unused links; the new one gathers every show they still
-- have to answer, across artists (003 FR-028)
ALTER TABLE answer_link ADD COLUMN replaced_at timestamptz NULL;
