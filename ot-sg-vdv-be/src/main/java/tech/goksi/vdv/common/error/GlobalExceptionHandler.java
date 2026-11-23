package tech.goksi.vdv.common.error;

import jakarta.servlet.http.HttpServletResponse;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.validation.method.ParameterErrors;
import org.springframework.validation.method.ParameterValidationResult;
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

  /**
   * Raised instead of {@link MethodArgumentNotValidException} when a handler also has constraints on plain parameters
   * (e.g. {@code @Max(100) int size}); field errors must survive that path too.
   */
  @Override
  protected ResponseEntity<Object> handleHandlerMethodValidationException(
      HandlerMethodValidationException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    List<FieldErrorView> fieldErrors = new ArrayList<>();
    for (ParameterValidationResult result : ex.getParameterValidationResults()) {
      if (result instanceof ParameterErrors errors) {
        errors.getFieldErrors().stream()
            .map(fe -> new FieldErrorView(fe.getField(), FieldErrorCode.fromConstraint(fe.getCode())))
            .forEach(fieldErrors::add);
      } else {
        String field = parameterName(result.getMethodParameter());
        for (MessageSourceResolvable error : result.getResolvableErrors()) {
          fieldErrors.add(new FieldErrorView(field, FieldErrorCode.fromConstraint(constraintName(error))));
        }
      }
    }
    ProblemDetail body = ProblemWriter.problem(ErrorCode.VALIDATION_FAILED, HttpStatus.BAD_REQUEST, fieldErrors);
    return ResponseEntity.badRequest().headers(headers).body(body);
  }

  @Override
  protected ResponseEntity<Object> handleExceptionInternal(
      Exception ex, Object body, HttpHeaders headers, HttpStatusCode statusCode, WebRequest request) {
    if (request instanceof ServletWebRequest servletRequest) {
      HttpServletResponse response = servletRequest.getResponse();
      if (response != null && response.isCommitted()) {
        log.warn("Response already committed, not writing a problem body for {}", ex.toString());
        return null;
      }
    }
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
    // §C2 defines VALIDATION_FAILED as 400 only; other client errors (405, 406, 415, ...) are API misuse, not user input.
    return status == HttpStatus.BAD_REQUEST ? ErrorCode.VALIDATION_FAILED : ErrorCode.INTERNAL;
  }

  private static String parameterName(MethodParameter parameter) {
    RequestParam requestParam = parameter.getParameterAnnotation(RequestParam.class);
    if (requestParam != null && !requestParam.name().isEmpty()) {
      return requestParam.name();
    }
    String name = parameter.getParameterName();
    return name != null ? name : "arg" + parameter.getParameterIndex();
  }

  /** The constraint's simple name, e.g. "Max", which Bean Validation puts last in the resolvable's codes. */
  private static String constraintName(MessageSourceResolvable error) {
    String[] codes = error.getCodes();
    return codes == null || codes.length == 0 ? null : codes[codes.length - 1];
  }
}
