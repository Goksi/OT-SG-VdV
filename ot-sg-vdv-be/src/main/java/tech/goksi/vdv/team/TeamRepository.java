package tech.goksi.vdv.team;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TeamRepository extends JpaRepository<Team, Long> {

  List<Team> findByShiftIdInOrderByNumber(Collection<Long> shiftIds);

  /** Scalar lookup, so the team is not loaded before the action lock is held. */
  @Query("select t.shift.action.id from Team t where t.id = :id")
  Optional<Long> findActionIdById(long id);
}
