package tech.goksi.vdv.activist;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface ActivistRepository extends JpaRepository<Activist, Long>, JpaSpecificationExecutor<Activist> {

  @Query("select a from Activist a where a.id = :id and a.deletedAt is null")
  Optional<Activist> findLiveById(long id);

  @Query("select a from Activist a where a.id in :ids and a.deletedAt is null")
  List<Activist> findLiveByIdIn(Collection<Long> ids);

  @Query("select a from Activist a where a.phone = :phone and a.deletedAt is null")
  Optional<Activist> findLiveByPhone(String phone);

  @Query("select a from Activist a where lower(a.email) = lower(:email) and a.deletedAt is null")
  Optional<Activist> findLiveByEmail(String email);
}
