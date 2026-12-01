package tech.goksi.vdv.activist.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.support.IntegrationTest;

/** Not {@code @Transactional}: the add and the concurrent accreditation change run in separate real transactions. */
@IntegrationTest
class AccreditationDraftConcurrencyIT {

  @Autowired AccreditationOrderService service;
  @Autowired JdbcTemplate jdbc;
  @Autowired TransactionTemplate tx;

  long activistId;

  @BeforeEach
  void setUp() {
    clean();
    activistId =
        jdbc.queryForObject(
            """
            insert into activist (first_name, last_name, search_first_name, search_last_name, phone, type, gender)
            values ('Име', 'Презиме', 'име', 'презиме', '+381641234567', 'STUDENT', 'MALE') returning id
            """,
            Long.class);
  }

  @AfterEach
  void clean() {
    jdbc.execute("TRUNCATE accreditation_order_draft, activist CASCADE");
  }

  /**
   * A concurrent transaction holds the activist row and is about to set it to MADE (and drop it from the draft). The
   * add must block on that row lock and, once it commits, see MADE and answer 409 instead of leaving a draft row.
   */
  @Test
  void add_concurrentWithUpdateToMade_leavesNoDraftRow() throws Exception {
    CountDownLatch locked = new CountDownLatch(1);
    CountDownLatch release = new CountDownLatch(1);
    ExecutorService pool = Executors.newFixedThreadPool(2);
    try {
      Future<?> updater =
          pool.submit(
              () ->
                  tx.executeWithoutResult(
                      status -> {
                        jdbc.update("update activist set accreditation = 'MADE' where id = ?", activistId);
                        jdbc.update("delete from accreditation_order_draft where activist_id = ?", activistId);
                        locked.countDown();
                        try {
                          release.await();
                        } catch (InterruptedException e) {
                          Thread.currentThread().interrupt();
                        }
                      }));
      assertThat(locked.await(10, TimeUnit.SECONDS)).isTrue();

      Future<?> add = pool.submit(() -> service.add(List.of(activistId)));
      long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
      boolean waiting = false;
      while (!waiting && System.nanoTime() < deadline) {
        waiting =
            jdbc.queryForObject(
                    "select count(*) from pg_stat_activity where wait_event_type = 'Lock' and query ilike '%for % update%'",
                    Integer.class)
                > 0;
        if (!waiting) {
          Thread.sleep(50);
        }
      }
      assertThat(waiting).as("add blocks on the activist row lock").isTrue();
      assertThat(add.isDone()).isFalse();

      release.countDown();
      updater.get(10, TimeUnit.SECONDS);
      assertThat(org.assertj.core.api.Assertions.catchThrowable(() -> add.get(10, TimeUnit.SECONDS)))
          .hasCauseInstanceOf(ApiException.class)
          .satisfies(e -> assertThat(((ApiException) e.getCause()).code()).isEqualTo(ErrorCode.ACCREDITATION_NOT_ORDERABLE));
    } finally {
      release.countDown();
      pool.shutdownNow();
    }

    assertThat(jdbc.queryForObject("select count(*) from accreditation_order_draft", Integer.class)).isZero();
  }
}
