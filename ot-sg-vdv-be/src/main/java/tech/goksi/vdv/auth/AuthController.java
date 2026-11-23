package tech.goksi.vdv.auth;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tech.goksi.vdv.auth.dto.GoogleLoginRequest;
import tech.goksi.vdv.auth.dto.MeResponse;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.user.AppUser;
import tech.goksi.vdv.user.AppUserRepository;
import tech.goksi.vdv.user.LoginService;
import tech.goksi.vdv.user.UserStatus;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

  private final GoogleTokenVerifier verifier;
  private final LoginService loginService;
  private final SessionTokenService tokens;
  private final SessionCookies cookies;
  private final AppUserRepository users;

  public AuthController(
      GoogleTokenVerifier verifier,
      LoginService loginService,
      SessionTokenService tokens,
      SessionCookies cookies,
      AppUserRepository users) {
    this.verifier = verifier;
    this.loginService = loginService;
    this.tokens = tokens;
    this.cookies = cookies;
    this.users = users;
  }

  /**
   * Also renders the XSRF-TOKEN cookie: this endpoint is CSRF-exempt and the earlier anonymous /me was a 401, so
   * without it the SPA's first POST after signing in (logout, approve) would have no token.
   */
  @PostMapping("/google")
  public MeResponse google(
      @Valid @RequestBody GoogleLoginRequest request, CsrfToken csrfToken, HttpServletResponse response) {
    csrfToken.getToken();
    AppUser user = loginService.login(verifier.verify(request.credential()));
    if (user.getStatus() == UserStatus.SUSPENDED) {
      throw new ApiException(ErrorCode.ACCOUNT_SUSPENDED);
    }
    // Added to the servlet response so it sits next to the XSRF-TOKEN cookie the CSRF filter writes.
    response.addHeader(HttpHeaders.SET_COOKIE, cookies.create(tokens.issue(user.getId())).toString());
    return MeResponse.of(user);
  }

  /** The SPA's first call; touching the CSRF token makes Spring write the readable XSRF-TOKEN cookie. */
  @GetMapping("/me")
  public MeResponse me(@AuthenticationPrincipal AppUserPrincipal principal, CsrfToken csrfToken) {
    csrfToken.getToken();
    return MeResponse.of(users.findById(principal.id()).orElseThrow(() -> new ApiException(ErrorCode.UNAUTHENTICATED)));
  }

  @PostMapping("/logout")
  public ResponseEntity<Void> logout() {
    return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookies.clear().toString()).build();
  }
}
