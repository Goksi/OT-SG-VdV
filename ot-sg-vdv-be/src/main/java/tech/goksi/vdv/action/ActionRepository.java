package tech.goksi.vdv.action;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface ActionRepository extends JpaRepository<Action, Long> {

  /** {@code SELECT ... FOR UPDATE}: serializes mutations and finishing on one action. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select a from Action a where a.id = :id")
  Optional<Action> findByIdForUpdate(long id);

  /**
   * Row-locks (ascending id, so concurrent callers cannot deadlock) the ACTIVE actions the activist is signed up to.
   * Status is re-evaluated after a wait for the lock, so an action finished meanwhile is skipped.
   */
  @Query(
      value =
          """
          SELECT a.id FROM action a
          WHERE a.status = 'ACTIVE'
            AND a.id IN (SELECT sh.action_id FROM shift sh JOIN shift_signup su ON su.shift_id = sh.id
                         WHERE su.activist_id = :activistId)
          ORDER BY a.id
          FOR UPDATE
          """,
      nativeQuery = true)
  List<Long> lockActiveByActivistId(long activistId);

  @EntityGraph(attributePaths = "shifts")
  List<Action> findByStatus(ActionStatus status, Sort sort);
}
