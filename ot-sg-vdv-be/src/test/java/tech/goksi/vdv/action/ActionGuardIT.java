package tech.goksi.vdv.action;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.support.IntegrationTest;

@IntegrationTest
class ActionGuardIT {

  @Autowired ActionGuard guard;
  @Autowired TransactionTemplate tx;
  @Autowired JdbcTemplate jdbc;

  @BeforeEach
  void clean() {
    jdbc.execute("TRUNCATE action, activist CASCADE");
  }

  @Test
  void unknownShiftIsNotFound() {
    assertThatThrownBy(() -> tx.executeWithoutResult(s -> guard.lockActiveByShift(987654L)))
        .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo(ErrorCode.NOT_FOUND));
  }

  @Test
  void unknownTeamIsNotFound() {
    assertThatThrownBy(() -> tx.executeWithoutResult(s -> guard.lockActiveByTeam(987654L)))
        .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo(ErrorCode.NOT_FOUND));
  }
}
