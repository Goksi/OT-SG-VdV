package tech.goksi.vdv.activist.export;

import java.time.Clock;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.user.AppUserRepository;

/** Keeps the history of activist export attempts. */
@Service
public class ExportHistoryService {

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
}
