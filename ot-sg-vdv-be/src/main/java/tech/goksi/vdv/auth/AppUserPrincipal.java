package tech.goksi.vdv.auth;

import tech.goksi.vdv.user.UserRole;
import tech.goksi.vdv.user.UserStatus;

/** The signed-in user as loaded from the DB on this request; inject with {@code @AuthenticationPrincipal}. */
public record AppUserPrincipal(long id, UserRole role, UserStatus status) {}
