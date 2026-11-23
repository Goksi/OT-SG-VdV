package tech.goksi.vdv.auth;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Component;
import tech.goksi.vdv.config.AppProperties;

/** Issues the app's own HS256 session JWT ({@code iss=ot-sg-vdv}, {@code sub=userId}, fixed 7-day lifetime, D4). */
@Component
public class SessionTokenService {

  public static final String ISSUER = "ot-sg-vdv";
  static final int MIN_SECRET_BYTES = 32;

  private final SecretKey key;
  private final JwtEncoder encoder;
  private final Duration ttl;

  public SessionTokenService(AppProperties properties) {
    String secret = properties.jwt() == null ? null : properties.jwt().secret();
    byte[] bytes = secret == null ? new byte[0] : secret.getBytes(StandardCharsets.UTF_8);
    if (bytes.length < MIN_SECRET_BYTES) {
      throw new IllegalStateException("JWT_SECRET must be at least " + MIN_SECRET_BYTES + " bytes");
    }
    this.key = new SecretKeySpec(bytes, "HmacSHA256");
    this.encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
    this.ttl = properties.session() == null || properties.session().ttl() == null
        ? Duration.ofDays(7)
        : properties.session().ttl();
  }

  public String issue(long userId) {
    Instant now = Instant.now();
    JwtClaimsSet claims =
        JwtClaimsSet.builder()
            .issuer(ISSUER)
            .subject(Long.toString(userId))
            .issuedAt(now)
            .expiresAt(now.plus(ttl))
            .build();
    JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
    return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
  }

  public SecretKey key() {
    return key;
  }

  public Duration ttl() {
    return ttl;
  }
}
