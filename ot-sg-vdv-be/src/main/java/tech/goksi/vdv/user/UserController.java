package tech.goksi.vdv.user;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tech.goksi.vdv.user.dto.UserResponse;

/** {@code /api/users/**} is Administrator-only (SecurityConfig). */
@RestController
@RequestMapping("/api/users")
public class UserController {

  private final UserAdminService service;

  public UserController(UserAdminService service) {
    this.service = service;
  }

  @GetMapping
  public List<UserResponse> list(@RequestParam(required = false) UserStatus status) {
    return service.list(status);
  }

  @PostMapping("/{id}/approve")
  public UserResponse approve(@PathVariable long id) {
    return service.approve(id);
  }

  @PostMapping("/{id}/reject")
  public UserResponse reject(@PathVariable long id) {
    return service.reject(id);
  }

  @PostMapping("/{id}/promote")
  public UserResponse promote(@PathVariable long id) {
    return service.promote(id);
  }

  @PostMapping("/{id}/suspend")
  public UserResponse suspend(@PathVariable long id) {
    return service.suspend(id);
  }

  @PostMapping("/{id}/reactivate")
  public UserResponse reactivate(@PathVariable long id) {
    return service.reactivate(id);
  }
}
