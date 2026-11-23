package tech.goksi.vdv.auth.dto;

import tech.goksi.vdv.user.AppUser;
import tech.goksi.vdv.user.UserRole;
import tech.goksi.vdv.user.UserStatus;

public record MeResponse(long id, String email, String displayName, UserRole role, UserStatus status) {

  public static MeResponse of(AppUser user) {
    return new MeResponse(user.getId(), user.getEmail(), user.getDisplayName(), user.getRole(), user.getStatus());
  }
}
