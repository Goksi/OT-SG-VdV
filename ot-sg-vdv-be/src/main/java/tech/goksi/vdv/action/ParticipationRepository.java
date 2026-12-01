package tech.goksi.vdv.action;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface ParticipationRepository extends JpaRepository<Participation, Long> {

  /** Newest action first (date, then id, descending), shifts of one action by number. */
  @Query(
      """
      select p from Participation p join fetch p.action a
      where p.activistId = :activistId
      order by a.date desc, a.id desc, p.shiftNumber asc
      """)
  List<Participation> findByActivistIdWithAction(long activistId);

  /** One row per (activist, shift) in a team of this action; a repeat row is ignored, which only prevents duplicate rows; double counting is prevented by the action row lock plus the FINISHED check in the caller. */
  @Modifying
  @Query(
      value =
          """
          INSERT INTO participation (activist_id, action_id, shift_id, shift_number, team_number)
          SELECT su.activist_id, s.action_id, s.id, s.number, t.number
          FROM team_member tm
          JOIN shift_signup su ON su.id = tm.signup_id
          JOIN team t ON t.id = tm.team_id
          JOIN shift s ON s.id = su.shift_id
          WHERE s.action_id = :actionId
          ON CONFLICT (activist_id, shift_id) DO NOTHING
          """,
      nativeQuery = true)
  int insertForAction(long actionId);

  /**
   * +1 per participation row of the action, so a double-shift activist gets +2. Counts every row, so it must run
   * exactly once per action: the action row lock and FINISHED check in the caller guarantee that, not the unique key.
   */
  @Modifying
  @Query(
      value =
          """
          UPDATE activist a SET action_count = a.action_count + p.n
          FROM (SELECT activist_id, count(*) AS n FROM participation WHERE action_id = :actionId GROUP BY activist_id) p
          WHERE a.id = p.activist_id
          """,
      nativeQuery = true)
  int incrementActionCounts(long actionId);

  /** Shifts worked per activist and action date, finished actions only. */
  @Query(
      """
      select new tech.goksi.vdv.action.ShiftCountByDate(p.activistId, a.date, count(p))
      from Participation p join p.action a
      where a.status = tech.goksi.vdv.action.ActionStatus.FINISHED
      group by p.activistId, a.date
      """)
  List<ShiftCountByDate> countShiftsByActivistAndDate();
}
