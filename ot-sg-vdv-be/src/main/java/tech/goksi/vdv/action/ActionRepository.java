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

  @EntityGraph(attributePaths = "shifts")
  List<Action> findByStatus(ActionStatus status, Sort sort);
}
