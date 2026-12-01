package tech.goksi.vdv.activist.order;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.activist.Accreditation;
import tech.goksi.vdv.activist.Activist;
import tech.goksi.vdv.activist.ActivistRepository;
import tech.goksi.vdv.activist.order.dto.DraftEntry;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;

/** The single shared draft of activists whose accreditation is yet to be ordered. */
@Service
public class AccreditationOrderService {

  private final AccreditationDraftRepository drafts;
  private final ActivistRepository activists;
  private final Clock clock;

  public AccreditationOrderService(AccreditationDraftRepository drafts, ActivistRepository activists, Clock clock) {
    this.drafts = drafts;
    this.activists = activists;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  public List<DraftEntry> draft() {
    return drafts.findOrderableDraftActivists().stream().map(DraftEntry::of).toList();
  }

  /**
   * Adds the activists (idempotent). Everything is checked before anything is inserted. The activist rows are locked
   * for the transaction, so a concurrent accreditation change either commits first (seen here as 409) or waits and
   * then drops the new draft row.
   */
  @Transactional
  public List<DraftEntry> add(List<Long> ids) {
    Set<Long> distinct = Set.copyOf(ids);
    List<Activist> found = activists.findLiveByIdInForUpdate(distinct);
    if (found.size() != distinct.size()) {
      throw new ApiException(ErrorCode.ACTIVIST_NOT_FOUND);
    }
    if (found.stream().anyMatch(a -> a.getAccreditation() != Accreditation.NOT_ORDERED)) {
      throw new ApiException(ErrorCode.ACCREDITATION_NOT_ORDERABLE);
    }
    Instant now = clock.instant();
    for (Long id : distinct) {
      drafts.insertIgnore(id, now);
    }
    return draft();
  }

  /**
   * Marks exactly the copied activists ORDERED (those still live and NOT_ORDERED; unknown ids are ignored) and drops
   * them from the draft. Activists added to the draft after the copy stay in it.
   */
  @Transactional
  public List<DraftEntry> order(List<Long> ids) {
    Set<Long> distinct = Set.copyOf(ids);
    activists.markOrdered(distinct, clock.instant());
    drafts.deleteByActivistIdIn(distinct);
    return draft();
  }

  /** Idempotent. */
  @Transactional
  public void remove(long activistId) {
    drafts.deleteByActivistIdIn(Set.of(activistId));
  }

  /** Called when an activist leaves NOT_ORDERED or is deleted, so a later return to NOT_ORDERED does not resurrect it. */
  @Transactional
  public void dropFromDraft(long activistId) {
    remove(activistId);
  }
}
