-- What the freelancer was shown of the show at their latest request, so asked again they are told what changed
-- since (changes), and a show asked for the first time reads as new (changes NULL). Older rows have no told and
-- read as asked again without details.
ALTER TABLE show_freelancer
  ADD COLUMN told jsonb NULL,
  ADD COLUMN changes jsonb NULL;
