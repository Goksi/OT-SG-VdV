package tech.goksi.vdv.common.error;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Every error leaves as {@code application/problem+json} with a {@code code} (contract §C2). Spring MVC's own exceptions
 * keep their status and get the closest code; anything unexpected is a 500 INTERNAL without its message.
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

  private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

  @ExceptionHandler(ApiException.class)
  ResponseEntity<ProblemDetail> handleApi(ApiException ex) {
    ErrorCode code = ex.code();
    return ResponseEntity.status(code.status())
        .body(ProblemWriter.problem(code, code.status(), ex.fieldErrors()));
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<ProblemDetail> handleUnexpected(Exception ex) {
    log.error("Unhandled exception", ex);
    return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(ProblemWriter.problem(ErrorCode.INTERNAL));
  }

  @Override
  protected ResponseEntity<Object> handleMethodArgumentNotValid(
      MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    List<FieldErrorView> fieldErrors =
        ex.getBindingResult().getFieldErrors().stream()
            .map(fe -> new FieldErrorView(fe.getField(), FieldErrorCode.fromConstraint(fe.getCode())))
            .toList();
    ProblemDetail body = ProblemWriter.problem(ErrorCode.VALIDATION_FAILED, HttpStatus.BAD_REQUEST, fieldErrors);
    return ResponseEntity.badRequest().headers(headers).body(body);
  }

  @Override
  protected ResponseEntity<Object> handleExceptionInternal(
      Exception ex, Object body, HttpHeaders headers, HttpStatusCode statusCode, WebRequest request) {
    HttpStatus status = HttpStatus.resolve(statusCode.value());
    if (status == null) {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
    }
    if (status.is5xxServerError()) {
      log.error("MVC exception mapped to {}", status, ex);
    }
    ProblemDetail problem = ProblemWriter.problem(codeFor(status), status, List.of());
    return ResponseEntity.status(status).headers(headers).body(problem);
  }

  private static ErrorCode codeFor(HttpStatus status) {
    if (status == HttpStatus.NOT_FOUND) {
      return ErrorCode.NOT_FOUND;
    }
    if (status == HttpStatus.UNAUTHORIZED) {
      return ErrorCode.UNAUTHENTICATED;
    }
    if (status == HttpStatus.FORBIDDEN) {
      return ErrorCode.FORBIDDEN;
    }
    return status.is4xxClientError() ? ErrorCode.VALIDATION_FAILED : ErrorCode.INTERNAL;
  }
}
