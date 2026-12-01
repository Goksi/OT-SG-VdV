package tech.goksi.vdv.activist;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface ActivistRepository extends JpaRepository<Activist, Long>, JpaSpecificationExecutor<Activist> {

  @Query("select a from Activist a where a.id = :id and a.deletedAt is null")
  Optional<Activist> findLiveById(long id);

  /**
   * Same as {@link #findLiveByIdIn} but row-locks the activists. Locks are taken in id order, which prevents deadlocks
   * between concurrent {@code add} calls; it does not make other lock orders safe.
   */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select a from Activist a where a.id in :ids and a.deletedAt is null order by a.id")
  List<Activist> findLiveByIdInForUpdate(Collection<Long> ids);

  @Query("select a from Activist a where a.id in :ids and a.deletedAt is null")
  List<Activist> findLiveByIdIn(Collection<Long> ids);

  /** Bulk update skips {@code @PreUpdate}, so {@code updatedAt} is set explicitly. */
  @Modifying
  @Query(
      """
      update Activist a set a.accreditation = tech.goksi.vdv.activist.Accreditation.ORDERED, a.updatedAt = :now
      where a.id in :ids and a.deletedAt is null and a.accreditation = tech.goksi.vdv.activist.Accreditation.NOT_ORDERED
      """)
  int markOrdered(Collection<Long> ids, Instant now);

  @Query("select a from Activist a where a.phone = :phone and a.deletedAt is null")
  Optional<Activist> findLiveByPhone(String phone);

  @Query("select a from Activist a where a.phone in :phones and a.deletedAt is null")
  List<Activist> findLiveByPhoneIn(Collection<String> phones);

  /** Live activists whose normalized first or last name equals the (already normalized) token. */
  @Query(
      "select a from Activist a where (a.searchFirstName = :token or a.searchLastName = :token) and a.deletedAt is null")
  List<Activist> findLiveByFirstOrLast(String token);

  /** Live activists whose normalized "first last" is one of the (already normalized) full names. */
  @Query(
      "select a from Activist a where concat(a.searchFirstName, ' ', a.searchLastName) in :fullNames"
          + " and a.deletedAt is null")
  List<Activist> findLiveByFullNames(Collection<String> fullNames);

  @Query("select a from Activist a where lower(a.email) = lower(:email) and a.deletedAt is null")
  Optional<Activist> findLiveByEmail(String email);

  /** Live activists for the xlsx export, ordered by normalized last then first name. */
  @Query(
      """
      select a from Activist a
      where a.deletedAt is null and (:onlyWithActions = false or a.actionCount > 0)
      order by a.searchLastName, a.searchFirstName, a.id
      """)
  List<Activist> findLiveForExport(boolean onlyWithActions);
}
