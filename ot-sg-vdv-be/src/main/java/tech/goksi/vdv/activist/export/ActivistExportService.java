package tech.goksi.vdv.activist.export;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.action.ParticipationRepository;
import tech.goksi.vdv.action.ShiftCountByDate;
import tech.goksi.vdv.activist.Activist;
import tech.goksi.vdv.activist.ActivistRepository;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.user.AppUser;
import tech.goksi.vdv.user.AppUserRepository;

/** Builds the activists xlsx: live activists with their finished-action shifts per date. */
@Service
public class ActivistExportService {

  private static final ZoneId BELGRADE = ZoneId.of("Europe/Belgrade");
  private static final DateTimeFormatter HEADER_TIME = DateTimeFormatter.ofPattern("dd.MM.yyyy. HH:mm");
  private static final DateTimeFormatter FILE_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd-HHmm");

  private final ActivistRepository activists;
  private final ParticipationRepository participations;
  private final AppUserRepository users;
  private final Clock clock;
  private final ActivistExportWorkbook workbook = new ActivistExportWorkbook();

  public ActivistExportService(
      ActivistRepository activists, ParticipationRepository participations, AppUserRepository users, Clock clock) {
    this.activists = activists;
    this.participations = participations;
    this.users = users;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  public ActivistExport export(long userId, boolean onlyWithActions) {
    AppUser user = users.findById(userId).orElseThrow(() -> new ApiException(ErrorCode.UNAUTHENTICATED));
    Instant now = clock.instant();
    ZonedDateTime time = now.atZone(BELGRADE);

    Map<Long, Map<LocalDate, Integer>> shifts = new HashMap<>();
    for (ShiftCountByDate count : participations.countShiftsByActivistAndDate()) {
      shifts
          .computeIfAbsent(count.activistId(), id -> new HashMap<>())
          .put(count.date(), Math.toIntExact(count.shifts()));
    }

    List<ActivistExportRow> rows =
        activists.findLiveForExport(onlyWithActions).stream()
            .map(a -> toRow(a, shifts.getOrDefault(a.getId(), Map.of())))
            .toList();

    byte[] content = workbook.render(user.getDisplayName(), HEADER_TIME.format(time), rows);
    return new ActivistExport("stari-grad-aktivisti-eksport-" + FILE_TIME.format(time) + ".xlsx", content);
  }

  private static ActivistExportRow toRow(Activist a, Map<LocalDate, Integer> shiftsByDate) {
    return new ActivistExportRow(a.getFirstName(), a.getLastName(), a.getPhone(), a.getEmail(), shiftsByDate);
  }
}
