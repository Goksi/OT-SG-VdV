package tech.goksi.vdv.team;

import tech.goksi.vdv.activist.ActivistType;
import tech.goksi.vdv.activist.Gender;

/** Input of {@link TeamGenerator}; {@code sortKey} is {@code searchLastName + " " + searchFirstName}. */
public record TeamCandidate(long activistId, ActivistType type, Gender gender, String sortKey) {}
