package tech.goksi.vdv.team.dto;

/** Absent (null) fields are left unchanged. */
public record TeamPatchRequest(Boolean materialGiven, Boolean buildingTagGiven) {}
