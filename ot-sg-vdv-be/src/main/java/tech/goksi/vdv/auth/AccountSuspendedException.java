package tech.goksi.vdv.auth;

import org.springframework.security.core.AuthenticationException;

/** A valid session token whose user is now SUSPENDED; answered with 401 ACCOUNT_SUSPENDED and a cleared cookie. */
public class AccountSuspendedException extends AuthenticationException {

  public AccountSuspendedException() {
    super("Account suspended");
  }
}
