ALTER TABLE activist
    ADD COLUMN accreditation varchar(20) NOT NULL DEFAULT 'NOT_ORDERED'
        CHECK (accreditation IN ('NOT_ORDERED', 'ORDERED', 'MADE', 'GIVEN'));
-- given wins over made: (true,true) and (false,true) are both GIVEN; no existing row becomes ORDERED.
UPDATE activist
   SET accreditation = CASE WHEN accreditation_given THEN 'GIVEN'
                            WHEN accreditation_made  THEN 'MADE'
                            ELSE 'NOT_ORDERED' END;
ALTER TABLE activist DROP COLUMN accreditation_made, DROP COLUMN accreditation_given;
