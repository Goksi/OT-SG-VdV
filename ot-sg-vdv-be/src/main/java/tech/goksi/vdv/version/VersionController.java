package tech.goksi.vdv.version;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** App version: BUILD_NUMBER from CI/CD (via pom.xml ${revision}), else "develop". */
@RestController
@RequestMapping("/api/version")
public class VersionController {

  private final String version;

  public VersionController(@Value("${application.version}") String version) {
    this.version = version;
  }

  @GetMapping
  public VersionResponse version() {
    return new VersionResponse(version);
  }
}
