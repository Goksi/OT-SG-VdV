package tech.goksi.vdv.signup;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface ShiftSignupRepository extends JpaRepository<ShiftSignup, Long> {

  /** Sign-ups of the shifts with their activists, sorted last, first, id (normalized names). */
  @Query(
      """
      select s from ShiftSignup s join fetch s.activist a
      where s.shift.id in :shiftIds
      order by a.searchLastName, a.searchFirstName, a.id
      """)
  List<ShiftSignup> findByShiftIds(Collection<Long> shiftIds);

  Optional<ShiftSignup> findByShiftIdAndActivistId(long shiftId, long activistId);

  @Query("select s.activist.id from ShiftSignup s where s.shift.id = :shiftId and s.activist.id in :activistIds")
  Set<Long> findSignedUpActivistIds(long shiftId, Collection<Long> activistIds);

  @Query(
      """
      select new tech.goksi.vdv.signup.ActionSignupCount(s.shift.action.id, count(distinct s.activist.id))
      from ShiftSignup s
      where s.shift.action.id in :actionIds
      group by s.shift.action.id
      """)
  List<ActionSignupCount> countDistinctActivists(Collection<Long> actionIds);

  /** Returns the number of rows removed (team membership goes with it via the FK cascade). */
  @Modifying
  @Query("delete from ShiftSignup s where s.shift.id = :shiftId and s.activist.id = :activistId")
  int deleteByShiftAndActivist(long shiftId, long activistId);

  /** Soft-delete cleanup (D16): only sign-ups of ACTIVE actions go; team memberships cascade via the FK. */
  @Modifying
  @Query(
      value =
          """
          DELETE FROM shift_signup
          WHERE activist_id = :activistId
            AND shift_id IN (SELECT sh.id FROM shift sh JOIN action a ON a.id = sh.action_id WHERE a.status = 'ACTIVE')
          """,
      nativeQuery = true)
  int deleteActiveByActivistId(long activistId);
}
