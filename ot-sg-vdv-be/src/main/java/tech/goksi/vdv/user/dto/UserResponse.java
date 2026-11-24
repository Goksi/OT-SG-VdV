package tech.goksi.vdv.user.dto;

import java.time.Instant;
import tech.goksi.vdv.user.AppUser;
import tech.goksi.vdv.user.UserRole;
import tech.goksi.vdv.user.UserStatus;

public record UserResponse(
    long id, String email, String displayName, UserRole role, UserStatus status, Instant createdAt) {

  public static UserResponse of(AppUser user) {
    return new UserResponse(
        user.getId(), user.getEmail(), user.getDisplayName(), user.getRole(), user.getStatus(), user.getCreatedAt());
  }
}
