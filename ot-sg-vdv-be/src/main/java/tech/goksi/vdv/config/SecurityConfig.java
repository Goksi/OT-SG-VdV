package tech.goksi.vdv.config;

import static org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.pathPattern;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationProvider;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.authentication.AuthenticationEntryPointFailureHandler;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import tech.goksi.vdv.auth.AccountSuspendedException;
import tech.goksi.vdv.auth.AppUserAuthenticationConverter;
import tech.goksi.vdv.auth.CookieBearerTokenResolver;
import tech.goksi.vdv.auth.SessionCookies;
import tech.goksi.vdv.auth.SessionTokenService;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.common.error.ProblemWriter;
import tech.goksi.vdv.user.AppUserRepository;

/** Cookie-JWT resource server with the matcher table from contract §C3. */
@Configuration
public class SecurityConfig {

  /** Reachable without signing in; the session cookie is not even read on these. */
  static final RequestMatcher PUBLIC =
      new OrRequestMatcher(
          pathPattern(HttpMethod.POST, "/api/auth/google"),
          pathPattern(HttpMethod.GET, "/api/version"),
          pathPattern(HttpMethod.GET, "/actuator/health"),
          pathPattern(HttpMethod.GET, "/actuator/health/**"));

  @Bean
  SecurityFilterChain securityFilterChain(
      HttpSecurity http,
      JwtDecoder sessionJwtDecoder,
      AppUserRepository users,
      ProblemWriter problems,
      SessionCookies cookies)
      throws Exception {
    AppUserAuthenticationConverter converter = new AppUserAuthenticationConverter(users);
    AuthenticationEntryPoint entryPoint = (request, response, ex) -> unauthorized(request, response, ex, problems, cookies);
    AccessDeniedHandler accessDenied = (request, response, ex) -> problems.write(response, ErrorCode.FORBIDDEN);

    // Wired by hand instead of http.oauth2ResourceServer(): that DSL exempts every request carrying a bearer token from
    // CSRF, which is only safe for Authorization headers. Our token is a cookie the browser sends on its own, so CSRF
    // must stay on for it.
    JwtAuthenticationProvider provider = new JwtAuthenticationProvider(sessionJwtDecoder);
    provider.setJwtAuthenticationConverter(converter);
    BearerTokenAuthenticationFilter bearer = new BearerTokenAuthenticationFilter(new ProviderManager(provider));
    bearer.setBearerTokenResolver(new CookieBearerTokenResolver(PUBLIC));
    bearer.setAuthenticationFailureHandler(new AuthenticationEntryPointFailureHandler(entryPoint));

    http.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .csrf(c -> c.spa().ignoringRequestMatchers(pathPattern(HttpMethod.POST, "/api/auth/google")))
        .httpBasic(b -> b.disable())
        .formLogin(f -> f.disable())
        .logout(l -> l.disable())
        .requestCache(r -> r.disable())
        .anonymous(a -> a.disable())
        .addFilter(bearer)
        .exceptionHandling(e -> e.authenticationEntryPoint(entryPoint).accessDeniedHandler(accessDenied))
        .authorizeHttpRequests(
            auth ->
                auth.dispatcherTypeMatchers(DispatcherType.ERROR, DispatcherType.FORWARD).permitAll()
                    .requestMatchers(PUBLIC).permitAll()
                    .requestMatchers(HttpMethod.GET, "/api/auth/me").authenticated()
                    .requestMatchers(HttpMethod.POST, "/api/auth/logout").authenticated()
                    .requestMatchers("/api/users/**").hasRole("ADMINISTRATOR")
                    .requestMatchers("/api/exports/**").hasRole("ADMINISTRATOR")
                    .requestMatchers("/api/activists/**", "/api/actions/**", "/api/shifts/**", "/api/teams/**",
                        "/api/accreditation-orders/**")
                    .hasRole("COORDINATOR")
                    .anyRequest().denyAll());
    return http.build();
  }

  @Bean
  JwtDecoder sessionJwtDecoder(SessionTokenService tokens) {
    NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(tokens.key()).macAlgorithm(MacAlgorithm.HS256).build();
    decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(SessionTokenService.ISSUER));
    return decoder;
  }

  /**
   * 401 for every failed or missing sign-in. A presented cookie that no longer works (revoked, expired, suspended) is
   * cleared so the browser stops sending it.
   */
  private static void unauthorized(
      HttpServletRequest request,
      HttpServletResponse response,
      AuthenticationException ex,
      ProblemWriter problems,
      SessionCookies cookies)
      throws IOException {
    boolean suspended = ex instanceof AccountSuspendedException;
    if (suspended || hasSessionCookie(request)) {
      response.addHeader(HttpHeaders.SET_COOKIE, cookies.clear().toString());
    }
    problems.write(response, suspended ? ErrorCode.ACCOUNT_SUSPENDED : ErrorCode.UNAUTHENTICATED, HttpStatus.UNAUTHORIZED);
  }

  private static boolean hasSessionCookie(HttpServletRequest request) {
    if (request.getCookies() == null) {
      return false;
    }
    for (var cookie : request.getCookies()) {
      if (SessionCookies.NAME.equals(cookie.getName())) {
        return true;
      }
    }
    return false;
  }
}
