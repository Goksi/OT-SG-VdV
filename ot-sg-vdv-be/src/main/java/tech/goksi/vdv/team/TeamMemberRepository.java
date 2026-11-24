package tech.goksi.vdv.team;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TeamMemberRepository extends JpaRepository<TeamMember, Long> {

  /** Members of the shifts' teams with their activists, sorted last, first, id (normalized names). */
  @Query(
      """
      select m from TeamMember m
        join fetch m.team t
        join fetch m.signup s
        join fetch s.activist a
      where t.shift.id in :shiftIds
      order by a.searchLastName, a.searchFirstName, a.id
      """)
  List<TeamMember> findByShiftIds(Collection<Long> shiftIds);
}
