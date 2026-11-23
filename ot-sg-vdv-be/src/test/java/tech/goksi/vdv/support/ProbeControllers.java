package tech.goksi.vdv.support;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Test-only endpoints standing in for the coordinator and admin APIs until they exist. */
public final class ProbeControllers {

  private ProbeControllers() {}

  @RestController
  public static class ActivistsProbe {
    @GetMapping("/api/activists/_probe")
    String probe() {
      return "ok";
    }
  }

  @RestController
  public static class UsersProbe {
    @GetMapping("/api/users/_probe")
    String probe() {
      return "ok";
    }
  }
}
