package tech.goksi.vdv.common.error;

import org.springframework.http.HttpStatus;

/**
 * Machine-readable error codes sent as the {@code code} property of every problem response (contract §C2). The frontend
 * maps them to UI text; the English {@link #detail()} is for logs and developers only.
 */
public enum ErrorCode {
  INTERNAL(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected server error."),
  VALIDATION_FAILED(HttpStatus.BAD_REQUEST, "The request is invalid."),
  NOT_FOUND(HttpStatus.NOT_FOUND, "The resource does not exist."),
  UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "Sign-in required."),
  /**
   * 403 when a suspended user tries to sign in; the per-request session check sends it as 401 through
   * {@link ProblemWriter#write(jakarta.servlet.http.HttpServletResponse, ErrorCode, HttpStatus)}.
   */
  ACCOUNT_SUSPENDED(HttpStatus.FORBIDDEN, "The account is suspended."),
  FORBIDDEN(HttpStatus.FORBIDDEN, "Not allowed."),
  GOOGLE_TOKEN_INVALID(HttpStatus.UNAUTHORIZED, "The Google ID token is invalid."),
  PHONE_TAKEN(HttpStatus.CONFLICT, "An activist with this phone number already exists."),
  EMAIL_TAKEN(HttpStatus.CONFLICT, "An activist with this email already exists."),
  ACTION_FINISHED(HttpStatus.CONFLICT, "The action is finished and read-only."),
  TEAM_NOT_EMPTY(HttpStatus.CONFLICT, "The team still has members."),
  NOT_SIGNED_UP(HttpStatus.BAD_REQUEST, "The activist is not signed up for this shift."),
  TEAM_NOT_IN_SHIFT(HttpStatus.BAD_REQUEST, "The team does not belong to this shift."),
  ACTIVIST_NOT_FOUND(HttpStatus.NOT_FOUND, "One or more activists do not exist."),
  INVALID_USER_TRANSITION(HttpStatus.CONFLICT, "The user status does not allow this change."),
  CANNOT_SUSPEND_ADMIN(HttpStatus.CONFLICT, "Administrators cannot be suspended."),
  ACCREDITATION_NOT_ORDERABLE(HttpStatus.CONFLICT, "One or more activists are not in the NOT_ORDERED state.");

  private final HttpStatus status;
  private final String detail;

  ErrorCode(HttpStatus status, String detail) {
    this.status = status;
    this.detail = detail;
  }

  public HttpStatus status() {
    return status;
  }

  public String detail() {
    return detail;
  }
}
