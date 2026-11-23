package tech.goksi.vdv.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** {@code app.*} settings, filled from the env vars in contract §C5. */
@ConfigurationProperties("app")
public record AppProperties(Google google, String bootstrapAdminEmail, Jwt jwt, Session session) {

  public record Google(String clientId) {}

  public record Jwt(String secret) {}

  public record Session(boolean cookieSecure, Duration ttl) {}
}
