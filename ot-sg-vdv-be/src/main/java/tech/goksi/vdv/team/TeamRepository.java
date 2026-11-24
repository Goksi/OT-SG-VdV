package tech.goksi.vdv.team;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TeamRepository extends JpaRepository<Team, Long> {

  List<Team> findByShiftIdInOrderByNumber(Collection<Long> shiftIds);
}
