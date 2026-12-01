package tech.goksi.vdv.activist.export;

import java.time.Clock;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.activist.export.dto.ExportHistoryEntry;
import tech.goksi.vdv.common.web.PageResponse;
import tech.goksi.vdv.user.AppUserRepository;

/** Keeps the history of activist export attempts. */
@Service
public class ExportHistoryService {

  static final int MAX_PAGE_SIZE = 100;
  private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "exportedAt").and(Sort.by(Sort.Direction.DESC, "id"));

  private final ActivistExportLogRepository logs;
  private final AppUserRepository users;
  private final Clock clock;

  public ExportHistoryService(ActivistExportLogRepository logs, AppUserRepository users, Clock clock) {
    this.logs = logs;
    this.users = users;
    this.clock = clock;
  }

  @Transactional
  public void record(long userId, boolean onlyWithActions, boolean succeeded) {
    logs.save(new ActivistExportLog(users.getReferenceById(userId), onlyWithActions, succeeded, clock.instant()));
  }

  @Transactional(readOnly = true)
  public PageResponse<ExportHistoryEntry> list(int page, int size) {
    var request = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, MAX_PAGE_SIZE), NEWEST_FIRST);
    return PageResponse.of(logs.findAll(request), ExportHistoryEntry::of);
  }
}
