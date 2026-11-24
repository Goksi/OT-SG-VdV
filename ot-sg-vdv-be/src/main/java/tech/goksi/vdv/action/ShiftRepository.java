package tech.goksi.vdv.action;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ShiftRepository extends JpaRepository<Shift, Long> {

  /** Scalar lookup, so the shift itself is not loaded before the action lock is held. */
  @Query("select s.action.id from Shift s where s.id = :id")
  Optional<Long> findActionIdById(long id);
}
