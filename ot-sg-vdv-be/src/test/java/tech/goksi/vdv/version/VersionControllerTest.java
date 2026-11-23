package tech.goksi.vdv.version;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class VersionControllerTest {

  @Test
  void returnsTheConfiguredVersion() {
    assertThat(new VersionController("17-abc1234").version().version()).isEqualTo("17-abc1234");
  }
}
