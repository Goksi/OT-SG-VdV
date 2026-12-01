package tech.goksi.vdv.activist.export.dto;

import java.time.Instant;
import tech.goksi.vdv.activist.export.ActivistExportLog;

/** One row of the export history. {@code userDisplayName} is null once the user has been deleted. */
public record ExportHistoryEntry(
    long id, String userDisplayName, Instant exportedAt, boolean onlyWithActions, boolean succeeded) {

  public static ExportHistoryEntry of(ActivistExportLog log) {
    return new ExportHistoryEntry(
        log.getId(),
        log.getUser() == null ? null : log.getUser().getDisplayName(),
        log.getExportedAt(),
        log.isOnlyWithActions(),
        log.isSucceeded());
  }
}
