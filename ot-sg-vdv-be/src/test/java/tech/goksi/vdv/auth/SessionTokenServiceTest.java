package tech.goksi.vdv.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import tech.goksi.vdv.config.AppProperties;

class SessionTokenServiceTest {

  private static AppProperties props(String secret) {
    return new AppProperties(
        new AppProperties.Google("client"),
        "",
        new AppProperties.Jwt(secret),
        new AppProperties.Session(true, Duration.ofDays(7)));
  }

  @Test
  void issuedTokenHasSubjectAndSevenDayExpiry() {
    SessionTokenService service = new SessionTokenService(props("s".repeat(48)));

    String token = service.issue(42L);

    Jwt jwt = NimbusJwtDecoder.withSecretKey(service.key()).macAlgorithm(MacAlgorithm.HS256).build().decode(token);
    assertThat(jwt.getSubject()).isEqualTo("42");
    assertThat(jwt.getClaimAsString("iss")).isEqualTo(SessionTokenService.ISSUER);
    assertThat(Duration.between(jwt.getIssuedAt(), jwt.getExpiresAt())).isEqualTo(Duration.ofDays(7));
  }

  @Test
  void shortSecretFailsFast() {
    assertThatThrownBy(() -> new SessionTokenService(props("s".repeat(31)))).isInstanceOf(IllegalStateException.class);
  }

  @Test
  void missingSecretFailsFast() {
    assertThatThrownBy(() -> new SessionTokenService(props(null))).isInstanceOf(IllegalStateException.class);
  }
}
