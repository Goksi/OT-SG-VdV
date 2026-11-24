package tech.goksi.vdv.activist.dto;

import tech.goksi.vdv.activist.ActivistType;
import tech.goksi.vdv.activist.Gender;

/** Query parameters of {@code GET /api/activists}; every {@code null} field means "no filter". */
public record ActivistFilter(
    String q,
    ActivistType type,
    Gender gender,
    Boolean trainingCompleted,
    Boolean accreditationMade,
    Boolean accreditationGiven,
    Boolean whatsappJoined) {}
