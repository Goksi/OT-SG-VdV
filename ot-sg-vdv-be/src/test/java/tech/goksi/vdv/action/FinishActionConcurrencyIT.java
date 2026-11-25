package tech.goksi.vdv.action;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import tech.goksi.vdv.activist.ActivistService;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.support.IntegrationTest;

/** Not {@code @Transactional}: the two finishes must run in real, separate transactions. */
@IntegrationTest
class FinishActionConcurrencyIT {

  @Autowired FinishActionService finishService;
  @Autowired JdbcTemplate jdbc;
  @Autowired ActivistService activistService;
  @Autowired TransactionTemplate tx;

  long actionId;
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
    actionId =
        jdbc.queryForObject(
            "insert into action (name, action_date, location) values ('Акција', '2026-12-01', 'Дорћол') returning id",
            Long.class);
    for (int shiftNumber = 1; shiftNumber <= 2; shiftNumber++) {
      long shift =
          jdbc.queryForObject(
              "insert into shift (action_id, number) values (?, ?) returning id", Long.class, actionId, shiftNumber);
      long signup =
          jdbc.queryForObject(
              "insert into shift_signup (shift_id, activist_id) values (?, ?) returning id",
              Long.class,
              shift,
              activistId);
      long team =
          jdbc.queryForObject("insert into team (shift_id, number) values (?, 1) returning id", Long.class, shift);
      jdbc.update("insert into team_member (team_id, signup_id) values (?, ?)", team, signup);
    }
  }

  @AfterEach
  void clean() {
    jdbc.execute("TRUNCATE action, activist CASCADE");
  }

  @Test
  void concurrentFinishIncrementsOnce() throws Exception {
    CountDownLatch go = new CountDownLatch(1);
    Callable<Object> finish =
        () -> {
          go.await();
          try {
            return finishService.finish(actionId);
          } catch (ApiException e) {
            return e;
          }
        };
    ExecutorService pool = Executors.newFixedThreadPool(2);
    try {
      List<Future<Object>> futures = new ArrayList<>();
      futures.add(pool.submit(finish));
      futures.add(pool.submit(finish));
      go.countDown();
      List<Object> outcomes = new ArrayList<>();
      for (Future<Object> future : futures) {
        outcomes.add(future.get());
      }

      assertThat(outcomes.stream().filter(o -> !(o instanceof ApiException)).count()).isEqualTo(1);
      assertThat(outcomes)
          .filteredOn(o -> o instanceof ApiException)
          .singleElement()
          .satisfies(e -> assertThat(((ApiException) e).code()).isEqualTo(ErrorCode.ACTION_FINISHED));
    } finally {
      pool.shutdownNow();
    }

    assertThat(jdbc.queryForObject("select action_count from activist where id = ?", Integer.class, activistId))
        .isEqualTo(2);
    assertThat(jdbc.queryForObject("select count(*) from participation where activist_id = ?", Integer.class, activistId))
        .isEqualTo(2);
  }

  /**
   * Holds the action's row lock in a separate transaction (what a finish in flight does), starts the soft delete,
   * and only releases after the delete has demonstrably blocked on that lock; the delete then sees FINISHED.
   */
  @Test
  void softDeleteWaitsForActionLockAndKeepsFinishedMembership() throws Exception {
    CountDownLatch locked = new CountDownLatch(1);
    CountDownLatch release = new CountDownLatch(1);
    ExecutorService pool = Executors.newFixedThreadPool(2);
    try {
      Future<?> holder =
          pool.submit(
              () ->
                  tx.executeWithoutResult(
                      status -> {
                        jdbc.queryForObject("select id from action where id = ? for update", Long.class, actionId);
                        locked.countDown();
                        try {
                          release.await();
                        } catch (InterruptedException e) {
                          Thread.currentThread().interrupt();
                        }
                        jdbc.update("insert into participation (activist_id, action_id, shift_id, shift_number, team_number)"
                            + " select su.activist_id, s.action_id, s.id, s.number, 1 from shift_signup su"
                            + " join shift s on s.id = su.shift_id where s.action_id = ?", actionId);
                        jdbc.update("update activist set action_count = 2 where id = ?", activistId);
                        jdbc.update("update action set status = 'FINISHED', finished_at = now() where id = ?", actionId);
                      }));
      assertThat(locked.await(10, java.util.concurrent.TimeUnit.SECONDS)).isTrue();

      Future<?> delete = pool.submit(() -> activistService.softDelete(activistId));
      // The delete must be blocked on the action lock, not finished.
      long deadline = System.nanoTime() + java.util.concurrent.TimeUnit.SECONDS.toNanos(10);
      boolean waiting = false;
      while (!waiting && System.nanoTime() < deadline) {
        waiting =
            jdbc.queryForObject(
                    "select count(*) from pg_stat_activity where wait_event_type = 'Lock' and query ilike '%for update%'",
                    Integer.class)
                > 0;
        if (!waiting) {
          Thread.sleep(50);
        }
      }
      assertThat(waiting).as("soft delete blocks on the action row lock").isTrue();
      assertThat(delete.isDone()).isFalse();

      release.countDown();
      holder.get(10, java.util.concurrent.TimeUnit.SECONDS);
      delete.get(10, java.util.concurrent.TimeUnit.SECONDS);
    } finally {
      release.countDown();
      pool.shutdownNow();
    }

    assertThat(jdbc.queryForObject("select count(*) from shift_signup where activist_id = ?", Integer.class, activistId))
        .isEqualTo(2);
    assertThat(jdbc.queryForObject("select count(*) from team_member", Integer.class)).isEqualTo(2);
    assertThat(jdbc.queryForObject("select count(*) from participation where activist_id = ?", Integer.class, activistId))
        .isEqualTo(2);
    assertThat(jdbc.queryForObject("select action_count from activist where id = ?", Integer.class, activistId))
        .isEqualTo(2);
    assertThat(jdbc.queryForObject("select deleted_at is not null from activist where id = ?", Boolean.class, activistId))
        .isTrue();
  }
}
