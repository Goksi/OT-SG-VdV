package tech.goksi.vdv.activist.order;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import tech.goksi.vdv.activist.Activist;

public interface AccreditationDraftRepository extends JpaRepository<AccreditationDraft, Long> {

  /** Live NOT_ORDERED activists in the draft, ordered like the activist list. Stale rows are not returned. */
  @Query(
      """
      select a from Activist a, AccreditationDraft d
      where d.activistId = a.id and a.deletedAt is null and a.accreditation = tech.goksi.vdv.activist.Accreditation.NOT_ORDERED
      order by a.searchLastName, a.searchFirstName, a.id
      """)
  List<Activist> findOrderableDraftActivists();

  @Modifying
  @Query(
      value =
          "INSERT INTO accreditation_order_draft (activist_id, added_at) VALUES (:activistId, :addedAt)"
              + " ON CONFLICT (activist_id) DO NOTHING",
      nativeQuery = true)
  int insertIgnore(long activistId, Instant addedAt);

  @Modifying
  @Query("delete from AccreditationDraft d where d.activistId in :ids")
  void deleteByActivistIdIn(Collection<Long> ids);
}
