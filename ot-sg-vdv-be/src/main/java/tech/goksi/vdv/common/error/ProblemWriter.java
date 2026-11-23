package tech.goksi.vdv.common.error;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * Builds the RFC 9457 problem body shared by the MVC exception handler and the security filter chain, which writes
 * straight to the servlet response (no MVC there).
 */
@Component
public class ProblemWriter {

  private static final URI ABOUT_BLANK = URI.create("about:blank");

  private final JsonMapper jsonMapper;

  public ProblemWriter(JsonMapper jsonMapper) {
    this.jsonMapper = jsonMapper;
  }

  /** Problem for {@code code} with its default status. */
  public static ProblemDetail problem(ErrorCode code) {
    return problem(code, code.status(), List.of());
  }

  public static ProblemDetail problem(ErrorCode code, HttpStatus status, List<FieldErrorView> fieldErrors) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, code.detail());
    problem.setType(ABOUT_BLANK);
    problem.setProperty("code", code.name());
    if (!fieldErrors.isEmpty()) {
      problem.setProperty("fieldErrors", fieldErrors);
    }
    return problem;
  }

  public void write(HttpServletResponse response, ErrorCode code) throws IOException {
    write(response, code, code.status());
  }

  /** Writes {@code code} with an explicit status, e.g. ACCOUNT_SUSPENDED as 401 on a revoked session. */
  public void write(HttpServletResponse response, ErrorCode code, HttpStatus status) throws IOException {
    ProblemDetail problem = problem(code, status, List.of());
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("type", problem.getType().toString());
    body.put("title", problem.getTitle());
    body.put("status", problem.getStatus());
    body.put("detail", problem.getDetail());
    if (problem.getProperties() != null) {
      body.putAll(problem.getProperties());
    }
    response.setStatus(status.value());
    response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    response.setCharacterEncoding("UTF-8");
    jsonMapper.writeValue(response.getOutputStream(), body);
  }
}
