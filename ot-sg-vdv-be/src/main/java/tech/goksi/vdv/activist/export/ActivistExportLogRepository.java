package tech.goksi.vdv.activist.export;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ActivistExportLogRepository extends JpaRepository<ActivistExportLog, Long> {

  /** Loads each page's users in the same query. */
  @Override
  @EntityGraph(attributePaths = "user")
  Page<ActivistExportLog> findAll(Pageable pageable);
}
