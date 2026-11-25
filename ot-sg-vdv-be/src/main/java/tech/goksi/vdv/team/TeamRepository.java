package tech.goksi.vdv.team;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface TeamRepository extends JpaRepository<Team, Long> {

  List<Team> findByShiftIdInOrderByNumber(Collection<Long> shiftIds);

  /** Executes immediately; members go with the teams via the FK cascade. */
  @Modifying
  @Query("delete from Team t where t.shift.id = :shiftId")
  void deleteByShiftId(long shiftId);

  /** Scalar lookup, so the team is not loaded before the action lock is held. */
  @Query("select t.shift.action.id from Team t where t.id = :id")
  Optional<Long> findActionIdById(long id);
}
